<template>
  <div class="station-detail-page">
    <div v-if="auth.isAdmin" class="new-btn-overlay">
      <v-btn
        color="primary"
        prepend-icon="mdi-plus"
        :disabled="isCreating"
        @click="startCreateStation"
      >
        {{ t('stationDetail.btn.new') }}
      </v-btn>
      <v-chip v-if="pickingMapLocation" color="info" variant="elevated" class="ml-2">
        {{ t('stationDetail.clickMapToPick') }}
      </v-chip>
    </div>

    <div ref="mapRef" :class="['map-canvas', { 'picking-location': isCreating }]" />

    <div class="panel-overlay">
      <v-card class="panel-card overflow-y-auto pa-4" elevation="4" rounded="lg">
        <template v-if="!isCreating && !selectedStation">
          <div class="d-flex flex-column align-center text-center py-4 ga-3">
            <v-icon size="40" color="primary">mdi-map-marker-radius-outline</v-icon>
            <div class="text-body-2 text-medium-emphasis">
              {{ t('stationDetail.emptyHint') }}
            </div>
            <v-btn
              v-if="auth.isAdmin"
              color="primary"
              prepend-icon="mdi-plus"
              size="small"
              @click="startCreateStation"
            >
              {{ t('stationDetail.btn.new') }}
            </v-btn>
          </div>
        </template>

        <template v-else>
        <div class="d-flex align-center justify-space-between mb-3">
          <div class="d-flex align-center ga-2">
            <span class="text-subtitle-1 font-weight-bold">
              {{ isCreating ? t('stationDetail.btn.new') : form.name || t('menu.stationDetail') }}
            </span>
            <v-chip
              v-if="!isCreating && selectedStation"
              size="x-small"
              :color="statusColor(selectedStation.status)"
              variant="flat"
            >
              {{ t(`status.${selectedStation.status || 'NoStatus'}`) }}
            </v-chip>
          </div>
          <v-btn
            v-if="auth.isAdmin && !isCreating && selectedStation && !selectedStation.upstream"
            color="error"
            variant="text"
            size="small"
            prepend-icon="mdi-delete"
            @click="confirmDeleteStation"
          >
            {{ t('stationDetail.btn.del') }}
          </v-btn>
        </div>

        <v-form ref="formRef">
          <v-row dense>
            <v-col cols="12">
              <v-text-field
                v-model="form.name"
                :label="t('stationDetail.form.stationName')"
                prepend-inner-icon="mdi-space-station"
                density="compact"
                :readonly="!auth.isAdmin"
                :rules="[requiredRule(t('stationDetail.form.stationName'))]"
              />
            </v-col>
            <v-col cols="12">
              <v-text-field
                v-model="form.latlng"
                :label="t('stationDetail.form.latlng')"
                prepend-inner-icon="mdi-crosshairs-gps"
                density="compact"
                :readonly="!auth.isAdmin"
                :rules="latlngRules"
              />
            </v-col>
            <v-col cols="12">
              <v-text-field
                v-model="form.location"
                :label="t('stationDetail.form.location')"
                prepend-inner-icon="mdi-map-marker"
                density="compact"
                :readonly="!auth.isAdmin"
                :rules="[requiredRule(t('stationDetail.form.location'))]"
              />
            </v-col>
            <v-col cols="12" sm="6">
              <v-text-field
                v-model="form.partner"
                :label="t('stationDetail.form.partner')"
                prepend-inner-icon="mdi-email-outline"
                density="compact"
                :readonly="!auth.isAdmin"
                :rules="emailRules"
              />
            </v-col>
            <v-col cols="12" sm="6">
              <v-text-field
                v-model="form.contact"
                :label="t('stationDetail.form.contact')"
                prepend-inner-icon="mdi-card-account-phone"
                density="compact"
                :readonly="!auth.isAdmin"
                :rules="[requiredRule(t('stationDetail.form.contact'))]"
              />
            </v-col>
            <v-col v-if="!isCreating" cols="12" sm="6">
              <v-text-field
                :model-value="form.ip"
                :label="t('stationDetail.ip')"
                prepend-inner-icon="mdi-wan"
                density="compact"
                readonly
              />
            </v-col>
            <v-col cols="12" :sm="isCreating ? 12 : 6">
              <v-text-field
                v-model="form.identifier"
                :label="t('stationDetail.form.deviceId')"
                prepend-inner-icon="mdi-devices"
                density="compact"
                :readonly="!isCreating"
                :rules="[requiredRule(t('stationDetail.form.deviceId'))]"
              />
            </v-col>
          </v-row>
        </v-form>

        <div v-if="auth.isAdmin" class="d-flex justify-end ga-2 mb-2">
          <v-btn v-if="isCreating" variant="text" size="small" @click="cancelCreate">
            {{ t('stationDetail.btn.cancel') }}
          </v-btn>
          <v-btn color="primary" size="small" :loading="saving" @click="submitStation">
            {{ t('stationDetail.btn.submit') }}
          </v-btn>
        </div>

        <template v-if="!isCreating && selectedStation">
          <v-divider class="my-3" />

          <div class="mb-3">
            <div class="d-flex align-center justify-end mb-1">
              <v-btn-toggle
                v-model="intervalRange"
                mandatory
                density="compact"
                color="primary"
                @update:model-value="loadStationIntervals"
              >
                <v-btn value="24h" size="x-small">{{ t('intervals.last24h') }}</v-btn>
                <v-btn value="7d" size="x-small">{{ t('intervals.last7d') }}</v-btn>
              </v-btn-toggle>
            </div>
            <StatusTimelineBar
              :intervals="stationIntervals"
              :range-start="intervalWindowStart"
              :range-end="intervalWindowEnd"
              :loading="loadingIntervals"
              :title="t('message.stationConnection')"
              :rate-label="t('intervals.onlineRate')"
            />
          </div>

          <v-divider class="my-3" />

          <v-autocomplete
            v-model="selectedItemNames"
            :items="sensorItems"
            item-title="name"
            item-value="name"
            :label="t('stationDetail.showItemData.comboboxLabel')"
            density="compact"
            multiple
            chips
            closable-chips
            clearable
            hide-details
            class="mb-2"
          />

          <v-radio-group v-model="chartType" inline density="compact" hide-details class="mb-2">
            <v-radio :label="t('historyData.form.line')" value="line" />
            <v-radio :label="t('historyData.form.waterfall')" value="waterfall" />
          </v-radio-group>

          <div v-for="item in displayedItems" :key="`${selectedStation.id}-${item.name}`" class="mb-4">
            <div class="d-flex align-center ga-2 mb-1">
              <v-chip size="small" :color="statusColor(item.status)" variant="flat">
                {{ item.name }}
              </v-chip>
              <span class="text-caption font-weight-medium">{{ item.device_name }}</span>
              <v-spacer />
              <span v-if="latestReading(item.name) !== null" class="text-body-2 font-weight-bold">
                {{ latestReading(item.name) }} {{ getUnitForItem(item) }}
              </span>
            </div>

            <div
              v-if="seriesPoints(item.name).length === 0"
              class="text-caption text-medium-emphasis pa-3 bg-grey-lighten-4 rounded text-center"
            >
              {{ t('stationDetail.showItemData.waitingData') }}
            </div>
            <TimeSeriesChart
              v-else
              :title="item.name"
              :unit="getUnitForItem(item)"
              :points="seriesPoints(item.name)"
              :chart-type="chartType"
              :height="240"
            />
          </div>
        </template>
        </template>
      </v-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import L from 'leaflet';
