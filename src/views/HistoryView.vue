<template>
  <v-container fluid class="pa-4">
    <div class="history-layout">
      <div class="history-sidebar">
        <v-card class="pa-4">
          <v-form ref="formRef" @submit.prevent="queryHistory">
            <v-select
              v-model="selectedStationId"
              :items="stationOptions"
              item-title="title"
              item-value="value"
              :label="t('historyData.form.stationName')"
              :rules="[(v) => Boolean(v) || t('historyData.stationNameRequire')]"
              density="compact"
              class="mb-2"
              @update:model-value="onStationChange"
            />

            <v-select
              v-model="selectedItemKey"
              :items="itemOptions"
              item-title="title"
              item-value="value"
              :label="t('historyData.form.dataType')"
              :rules="[(v) => Boolean(v) || t('historyData.typeRequire')]"
              density="compact"
              class="mb-2"
            />

            <div class="d-flex ga-2 mb-3">
              <v-btn size="x-small" variant="tonal" @click="applyQuickRange(24)">
                {{ t('historyData.form.quick24h') }}
              </v-btn>
              <v-btn size="x-small" variant="tonal" @click="applyQuickRange(24 * 7)">
                {{ t('historyData.form.quick7d') }}
              </v-btn>
            </div>

            <v-text-field
              v-model="startInput"
              type="datetime-local"
              :label="t('historyData.form.startTime')"
              :rules="[(v) => Boolean(v) || t('datetimePicker.start_error')]"
              density="compact"
              class="mb-2"
            />

            <v-text-field
              v-model="endInput"
              type="datetime-local"
              :label="t('historyData.form.endTime')"
              :rules="[(v) => Boolean(v) || t('datetimePicker.end_error')]"
              density="compact"
              class="mb-2"
            />

            <v-radio-group v-model="chartType" inline density="compact" hide-details class="mb-2">
              <v-radio :label="t('historyData.form.line')" value="line" />
              <v-radio :label="t('historyData.form.waterfall')" value="waterfall" />
            </v-radio-group>

            <v-switch
              v-model="showBands"
              :label="t('intervals.showBands')"
              color="primary"
              density="compact"
              hide-details
              class="mb-1"
            />
            <div v-if="showBands" class="text-caption text-medium-emphasis mb-3">
              {{ t('intervals.bandsHint') }}
            </div>
            <div v-else class="mb-3" />

            <div class="d-flex ga-2">
              <v-btn
                type="submit"
                color="primary"
                :loading="loading"
                class="flex-grow-1"
              >
                {{ t('historyData.btn.query') }}
              </v-btn>
              <v-btn
                color="secondary"
                variant="tonal"
                :disabled="points.length === 0"
                @click="exportCsv"
              >
                {{ t('historyData.btn.export') }}
              </v-btn>
            </div>
          </v-form>
        </v-card>
      </div>

      <div class="history-chart">
        <v-card class="pa-4 chart-panel" :loading="loading">
          <div v-if="hasQueried" class="mb-4">
            <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-2">
              <div class="text-subtitle-1 font-weight-bold">
                {{ queriedTitle }}
              </div>
              <v-chip size="small" variant="tonal" color="primary">
                {{ t('historyData.pointsCount', { count: points.length }) }}
              </v-chip>
            </div>

            <StatusTimelineBar
              v-if="itemIntervals.length > 0"
              :intervals="itemIntervals"
              :range-start="queriedStart"
              :range-end="queriedEnd"
              :title="t('intervals.sensorStatus')"
              :rate-label="t('intervals.uptimeRate')"
              :show-axis-labels="stationIntervals.length === 0"
              class="mb-2"
            />

            <StatusTimelineBar
              v-if="stationIntervals.length > 0"
              :intervals="stationIntervals"
              :range-start="queriedStart"
              :range-end="queriedEnd"
              :title="t('message.stationConnection')"
              :rate-label="t('intervals.onlineRate')"
              class="mb-3"
            />
          </div>

          <div
            v-if="!hasQueried"
            class="d-flex flex-column align-center justify-center text-medium-emphasis empty-box"
          >
            <v-icon size="56" class="mb-2">mdi-chart-timeline-variant</v-icon>
            <div>{{ t('historyData.btn.query') }}</div>
          </div>

          <div
            v-else-if="points.length === 0 && !loading"
            class="d-flex flex-column align-center justify-center text-medium-emphasis empty-box"
          >
            <v-icon size="56" class="mb-2">mdi-database-off-outline</v-icon>
            <div>{{ t('historyData.noData') }}</div>
          </div>

          <TimeSeriesChart
            v-else
            :title="queriedTitle"
            :unit="queriedUnit"
            :points="points"
            :chart-type="chartType"
            :intervals="chartStatusBands"
            :show-intervals="showBands"
            :height="500"
            enable-zoom
          />
        </v-card>
      </div>
    </div>
  </v-container>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { VForm } from 'vuetify/components';
