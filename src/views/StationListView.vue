<template>
  <div class="station-map-page">
    <div ref="mapRef" class="map-canvas" />

    <div class="search-overlay">
      <v-autocomplete
        v-model="selectedStationId"
        :items="stationOptions"
        item-title="title"
        item-value="value"
        :placeholder="t('stationList.searchPlaceholder')"
        prepend-inner-icon="mdi-magnify"
        density="compact"
        variant="solo"
        hide-details
        clearable
        @update:model-value="focusStation"
      />
    </div>

    <v-card v-if="activeStation" class="station-card" width="340" elevation="4" rounded="lg">
      <v-card-title class="d-flex align-center justify-space-between pb-1">
        <span class="text-subtitle-1 font-weight-bold text-truncate">{{ activeStation.name }}</span>
        <v-btn icon="mdi-close" variant="text" size="x-small" @click="activeStationId = null" />
      </v-card-title>
      <v-card-subtitle class="pb-2">
        <div>{{ activeStation.location?.name }}</div>
        <div v-if="activeStation.partner?.name" class="text-caption">
          {{ activeStation.partner.name }}
        </div>
      </v-card-subtitle>
      <v-card-text class="pt-0">
        <div class="d-flex align-center ga-2 mb-3">
          <v-chip size="small" :color="statusColor(activeStation.status)" variant="flat">
            {{ t(`status.${activeStation.status || 'NoStatus'}`) }}
          </v-chip>
          <span class="text-caption text-medium-emphasis">{{ activeStation.identifier }}</span>
        </div>

        <v-progress-linear v-if="loadingItems" indeterminate color="primary" class="mb-2" />
        <div v-else class="d-flex flex-wrap ga-1">
          <v-chip
            v-for="item in activeItems"
            :key="item.id"
            size="x-small"
            :color="itemChipColor(item.status)"
            variant="flat"
          >
            {{ item.name }}
          </v-chip>
        </div>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn color="primary" variant="text" size="small" @click="openDetail(activeStation.id)">
          {{ t('stationList.viewDetail') }}
          <v-icon end>mdi-arrow-right</v-icon>
        </v-btn>
      </v-card-actions>
    </v-card>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import L from 'leaflet';
import mapConfig, { mapboxTileUrl } from '@/config/map';
import { isRequestCanceled, listItemsApi } from '@/api/endpoints';
import { useStationStore } from '@/stores/station';
import type { Item, Station } from '@/types/api';
import { parseLatLng, statusColor } from '@/utils/format';

const router = useRouter();
const { t } = useI18n();
const stationStore = useStationStore();

const mapRef = ref<HTMLDivElement | null>(null);
const selectedStationId = ref<string | null>(null);
const activeStationId = ref<string | null>(null);
const activeItems = ref<Item[]>([]);
const loadingItems = ref(false);

let leafMap: L.Map | null = null;
const markerMap = new Map<string, L.Marker>();
let itemsController: AbortController | null = null;
let itemsReqSeq = 0;

const onlineIcon = L.icon({
  iconUrl: './tidegauge.png',
  iconSize: [25, 27],
});

const offlineIcon = L.icon({
  iconUrl: './tidegauge-offline.png',
  iconSize: [25, 27],
});

const stationOptions = computed(() =>
  stationStore.stations.map((s) => ({
    title: `${s.name} (${s.identifier})`,
    value: s.id,
  })),
);

const activeStation = computed<Station | null>(() =>
  activeStationId.value ? stationStore.stationById.get(activeStationId.value) ?? null : null,
);

function itemChipColor(status: string): string {
  if (status === 'Normal') return 'primary';
  if (status === 'Abnormal') return 'warning';
  return 'error';
}

function syncMarkers(): void {
  if (!leafMap) return;
  const currentIds = new Set<string>();

  for (const station of stationStore.stations) {
    const coords = parseLatLng(station.location?.position);
    if (!coords) continue;
    currentIds.add(station.id);
    const icon = station.status === 'Normal' ? onlineIcon : offlineIcon;

    const existing = markerMap.get(station.id);
    if (existing) {
      existing.setLatLng(coords);
      existing.setIcon(icon);
    } else {
      const marker = L.marker(coords, { icon, title: station.name }).addTo(leafMap);
      marker.on('click', () => {
        selectStation(station.id);
      });
      markerMap.set(station.id, marker);
    }
  }

  for (const [id, marker] of markerMap.entries()) {
    if (!currentIds.has(id)) {
      leafMap.removeLayer(marker);
      markerMap.delete(id);
    }
  }
}

async function selectStation(stationId: string): Promise<void> {
  itemsController?.abort();
  const controller = new AbortController();
  itemsController = controller;
  const seq = ++itemsReqSeq;

  activeStationId.value = stationId;
  loadingItems.value = true;
  try {
    const items = await listItemsApi(stationId, controller.signal);
    if (seq !== itemsReqSeq) return;
    activeItems.value = items;
  } catch (err) {
    if (isRequestCanceled(err) || seq !== itemsReqSeq) return;
    activeItems.value = [];
  } finally {
    if (seq === itemsReqSeq) {
      loadingItems.value = false;
      if (itemsController === controller) itemsController = null;
    }
  }
}

async function focusStation(stationId: string | null): Promise<void> {
  if (!stationId) return;
  const station = stationStore.stationById.get(stationId);
  if (!station) return;
  const coords = parseLatLng(station.location?.position);
  if (coords && leafMap) {
    leafMap.panTo(coords);
  }
  await selectStation(stationId);
}

function openDetail(id: string): void {
  router.push(`/stationDetail/${id}`);
}

const unsubStatus = stationStore.onStatusEvent((ev) => {
  if (ev.item_name && ev.station_id === activeStationId.value) {
    const idx = activeItems.value.findIndex((it) => it.name === ev.item_name);
    if (idx >= 0) {
      activeItems.value[idx] = {
        ...activeItems.value[idx],
        status: ev.status,
        status_changed_at: ev.changed_at,
      };
    }
  }
});

watch(
  () => stationStore.stations,
  () => syncMarkers(),
  { deep: true },
);

onMounted(async () => {
  if (mapRef.value) {
    leafMap = L.map(mapRef.value, { attributionControl: false }).setView(
      mapConfig.center,
      mapConfig.zoom,
    );
    L.tileLayer(mapboxTileUrl(mapConfig.style), {
      maxZoom: mapConfig.maxZoom,
      tileSize: mapConfig.tileSize,
      zoomOffset: -1,
    }).addTo(leafMap);
  }
  if (stationStore.stations.length === 0) {
    await stationStore.fetchStations();
  }
  syncMarkers();
});

onBeforeUnmount(() => {
  itemsController?.abort();
  itemsController = null;
  unsubStatus();
  markerMap.clear();
  leafMap?.remove();
  leafMap = null;
});
</script>

<style scoped>
.station-map-page {
  position: relative;
  height: calc(100vh - var(--v-layout-top, 88px));
  height: calc(100dvh - var(--v-layout-top, 88px));
  width: 100%;
}

.map-canvas {
  height: 100%;
  width: 100%;
}

.search-overlay {
  position: absolute;
  top: 12px;
  right: 12px;
  width: min(300px, calc(100vw - 24px));
  z-index: 500;
}

.station-card {
  position: absolute;
  bottom: 20px;
  left: 20px;
  z-index: 500;
  max-width: calc(100vw - 40px);
}
</style>