import type { VForm } from 'vuetify/components';
import mapConfig, { mapboxTileUrl } from '@/config/map';
import commonConfig from '@/config/common';
import {
  createStationApi,
  delStationApi,
  isRequestCanceled,
  listPermissionsApi,
  listStatusIntervalsApi,
  updateStationApi,
} from '@/api/endpoints';
import { ApiError } from '@/api/http';
import { ManagedWebSocket } from '@/api/ws';
import { useAuthStore } from '@/stores/auth';
import { useStationStore } from '@/stores/station';
import { useNotifyStore } from '@/stores/notify';
import type { DataPoint, DataWsMessage, Item, Station, StatusInterval } from '@/types/api';
import { parseLatLng, statusColor } from '@/utils/format';
import { getUnitForItem } from '@/utils/units';
import StatusTimelineBar from '@/components/StatusTimelineBar.vue';
import TimeSeriesChart from '@/components/TimeSeriesChart.vue';

const MAX_LIVE_POINTS = 60;

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const auth = useAuthStore();
const stationStore = useStationStore();
const notify = useNotifyStore();

const mapRef = ref<HTMLDivElement | null>(null);
const formRef = ref<VForm | null>(null);

const isCreating = ref(false);
const pickingMapLocation = ref(false);
const saving = ref(false);
const selectedStationId = ref<string | null>(null);