import {
  getDataHistoryApi,
  isRequestCanceled,
  listItemsApi,
  listPermissionsApi,
  listStatusIntervalsApi,
} from '@/api/endpoints';
import { ApiError } from '@/api/http';
import { useAuthStore } from '@/stores/auth';
import { useStationStore } from '@/stores/station';
import { useNotifyStore } from '@/stores/notify';
import type { DataPoint, Item, PermissionMap, StatusInterval } from '@/types/api';
import {
  formatDateTime,
  formatLocalInputDateTime,
  normalizeStatusIntervals,
  parseLocalInputDateTime,
} from '@/utils/format';
import { downloadCsv, getUnitForItem } from '@/utils/units';
import StatusTimelineBar from '@/components/StatusTimelineBar.vue';
import TimeSeriesChart from '@/components/TimeSeriesChart.vue';

const { t, te } = useI18n();
const auth = useAuthStore();
const stationStore = useStationStore();
const notify = useNotifyStore();

const formRef = ref<VForm | null>(null);
const permissions = ref<PermissionMap>({});
const stationItems = ref<Item[]>([]);
const selectedStationId = ref<string | null>(null);
const selectedItemKey = ref<string | null>(null);
const chartType = ref<'line' | 'waterfall'>('line');
const showBands = ref(true);
const loading = ref(false);
const hasQueried = ref(false);

const now = new Date();
const endInput = ref(formatLocalInputDateTime(now));
const startInput = ref(formatLocalInputDateTime(new Date(now.getTime() - 24 * 3600_000)));

const points = ref<DataPoint[]>([]);
const itemIntervals = ref<StatusInterval[]>([]);
const stationIntervals = ref<StatusInterval[]>([]);
const queriedStart = ref(0);
const queriedEnd = ref(0);
const queriedTitle = ref('');
const queriedUnit = ref('');
const queriedStationName = ref('');
const queriedItemName = ref('');

const chartStatusBands = computed<StatusInterval[]>(() => {
  const alertBands = [
    ...itemIntervals.value.filter(
      (iv) => iv.status === 'Abnormal' || iv.status === 'Disconnected',
    ),
    ...stationIntervals.value.filter((iv) => iv.status === 'Disconnected'),
  ];
  return normalizeStatusIntervals(alertBands, queriedStart.value, queriedEnd.value).map((seg) => ({
    status: seg.status as StatusInterval['status'],
    detail: seg.detail,
    started_at: seg.start,
    ended_at: seg.end,
  }));
});

const stationOptions = computed(() => {
  const all = stationStore.stations;
  if (auth.isAdmin) {
    return all.map((s) => ({ title: s.name, value: s.id }));
  }
  const allowedIds = new Set(Object.keys(permissions.value));
  return all.filter((s) => allowedIds.has(s.id)).map((s) => ({ title: s.name, value: s.id }));
});

function formatItemLabel(item: Item): string {
  const keyByType = `historyData.dataType.${item.type}`;
  if (item.type && te(keyByType)) {
    return `${item.name} (${t(keyByType)})`;
  }
  const keyByName = `historyData.dataType.${item.name}`;
  if (te(keyByName)) {
    return `${item.name} (${t(keyByName)})`;
  }
  return item.name;
}

const itemOptions = computed(() => {
  if (!selectedStationId.value) return [];
  if (!auth.isAdmin) {
    const allowedNames = new Set(permissions.value[selectedStationId.value] || []);
    const byName = new Map(stationItems.value.map((it) => [it.name, it]));
    return Array.from(allowedNames).map((name) => {
      const it = byName.get(name);
      return {
        title: it ? formatItemLabel(it) : name,
        value: name,
      };
    });
  }
  return stationItems.value.map((it) => ({
    title: formatItemLabel(it),
    value: it.name,
  }));
});

function applyQuickRange(hours: number): void {
  const end = new Date();
  const start = new Date(end.getTime() - hours * 3600_000);
  startInput.value = formatLocalInputDateTime(start);
  endInput.value = formatLocalInputDateTime(end);
}

let itemsController: AbortController | null = null;
let queryController: AbortController | null = null;
let itemsReqSeq = 0;
let queryReqSeq = 0;

