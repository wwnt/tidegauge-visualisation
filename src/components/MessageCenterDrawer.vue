<template>
  <v-navigation-drawer
    :model-value="modelValue"
    location="right"
    temporary
    :width="drawerWidth"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="d-flex flex-column fill-height">
      <v-toolbar density="compact" color="primary" theme="dark">
        <v-toolbar-title>{{ t('home.messageCenter') }}</v-toolbar-title>
        <v-btn icon="mdi-refresh" variant="text" :loading="loading" @click="reload" />
        <v-btn icon="mdi-close" variant="text" @click="emit('update:modelValue', false)" />
      </v-toolbar>

      <div class="pa-3 border-b bg-grey-lighten-5">
        <v-row dense>
          <v-col cols="12" sm="6">
            <v-select
              v-model="selectedStationId"
              :items="stationOptions"
              item-title="title"
              item-value="value"
              :label="t('message.station')"
              density="compact"
              hide-details
              clearable
              @update:model-value="reload"
            />
          </v-col>
          <v-col cols="12" sm="6">
            <v-btn-toggle
              v-model="scope"
              mandatory
              density="compact"
              color="primary"
              divided
              class="w-100"
              @update:model-value="reload"
            >
              <v-btn value="all" size="small" class="flex-grow-1">{{ t('message.scopeAll') }}</v-btn>
              <v-btn value="station" size="small" class="flex-grow-1">{{ t('message.scopeStation') }}</v-btn>
              <v-btn value="item" size="small" class="flex-grow-1">{{ t('message.scopeItem') }}</v-btn>
            </v-btn-toggle>
          </v-col>
        </v-row>
      </div>

      <div class="flex-grow-1 overflow-y-auto pa-2">
        <v-progress-linear v-if="loading && events.length === 0" indeterminate color="primary" />

        <div v-else-if="events.length === 0" class="text-center text-medium-emphasis py-10">
          <v-icon size="40" class="mb-2">mdi-bell-check-outline</v-icon>
          <div>{{ t('message.empty') }}</div>
        </div>

        <v-table v-else density="compact" hover>
          <thead>
            <tr>
              <th>{{ t('message.station') }}</th>
              <th>{{ t('message.target') }}</th>
              <th>{{ t('message.status') }}</th>
              <th>{{ t('message.detail') }}</th>
              <th>{{ t('message.time') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ev in events" :key="`${ev.seq}-${ev.changed_at}`">
              <td class="font-weight-medium text-no-wrap">
                {{ stationStore.stationName(ev.station_id, ev.identifier) }}
              </td>
              <td>
                <v-chip v-if="!ev.item_name" size="x-small" color="primary" variant="outlined">
                  {{ t('message.stationConnection') }}
                </v-chip>
                <span v-else>{{ ev.item_name }}</span>
              </td>
              <td>
                <v-chip size="x-small" :color="statusColor(ev.status)" variant="flat">
                  {{ t(`status.${ev.status || 'NoStatus'}`) }}
                </v-chip>
              </td>
              <td class="text-caption text-medium-emphasis detail-cell">
                {{ ev.detail || '—' }}
              </td>
              <td class="text-caption text-no-wrap">{{ formatDateTime(ev.changed_at) }}</td>
            </tr>
          </tbody>
        </v-table>

        <div v-if="events.length > 0" class="text-center py-3">
          <v-btn
            v-if="hasMore"
            variant="tonal"
            color="primary"
            size="small"
            :loading="loadingMore"
            @click="loadMore"
          >
            {{ t('message.loadMore') }}
          </v-btn>
          <span v-else class="text-caption text-medium-emphasis">{{ t('message.noMore') }}</span>
        </div>
      </div>
    </div>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import { listStatusEventsApi } from '@/api/endpoints';
import { useStationStore } from '@/stores/station';
import { useNotifyStore } from '@/stores/notify';
import type { StatusEvent } from '@/types/api';
import { formatDateTime, statusColor } from '@/utils/format';

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const { t } = useI18n();
const display = useDisplay();
const stationStore = useStationStore();
const notify = useNotifyStore();

const drawerWidth = computed(() => (display.smAndDown.value ? 360 : 760));

const selectedStationId = ref<string | null>(null);
const scope = ref<'all' | 'station' | 'item'>('all');
const events = ref<StatusEvent[]>([]);
const nextCursor = ref<string | undefined>(undefined);
const hasMore = ref(false);
const loading = ref(false);
const loadingMore = ref(false);

const stationOptions = computed(() =>
  stationStore.stations.map((s) => ({
    title: `${s.name} (${s.identifier})`,
    value: s.id,
  })),
);

function matchesFilter(ev: StatusEvent): boolean {
  if (selectedStationId.value && ev.station_id !== selectedStationId.value) return false;
  if (scope.value === 'station' && ev.item_name !== '') return false;
  if (scope.value === 'item' && ev.item_name === '') return false;
  return true;
}

const unsub = stationStore.onStatusEvent((ev) => {
  if (!props.modelValue) return;
  if (!matchesFilter(ev)) return;
  if (
    events.value.some(
      (existing) =>
        (existing.seq > 0 && existing.seq === ev.seq) ||
        (existing.station_id === ev.station_id &&
          existing.item_name === ev.item_name &&
          existing.changed_at === ev.changed_at &&
          existing.status === ev.status),
    )
  ) {
    return;
  }
  events.value = [...events.value, ev].sort(
    (a, b) => b.changed_at - a.changed_at || b.seq - a.seq,
  );
});

onUnmounted(() => {
  unsub();
});

async function reload(): Promise<void> {
  loading.value = true;
  try {
    const page = await listStatusEventsApi({
      station_id: selectedStationId.value || undefined,
      scope: scope.value,
      limit: 30,
    });
    events.value = page.items;
    nextCursor.value = page.next_cursor;
    hasMore.value = page.has_more;
  } catch {
    notify.toast(t('message.empty'), 'error');
  } finally {
    loading.value = false;
  }
}

async function loadMore(): Promise<void> {
  if (!nextCursor.value || loadingMore.value) return;
  loadingMore.value = true;
  try {
    const page = await listStatusEventsApi({
      station_id: selectedStationId.value || undefined,
      scope: scope.value,
      before: nextCursor.value,
      limit: 30,
    });
    const seen = new Set(events.value.map((e) => e.seq));
    const merged = [...events.value];
    for (const item of page.items) {
      if (!seen.has(item.seq)) merged.push(item);
    }
    events.value = merged;
    nextCursor.value = page.next_cursor;
    hasMore.value = page.has_more;
  } catch {
    notify.toast(t('message.empty'), 'error');
  } finally {
    loadingMore.value = false;
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      stationStore.clearUnreadEvents();
      reload();
    }
  },
);

watch(
  () => stationStore.resyncSeq,
  () => {
    if (props.modelValue) {
      reload();
    }
  },
);
</script>

<style scoped>
.detail-cell {
  max-width: 180px;
  word-break: break-word;
}
</style>