const form = ref({
  id: '',
  name: '',
  latlng: '',
  location: '',
  partner: '',
  contact: '',
  ip: '',
  identifier: '',
});

const allowedItemNames = ref<Set<string> | null>(null);
const selectedItemNames = ref<string[]>([]);
const chartType = ref<'line' | 'waterfall'>('line');
const liveSeries = ref<Record<string, DataPoint[]>>({});

const intervalRange = ref<'24h' | '7d'>('24h');
const stationIntervals = ref<StatusInterval[]>([]);
const intervalWindowStart = ref(Date.now() - 86400_000);
const intervalWindowEnd = ref(Date.now());
const loadingIntervals = ref(false);

let leafMap: L.Map | null = null;
let newMarker: L.Marker | null = null;
const markerMap = new Map<string, L.Marker>();
let dataWs: ManagedWebSocket<DataWsMessage> | null = null;
let itemsController: AbortController | null = null;
let intervalsController: AbortController | null = null;
let itemsReqSeq = 0;
let intervalsReqSeq = 0;

const onlineIcon = L.icon({ iconUrl: './tidegauge.png', iconSize: [25, 27] });
const offlineIcon = L.icon({ iconUrl: './tidegauge-offline.png', iconSize: [25, 27] });
const newIcon = L.icon({ iconUrl: './tidegauge-new.png', iconSize: [25, 27] });

const selectedStation = computed<Station | null>(() =>
  selectedStationId.value ? stationStore.stationById.get(selectedStationId.value) ?? null : null,
);

const sensorItems = computed<Item[]>(() => {
  if (!selectedStationId.value) return [];
  const available = (stationStore.itemsByStation.get(selectedStationId.value) ?? []).filter(
    (it) => it.available,
  );
  if (auth.isAdmin) return available;
  if (!allowedItemNames.value) return [];
  return available.filter((it) => allowedItemNames.value!.has(it.name));
});

const sensorItemNamesKey = computed(() =>
  sensorItems.value.map((it) => it.name).sort().join('\0'),
);

const displayedItems = computed(() => {
  const picked = new Set(selectedItemNames.value);
  return sensorItems.value.filter((it) => picked.has(it.name));
});

function requiredRule(label: string) {
  return (v: string) => Boolean(v && v.trim()) || `${label}${t('stationDetail.formValidate')}`;
}

const latlngRules = computed(() => [
  requiredRule(t('stationDetail.form.latlng')),
  (v: string) => parseLatLng(v) !== null || t('stationDetail.latlngInvalid'),
]);

const emailRules = computed(() => [
  requiredRule(t('stationDetail.form.partner')),
  (v: string) => /.+@.+\..+/.test(v) || t('userconfig.mailValid'),
]);

function seriesPoints(itemName: string): DataPoint[] {
  return liveSeries.value[itemName] || [];
}

function latestReading(itemName: string): number | null {
  const list = liveSeries.value[itemName];
  if (!list || list.length === 0) return null;
  return list[list.length - 1].val;
}

function fillFormFromStation(station: Station): void {
  form.value = {
    id: station.id,
    name: station.name,
    latlng: station.location?.position || '',
    location: station.location?.name || '',
    partner: station.partner?.name || '',
    contact: station.partner?.contact || '',
    ip: station.ip_addr || '',
    identifier: station.identifier,
  };
}

function resetForm(): void {
  form.value = {
    id: '',
    name: '',
    latlng: '',
    location: '',
    partner: '',
    contact: '',
    ip: '',
    identifier: '',
  };
  formRef.value?.resetValidation();
}