async function onStationChange(stationId: string | null): Promise<void> {
  itemsController?.abort();
  itemsController = null;
  const seq = ++itemsReqSeq;

  selectedItemKey.value = null;
  stationItems.value = [];
  if (!stationId) return;

  const controller = new AbortController();
  itemsController = controller;
  try {
    const items = await listItemsApi(stationId, controller.signal);
    if (seq !== itemsReqSeq) return;
    stationItems.value = items;
  } catch (err) {
    if (isRequestCanceled(err) || seq !== itemsReqSeq) return;
    stationItems.value = [];
  } finally {
    if (itemsController === controller) itemsController = null;
  }
}

async function queryHistory(): Promise<void> {
  const valid = await formRef.value?.validate();
  if (!valid?.valid || !selectedStationId.value || !selectedItemKey.value) return;

  const startMs = parseLocalInputDateTime(startInput.value);
  const endMs = parseLocalInputDateTime(endInput.value);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs >= endMs) {
    notify.toast(t('historyData.timeError'), 'error');
    return;
  }

  queryController?.abort();
  const controller = new AbortController();
  queryController = controller;
  const seq = ++queryReqSeq;

  loading.value = true;
  hasQueried.value = true;
  queriedStart.value = startMs;
  queriedEnd.value = endMs;

  const station = stationStore.stationById.get(selectedStationId.value);
  const item = stationItems.value.find((it) => it.name === selectedItemKey.value);
  queriedStationName.value = station?.name || selectedStationId.value;
  queriedItemName.value = selectedItemKey.value;
  queriedTitle.value = `${queriedStationName.value} · ${selectedItemKey.value}`;
  queriedUnit.value = getUnitForItem(item || selectedItemKey.value);

  try {
    const [dataRes, itemIvs, stationIvs] = await Promise.all([
      getDataHistoryApi(
        {
          item_id: item?.id,
          station_id: selectedStationId.value,
          item_name: selectedItemKey.value,
          start: startMs,
          end: endMs,
        },
        controller.signal,
      ),
      listStatusIntervalsApi(
        {
          station_id: selectedStationId.value,
          item_name: selectedItemKey.value,
          start: startMs,
          end: endMs,
        },
        controller.signal,
      ).catch(() => [] as StatusInterval[]),
      listStatusIntervalsApi(
        {
          station_id: selectedStationId.value,
          start: startMs,
          end: endMs,
        },
        controller.signal,
      ).catch(() => [] as StatusInterval[]),
    ]);

    if (seq !== queryReqSeq) return;
    points.value = dataRes;
    itemIntervals.value = itemIvs;
    stationIntervals.value = stationIvs;

    if (dataRes.length === 0) {
      notify.toast(t('historyData.noData'), 'warning');
    }
  } catch (err) {
    if (isRequestCanceled(err) || seq !== queryReqSeq) return;
    points.value = [];
    itemIntervals.value = [];
    stationIntervals.value = [];
    if (err instanceof ApiError && err.status === 403) {
      notify.toast(t('stationDetail.tips.noAuth'), 'error');
    } else {
      notify.toast(t('historyData.noData'), 'error');
    }
  } finally {
    if (seq === queryReqSeq) {
      loading.value = false;
      if (queryController === controller) queryController = null;
    }
  }
}

function exportCsv(): void {
  if (points.value.length === 0) {
    notify.toast(t('historyData.noData'), 'warning');
    return;
  }
  const rows: (string | number)[][] = [['time', queriedItemName.value]];
  for (const pt of points.value) {
    rows.push([formatDateTime(pt.msec), pt.val]);
  }
  downloadCsv(`${queriedStationName.value}_${queriedItemName.value}`, rows);
}

onMounted(async () => {
  if (stationStore.stations.length === 0) {
    await stationStore.fetchStations();
  }
  if (!auth.isAdmin) {
    try {
      permissions.value = await listPermissionsApi();
    } catch {
      permissions.value = {};
    }
  }
});

onBeforeUnmount(() => {
  itemsController?.abort();
  itemsController = null;
  queryController?.abort();
  queryController = null;
});
</script>

<style scoped>
.history-layout {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.history-sidebar {
  width: 100%;
}

.history-chart {
  flex: 1 1 0;
  min-width: 0;
}

@media (min-width: 960px) {
  .history-layout {
    flex-direction: row;
    align-items: flex-start;
  }

  .history-sidebar {
    flex: 0 0 300px;
    width: 300px;
    max-width: 300px;
  }
}

.chart-panel {
  min-height: 580px;
}

.empty-box {
  height: 460px;
}
</style>