function removeNewMarker(): void {
  if (newMarker && leafMap) {
    leafMap.removeLayer(newMarker);
    newMarker = null;
  }
  pickingMapLocation.value = false;
  leafMap?.off('click', handleMapPickClick);
}

function handleMapPickClick(ev: L.LeafletMouseEvent): void {
  if (!leafMap) return;
  form.value.latlng = `${ev.latlng.lat.toFixed(6)},${ev.latlng.lng.toFixed(6)}`;
  if (newMarker) {
    newMarker.setLatLng(ev.latlng);
  } else {
    newMarker = L.marker(ev.latlng, { icon: newIcon, draggable: true }).addTo(leafMap);
    newMarker.on('dragend', () => {
      const pos = newMarker?.getLatLng();
      if (pos) {
        form.value.latlng = `${pos.lat.toFixed(6)},${pos.lng.toFixed(6)}`;
      }
    });
  }
  pickingMapLocation.value = false;
}

function startCreateStation(): void {
  itemsController?.abort();
  itemsController = null;
  itemsReqSeq += 1;
  intervalsController?.abort();
  intervalsController = null;
  intervalsReqSeq += 1;
  loadingIntervals.value = false;
  isCreating.value = true;
  selectedStationId.value = null;
  allowedItemNames.value = null;
  selectedItemNames.value = [];
  liveSeries.value = {};
  stationIntervals.value = [];
  unsubscribeLiveData();
  resetForm();
  removeNewMarker();
  pickingMapLocation.value = true;
  leafMap?.on('click', handleMapPickClick);
}

function cancelCreate(): void {
  removeNewMarker();
  resetForm();
  isCreating.value = false;
}

function unsubscribeLiveData(): void {
  dataWs?.sendJson({});
}

function subscribeLiveData(stationId: string, itemNames: string[]): void {
  if (!dataWs) return;
  if (itemNames.length === 0) {
    dataWs.sendJson({});
    return;
  }
  dataWs.sendJson({ [stationId]: itemNames });
}

async function loadStationIntervals(): Promise<void> {
  if (!selectedStationId.value) return;
  intervalsController?.abort();
  const controller = new AbortController();
  intervalsController = controller;
  const seq = ++intervalsReqSeq;
  const stationId = selectedStationId.value;

  loadingIntervals.value = true;
  const now = Date.now();
  const span = intervalRange.value === '7d' ? 7 * 86400_000 : 86400_000;
  intervalWindowEnd.value = now;
  intervalWindowStart.value = now - span;
  try {
    const ivs = await listStatusIntervalsApi(
      {
        station_id: stationId,
        start: intervalWindowStart.value,
        end: intervalWindowEnd.value,
      },
      controller.signal,
    );
    if (seq !== intervalsReqSeq) return;
    stationIntervals.value = ivs;
  } catch (err) {
    if (isRequestCanceled(err) || seq !== intervalsReqSeq) return;
    stationIntervals.value = [];
  } finally {
    if (seq === intervalsReqSeq) {
      loadingIntervals.value = false;
      if (intervalsController === controller) intervalsController = null;
    }
  }
}

async function selectStation(station: Station, pan = false): Promise<void> {
  removeNewMarker();
  isCreating.value = false;
  selectedStationId.value = station.id;
  fillFormFromStation(station);
  selectedItemNames.value = [];
  liveSeries.value = {};
  unsubscribeLiveData();

  if (pan) {
    const coords = parseLatLng(station.location?.position);
    if (coords && leafMap) leafMap.panTo(coords);
  }

  await Promise.all([loadStationItems(station.id), loadStationIntervals()]);
}

async function loadStationItems(stationId: string): Promise<void> {
  itemsController?.abort();
  const controller = new AbortController();
  itemsController = controller;
  const seq = ++itemsReqSeq;

  if (!auth.isAdmin) {
    allowedItemNames.value = null;
  }

  try {
    if (!auth.isAdmin) {
      const [, perms] = await Promise.all([
        stationStore.fetchStationItems(stationId, controller.signal),
        listPermissionsApi(undefined, controller.signal),
      ]);
      if (seq !== itemsReqSeq) return;
      allowedItemNames.value = new Set(perms[stationId] || []);
    } else {
      await stationStore.fetchStationItems(stationId, controller.signal);
      if (seq !== itemsReqSeq) return;
    }
    subscribeLiveData(
      stationId,
      sensorItems.value.map((it) => it.name),
    );
  } catch (err) {
    if (isRequestCanceled(err) || seq !== itemsReqSeq) return;
    if (!auth.isAdmin) {
      allowedItemNames.value = new Set();
    }
  } finally {
    if (itemsController === controller) itemsController = null;
  }
}

async function submitStation(): Promise<void> {
  if (!isCreating.value && !form.value.id) return;
  const valid = await formRef.value?.validate();
  if (!valid?.valid) return;

  const wasCreating = isCreating.value;
  saving.value = true;
  try {
    const payload = {
      identifier: form.value.identifier.trim(),
      name: form.value.name.trim(),
      location: {
        name: form.value.location.trim(),
        position: form.value.latlng.trim(),
      },
      partner: {
        name: form.value.partner.trim(),
        contact: form.value.contact.trim(),
      },
    };
    const saved = wasCreating
      ? await createStationApi(payload)
      : await updateStationApi(form.value.id, payload);

    notify.toast(t('stationDetail.tips.saveSuccess'), 'success');
    removeNewMarker();
    await stationStore.fetchStations();
    syncMarkers();
    if (wasCreating) {
      const target = stationStore.stationById.get(saved.id) ?? saved;
      await selectStation(target, true);
      if (route.params.id !== saved.id) {
        router.replace(`/stationDetail/${saved.id}`);
      }
    }
  } catch (err) {
    if (err instanceof ApiError && (err.code === 'station_identifier_exists' || err.status === 409)) {
      notify.toast(t('stationDetail.tips.identifierExists'), 'error');
    } else {
      notify.toast(
        wasCreating ? t('stationDetail.tips.newFail') : t('stationDetail.tips.editFail'),
        'error',
      );
    }
  } finally {
    saving.value = false;
  }
}

async function confirmDeleteStation(): Promise<void> {
  if (!selectedStation.value) return;
  const station = selectedStation.value;

  const confirmed = await notify.confirm({
    title: t('stationDetail.delConfirm.title'),
    text: t('stationDetail.delConfirm.text'),
    confirmText: t('stationDetail.delConfirm.actions.confirmText'),
    cancelText: t('stationDetail.delConfirm.actions.cancelText'),
    confirmColor: 'error',
  });
  if (!confirmed) return;

  if (sensorItems.value.length > 0) {
    notify.toast(t('stationDetail.tips.notAllowedDelete'), 'error');
    return;
  }

  try {
    await delStationApi(station.id);
    notify.toast(t('stationDetail.tips.delSuccess'), 'success');
    unsubscribeLiveData();
    selectedStationId.value = null;
    allowedItemNames.value = null;
    selectedItemNames.value = [];
    liveSeries.value = {};
    resetForm();
    await stationStore.fetchStations();
    syncMarkers();
    router.replace('/stationDetail/new');
  } catch {
    notify.toast(t('stationDetail.tips.delFail'), 'error');
  }
}

function syncMarkers(): void {
  if (!leafMap) return;
  const ids = new Set<string>();

  for (const station of stationStore.stations) {
    const coords = parseLatLng(station.location?.position);
    if (!coords) continue;
    ids.add(station.id);
    const icon = station.status === 'Normal' ? onlineIcon : offlineIcon;

    const existing = markerMap.get(station.id);
    if (existing) {
      existing.setLatLng(coords);
      existing.setIcon(icon);
    } else {
      const marker = L.marker(coords, { icon, title: station.name }).addTo(leafMap);
      marker.on('click', () => {
        if (selectedStationId.value !== station.id) {
          selectStation(station);
          if (route.params.id !== station.id) {
            router.replace(`/stationDetail/${station.id}`);
          }
        }
      });
      markerMap.set(station.id, marker);
    }
  }

  for (const [id, marker] of markerMap.entries()) {
    if (!ids.has(id)) {
      leafMap.removeLayer(marker);
      markerMap.delete(id);
    }
  }
}

function initDataWs(): void {
  dataWs = new ManagedWebSocket<DataWsMessage>({
    url: () => (auth.token ? commonConfig.dataWsUrl(auth.token) : null),
    onOpen: () => {
      if (selectedStationId.value && sensorItems.value.length > 0) {
        subscribeLiveData(
          selectedStationId.value,
          sensorItems.value.map((it) => it.name),
        );
      }
    },
    onMessage: (msg) => {
      if (!msg || !msg.item_name) return;
      if (selectedStationId.value && msg.station_id !== selectedStationId.value) return;
      const prev = liveSeries.value[msg.item_name] || [];
      const next = [...prev, { val: msg.val, msec: msg.msec }].slice(-MAX_LIVE_POINTS);
      liveSeries.value = {
        ...liveSeries.value,
        [msg.item_name]: next,
      };
    },
    onUnauthorized: () => {
      notify.toast(t('stationDetail.tips.authFail'), 'error');
    },
  });
  dataWs.connect();
}

const unsubStatus = stationStore.onStatusEvent((ev) => {
  if (!ev.item_name && ev.station_id === selectedStationId.value) {
    loadStationIntervals();
  }
});

watch(
  () => stationStore.resyncSeq,
  () => {
    if (selectedStationId.value) {
      loadStationIntervals();
    }
  },
);

watch(sensorItemNamesKey, () => {
  if (selectedStationId.value && sensorItems.value.length > 0) {
    subscribeLiveData(
      selectedStationId.value,
      sensorItems.value.map((it) => it.name),
    );
  }
});

watch(
  () => stationStore.stations,
  () => syncMarkers(),
  { deep: true },
);

watch(
  () => route.params.id,
  async (newParam) => {
    const paramId = String(newParam || 'new');
    if (paramId === 'new') {
      if (selectedStationId.value !== null || isCreating.value) {
        removeNewMarker();
        isCreating.value = false;
        selectedStationId.value = null;
        allowedItemNames.value = null;
        selectedItemNames.value = [];
        liveSeries.value = {};
        stationIntervals.value = [];
        unsubscribeLiveData();
        resetForm();
      }
      return;
    }
    if (paramId !== selectedStationId.value) {
      const target = stationStore.stationById.get(paramId);
      if (target) {
        await selectStation(target, true);
      }
    }
  },
);

onMounted(async () => {
  if (mapRef.value) {
    leafMap = L.map(mapRef.value, {
      center: mapConfig.center,
      zoom: mapConfig.zoom,
      attributionControl: false,
    });
    L.tileLayer(mapboxTileUrl(mapConfig.style), {
      maxZoom: mapConfig.maxZoom,
      tileSize: mapConfig.tileSize,
      zoomOffset: -1,
    }).addTo(leafMap);
  }

  initDataWs();

  if (stationStore.stations.length === 0) {
    await stationStore.fetchStations();
  }
  syncMarkers();

  const paramId = String(route.params.id || 'new');
  if (paramId !== 'new') {
    const target = stationStore.stationById.get(paramId);
    if (target) {
      await selectStation(target, true);
    }
  }
});

onBeforeUnmount(() => {
  itemsController?.abort();
  itemsController = null;
  intervalsController?.abort();
  intervalsController = null;
  unsubStatus();
  removeNewMarker();
  dataWs?.close();
  dataWs = null;
  markerMap.clear();
  leafMap?.remove();
  leafMap = null;
});
</script>

<style scoped>
.station-detail-page {
  position: relative;
  height: calc(100vh - var(--v-layout-top, 88px));
  height: calc(100dvh - var(--v-layout-top, 88px));
  width: 100%;
}

.map-canvas {
  height: 100%;
  width: 100%;
}

.map-canvas.picking-location,
.map-canvas.picking-location.leaflet-grab {
  cursor: crosshair;
}

.new-btn-overlay {
  position: absolute;
  top: 12px;
  left: 52px;
  z-index: 500;
  display: flex;
  align-items: center;
}

.panel-overlay {
  position: absolute;
  top: 12px;
  right: 12px;
  bottom: 12px;
  width: min(480px, calc(100vw - 24px));
  z-index: 500;
  pointer-events: none;
}

.panel-card {
  max-height: 100%;
  pointer-events: auto;
}
</style>
