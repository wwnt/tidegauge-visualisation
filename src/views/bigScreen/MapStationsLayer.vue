<template>
  <div class="map-stations-wrap">
    <div ref="mapRef" class="map-canvas" />

    <!-- Marquee summary banner -->
    <div class="station-data-info">
      <p>{{ t('showData.stationsInfo.introduction') }}</p>
    </div>

    <!-- Station playback setting button -->
    <div id="showStationDatas" class="top-right-btn">
      <v-btn icon="mdi-cog" size="small" color="surface" @click="showSelectDialog = true" />
    </div>

    <!-- Legend -->
    <v-card
      v-if="showGloss || showIoc || showSonel"
      id="stationLegend"
      class="legend-card pa-3"
      elevation="4"
      max-width="160"
    >
      <div v-if="showGloss" class="mb-2">
        <div class="text-caption font-weight-bold mb-1">GLOSS Status</div>
        <div class="d-flex align-center ga-2 mb-1">
          <v-tooltip location="right">
            <template #activator="{ props }">
              <img v-bind="props" :src="publicAsset('tidegauge-new.png')" width="20" height="20" alt="faster" />
            </template>
            {{ t('showData.glossDataTooltip.dateUpdatedFaster') }}
          </v-tooltip>
          <span class="text-caption">Active</span>
        </div>
        <div class="d-flex align-center ga-2">
          <v-tooltip location="right">
            <template #activator="{ props }">
              <img v-bind="props" :src="publicAsset('tidegauge-this.png')" width="20" height="20" alt="slower" />
            </template>
            {{ t('showData.glossDataTooltip.dateUpdatedSlower') }}
          </v-tooltip>
          <span class="text-caption">Delayed</span>
        </div>
      </div>

      <div v-if="showIoc" class="mb-2">
        <div class="text-caption font-weight-bold mb-1">IOC Sea Height</div>
        <div v-for="entry in iocLegends" :key="entry.key" class="d-flex align-center ga-2">
          <img :src="entry.src" width="16" height="24" :alt="entry.value" />
          <span class="text-caption">{{ entry.value }}</span>
        </div>
      </div>

      <div v-if="showSonel">
        <div class="text-caption font-weight-bold mb-1">SONEL Status</div>
        <div class="d-flex flex-wrap ga-2">
          <v-tooltip v-for="flag in [1, 2, 3, 4, 5]" :key="flag" location="right">
            <template #activator="{ props }">
              <img v-bind="props" :src="sonelIconUrl(flag)" width="18" height="20" :alt="String(flag)" />
            </template>
            {{ sonelLegendText(flag) }}
          </v-tooltip>
        </div>
      </div>
    </v-card>

    <!-- Data source layer toggles -->
    <v-card id="dataSources" class="sources-card pa-2" elevation="4">
      <v-checkbox
        v-model="showGloss"
        label="GLOSS"
        density="compact"
        hide-details
        @update:model-value="toggleGloss"
      />
      <v-checkbox
        v-model="showIoc"
        label="IOC"
        density="compact"
        hide-details
        @update:model-value="toggleIoc"
      />
      <v-checkbox
        v-model="showSonel"
        label="SONEL"
        density="compact"
        hide-details
        @update:model-value="toggleSonel"
      />
      <v-checkbox
        v-model="showPsmsl"
        label="PSMSL"
        density="compact"
        hide-details
        @update:model-value="togglePsmsl"
      />
    </v-card>

    <!-- Toggle own stations carousel -->
    <div id="showCustomStations" class="bottom-center-btn">
      <v-btn icon variant="text" size="large" @click="toggleCustomStations">
        <v-icon color="white" size="38">
          {{ showCarousel ? 'mdi-eye-outline' : 'mdi-eye-off-outline' }}
        </v-icon>
      </v-btn>
    </div>

    <!-- Active IOC station live popup card -->
    <v-card v-if="activeIocCard" class="ioc-card card-color pa-3" width="260" theme="dark">
      <div class="d-flex justify-space-between align-center mb-1">
        <span class="text-subtitle-1 font-weight-bold text-white">{{ activeIocCard.name }}</span>
        <v-btn icon="mdi-close" size="x-small" variant="text" color="white" @click="activeIocCard = null" />
      </div>
      <div class="d-flex align-center justify-space-between mb-2">
        <span class="text-h6 text-white">{{ activeIocCard.currentValue }} <small>m</small></span>
        <span class="text-body-2 text-white">{{ activeIocCard.change }}</span>
        <v-icon :color="trendColor(activeIocCard.icon)">{{ activeIocCard.icon }}</v-icon>
      </div>
      <v-sparkline
        v-if="activeIocCard.data.length > 1"
        :model-value="activeIocCard.data"
        :gradient="['#f72047', '#ffd200', '#1feaea']"
        :line-width="2"
        :smooth="8"
        :padding="6"
        auto-draw
      />
    </v-card>

    <!-- Own stations data carousel -->
    <div v-if="showCarousel && carouselPages.length > 0" class="data-carousel-position">
      <v-carousel
        height="72vh"
        cycle
        hide-delimiters
        show-arrows="hover"
        style="width: 310px"
      >
        <v-carousel-item v-for="(group, idx) in carouselPages" :key="idx">
          <div class="d-flex flex-column ga-2">
            <v-card
              v-for="card in group"
              :key="`${card.stationName}-${card.itemName}`"
              class="card-color pa-3"
              theme="dark"
            >
              <div class="text-subtitle-2 font-weight-bold text-white mb-1 text-truncate">
                {{ card.stationName }}: {{ card.itemName }}
              </div>
              <div class="d-flex align-center justify-space-between mb-1">
                <span class="text-subtitle-1 font-weight-bold text-white">
                  {{ card.value }} <small>{{ card.unit }}</small>
                </span>
                <span class="text-body-2 text-white">{{ card.change }}</span>
                <v-icon :color="trendColor(card.icon)">{{ card.icon }}</v-icon>
              </div>
              <v-sparkline
                v-if="card.data.length > 1"
                :model-value="card.data"
                :gradient="['#f72047', '#ffd200', '#1feaea']"
                :line-width="2"
                :smooth="8"
                :padding="6"
                auto-draw
              />
            </v-card>
          </div>
        </v-carousel-item>
      </v-carousel>
    </div>

    <!-- Station playback selection dialog -->
    <v-dialog v-model="showSelectDialog" max-width="500">
      <v-card>
        <v-card-title>{{ t('showData.settingDialog.realTimeDataSetting') }}</v-card-title>
        <v-card-text>
          <div class="text-subtitle-2 mb-1">1. {{ t('showData.settingDialog.glossStation') }}</div>
          <v-autocomplete
            v-model="selectedGlossNames"
            :items="glossList"
            item-title="name"
            item-value="name"
            :label="t('showData.settingDialog.selectStation')"
            :disabled="!showGloss"
            multiple
            chips
            closable-chips
            clearable
            density="compact"
            class="mb-3"
          />

          <div class="text-subtitle-2 mb-1">2. {{ t('showData.settingDialog.showStation') }}</div>
          <v-autocomplete
            v-model="selectedIocNames"
            :items="iocList"
            item-title="name"
            item-value="name"
            :label="t('showData.settingDialog.selectStation')"
            :disabled="!showIoc"
            multiple
            chips
            closable-chips
            clearable
            density="compact"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showSelectDialog = false">
            {{ t('showData.settingDialog.cancelBtn') }}
          </v-btn>
          <v-btn color="primary" variant="flat" @click="saveSelectStations">
            {{ t('showData.settingDialog.saveBtn') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import L from 'leaflet';
import mapConfig, { mapboxTileUrl } from '@/config/map';
import { publicAsset } from '@/config/common';
import {
  getDataHistoryApi,
  getGlossDataApi,
  getIocHistoryApi,
  getPsmslDataApi,
  getSeaHeightDataApi,
  getSonelDataApi,
  listItemsApi,
  listStationsApi,
} from '@/api/endpoints';
import type {
  GlossStation,
  Item,
  PsmslStation,
  SeaLevelPoint,
  SonelStation,
  Station,
} from '@/types/api';
import { parseLatLng } from '@/utils/format';
import { getUnitForItem } from '@/utils/units';

interface CarouselCard {
  stationName: string;
  itemName: string;
  value: string;
  unit: string;
  change: string;
  icon: 'mdi-arrow-up' | 'mdi-arrow-down' | 'mdi-equal';
  data: number[];
}

interface IocCardInfo {
  name: string;
  currentValue: string;
  change: string;
  icon: 'mdi-arrow-up' | 'mdi-arrow-down' | 'mdi-equal';
  data: number[];
}

const props = defineProps<{
  active: boolean;
}>();

const emit = defineEmits<{
  readyForGuide: [];
}>();

const { t } = useI18n();
const mapRef = ref<HTMLDivElement | null>(null);

const showGloss = ref(true);
const showIoc = ref(false);
const showSonel = ref(false);
const showPsmsl = ref(false);
const showCarousel = ref(false);
const showSelectDialog = ref(false);

const glossList = ref<GlossStation[]>([]);
const iocList = ref<SeaLevelPoint[]>([]);
const ownStations = ref<Station[]>([]);
const ownItems = ref<Item[]>([]);
const selectedGlossNames = ref<string[]>([]);
const selectedIocNames = ref<string[]>([]);
const carouselCards = ref<CarouselCard[]>([]);
const activeIocCard = ref<IocCardInfo | null>(null);

let leafMap: L.Map | null = null;
const canvasRenderer = L.canvas({ padding: 0.5 });
const glossLayer = L.layerGroup();
const iocLayer = L.layerGroup();
const sonelLayer = L.layerGroup();
const psmslLayer = L.layerGroup();
const customLayer = L.layerGroup();

const glossMarkerMap = new Map<string, L.Marker>();
const iocMarkerMap = new Map<string, L.Marker>();
const iocIconCache = new Map<string, L.Icon>();
let sonelLoaded = false;
let psmslLoaded = false;

let cycleTimer: ReturnType<typeof setInterval> | null = null;
let carouselTimer: ReturnType<typeof setInterval> | null = null;
let glossIdx = 0;
let iocIdx = 0;

const iocLegends = [
  { key: 'p6', src: './p6.png', value: '>10' },
  { key: 'p4', src: './p4.png', value: '5~10' },
  { key: 'p2', src: './p2.png', value: '2~5' },
  { key: 'p1', src: './p1.png', value: '0.5~2' },
  { key: 'pm0', src: './pm0.png', value: '-0.5~0.5' },
  { key: 'm1', src: './m1.png', value: '-2~-0.5' },
  { key: 'm2', src: './m2.png', value: '-5~-2' },
  { key: 'm4', src: './m4.png', value: '-10~-5' },
  { key: 'm6', src: './m6.png', value: '<-10' },
];

const carouselPages = computed<CarouselCard[][]>(() => {
  const pages: CarouselCard[][] = [];
  for (let i = 0; i < carouselCards.value.length; i += 3) {
    pages.push(carouselCards.value.slice(i, i + 3));
  }
  return pages;
});

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function trendColor(icon: string): string {
  if (icon === 'mdi-arrow-up') return '#06fd50';
  if (icon === 'mdi-equal') return '#06fdfd';
  return '#fd0606';
}

function iocIconUrl(value: number): string {
  if (value > -0.5 && value < 0.5) return './pm0.png';
  if (value >= 0.5 && value < 2) return './p1.png';
  if (value >= 2 && value < 5) return './p2.png';
  if (value >= 5 && value < 10) return './p4.png';
  if (value >= 10) return './p6.png';
  if (value >= -2 && value < -0.5) return './m1.png';
  if (value >= -5 && value < -2) return './m2.png';
  if (value >= -10 && value < -5) return './m4.png';
  return './m6.png';
}

function getIocIcon(value: number): L.Icon {
  const url = iocIconUrl(value);
  let icon = iocIconCache.get(url);
  if (!icon) {
    icon = L.icon({ iconUrl: url, iconSize: [28, 28] });
    iocIconCache.set(url, icon);
  }
  return icon;
}

function sonelFillColor(flag: number | null): string {
  switch (flag) {
    case 1:
      return '#2196F3';
    case 2:
      return '#FDD835';
    case 3:
      return '#AB47BC';
    case 4:
      return '#EF5350';
    case 5:
      return '#4CAF50';
    default:
      return '#EF5350';
  }
}

function sonelIconUrl(flag: number | null): string {
  switch (flag) {
    case 1:
      return './marker-blue.png';
    case 2:
      return './marker-yellow.png';
    case 3:
      return './marker-purple.png';
    case 4:
      return './marker-red.png';
    case 5:
      return './marker-green.png';
    default:
      return './marker-red.png';
  }
}

function sonelLegendText(flag: number): string {
  switch (flag) {
    case 1:
      return t('showData.sonelLegends.workBest');
    case 2:
      return t('showData.sonelLegends.workBetter');
    case 3:
      return t('showData.sonelLegends.workBad');
    case 4:
      return t('showData.sonelLegends.noExits');
    case 5:
      return t('showData.sonelLegends.fromCountry');
    default:
      return '';
  }
}

function dateGte(d1?: string, d2?: string): boolean {
  if (!d1 || !d2) return false;
  return Date.parse(d1) >= Date.parse(d2);
}

function buildGlossPopup(st: GlossStation): string {
  const fields: Array<[string, string | undefined]> = [
    ['latestBodc', st.latestBodc],
    ['latestSonel', st.latestSonel],
    ['latestPsmsl', st.latestPsmsl],
    ['latestJasl', st.latestJasl],
    ['latestPsmslRlr', st.latestPsmslRlr],
    ['latestUhslcFast', st.latestUhslcFast],
    ['latestVliz', st.latestVliz],
  ];
  const rows = fields
    .filter(([, v]) => Boolean(v))
    .map(([k, v]) => `<div>${escapeHtml(k)}: ${escapeHtml(v)}</div>`)
    .join('');
  const iocLink = st['IOC code']
    ? `<div><a target="_blank" rel="noopener" href="https://www.ioc-sealevelmonitoring.org/station.php?code=${encodeURIComponent(st['IOC code'])}" style="color:#4cbaff">ioc-sealevelmonitoring</a></div>`
    : '';
  return `<div class="bs-popup"><strong>${escapeHtml(st.name)}</strong><div>country: ${escapeHtml(st.country)}</div>${rows}${iocLink}</div>`;
}

function buildSonelPopup(st: SonelStation): string {
  return `<div class="bs-popup"><strong>${escapeHtml(st.sta_name)}</strong><div>country: ${escapeHtml(st.sta_pays)}</div></div>`;
}

function buildPsmslPopup(st: PsmslStation): string {
  return `<div class="bs-popup"><strong>${escapeHtml(st['Station Name'])}</strong><div>country: ${escapeHtml(st.Country)}</div><div>Data: ${escapeHtml(st.Date)}</div><div>Coastline: ${escapeHtml(st.Coastline)}</div><div><a target="_blank" rel="noopener" href="https://www.psmsl.org/data/obtaining/stations/${encodeURIComponent(String(st.id))}.php" style="color:#4cbaff">PSMSL(${escapeHtml(st.id)})</a></div></div>`;
}

function buildOwnStationPopup(st: Station): string {
  return `<div class="bs-popup"><strong>${escapeHtml(st.name)}</strong><div>${escapeHtml(st.location?.name)}</div><div>${escapeHtml(st.partner?.name)}</div></div>`;
}

async function loadGlossStations(): Promise<void> {
  try {
    const list = await getGlossDataApi();
    const refRow = list.find((g) => g['@_id'] === 0);
    for (const g of list) {
      const faster =
        refRow &&
        (dateGte(g.latestJasl, refRow.latestJasl) ||
          dateGte(g.latestPsmsl, refRow.latestPsmsl) ||
          dateGte(g.latestPsmslRlr, refRow.latestPsmslRlr) ||
          dateGte(g.latestSonel, refRow.latestSonel) ||
          dateGte(g.latestUhslcFast, refRow.latestUhslcFast) ||
          dateGte(g.latestVliz, refRow.latestVliz));
      g.dateUpdated = faster ? 'faster' : 'slower';
    }
    glossList.value = list;
    glossLayer.clearLayers();
    glossMarkerMap.clear();
    const fastIcon = L.icon({ iconUrl: './tidegauge-new.png', iconSize: [25, 25] });
    const slowIcon = L.icon({ iconUrl: './tidegauge-this.png', iconSize: [25, 25] });

    for (const g of list) {
      if (!g.latitude || !g.longitude) continue;
      const marker = L.marker([g.latitude, g.longitude], {
        icon: g.dateUpdated === 'faster' ? fastIcon : slowIcon,
      });
      marker.bindPopup(() => buildGlossPopup(g), { minWidth: 210 });
      marker.addTo(glossLayer);
      glossMarkerMap.set(g.name, marker);
    }
  } catch {
    glossList.value = [];
  }
}

async function loadIocStations(): Promise<void> {
  try {
    const list = await getSeaHeightDataApi();
    iocList.value = list;
    iocLayer.clearLayers();
    iocMarkerMap.clear();
    for (const item of list) {
      const marker = L.marker([item.value[1], item.value[0]], {
        icon: getIocIcon(item.value[2]),
      });
      marker.on('click', () => {
        showIocStationCard(item.name);
      });
      marker.addTo(iocLayer);
      iocMarkerMap.set(item.name, marker);
    }
  } catch {
    iocList.value = [];
  }
}

async function loadSonelStations(): Promise<void> {
  if (sonelLoaded) return;
  sonelLoaded = true;
  try {
    const list = await getSonelDataApi();
    sonelLayer.clearLayers();
    for (const st of list) {
      if (!st.sta_lat || !st.sta_lon) continue;
      const marker = L.circleMarker([st.sta_lat, st.sta_lon], {
        renderer: canvasRenderer,
        radius: 6,
        color: '#ffffff',
        weight: 1.5,
        fillColor: sonelFillColor(st.sta_etat),
        fillOpacity: 0.9,
      });
      marker.bindPopup(() => buildSonelPopup(st), { minWidth: 200 });
      marker.addTo(sonelLayer);
    }
  } catch {
    sonelLoaded = false;
  }
}

async function loadPsmslStations(): Promise<void> {
  if (psmslLoaded) return;
  psmslLoaded = true;
  try {
    const list = await getPsmslDataApi();
    psmslLayer.clearLayers();
    for (const st of list) {
      if (!st.Lat || !st.Lon) continue;
      const marker = L.circleMarker([st.Lat, st.Lon], {
        renderer: canvasRenderer,
        radius: 5,
        color: '#ffffff',
        weight: 1,
        fillColor: '#1976D2',
        fillOpacity: 0.85,
      });
      marker.bindPopup(() => buildPsmslPopup(st), { minWidth: 200 });
      marker.addTo(psmslLayer);
    }
  } catch {
    psmslLoaded = false;
  }
}

async function loadOwnStations(): Promise<void> {
  try {
    const [stations, items] = await Promise.all([listStationsApi(), listItemsApi()]);
    ownStations.value = stations;
    ownItems.value = items;
    customLayer.clearLayers();
    const icon = L.icon({ iconUrl: './tidegauge-screen.png', iconSize: [30, 30] });
    for (const st of stations) {
      const coords = parseLatLng(st.location?.position);
      if (!coords) continue;
      const marker = L.marker(coords, { icon });
      marker.bindPopup(() => buildOwnStationPopup(st), { minWidth: 200 });
      marker.addTo(customLayer);
    }
  } catch {
    ownStations.value = [];
    ownItems.value = [];
  }
}

async function refreshCarouselCards(): Promise<void> {
  if (!showCarousel.value || !props.active || ownItems.value.length === 0) return;
  const end = Date.now();
  const start = end - 10 * 60_000;
  const stationById = new Map(ownStations.value.map((s) => [s.id, s]));

  const results = await Promise.allSettled(
    ownItems.value.map(async (item): Promise<CarouselCard | null> => {
      const st = stationById.get(item.station_id);
      if (!st) return null;
      const pts = await getDataHistoryApi({
        item_id: item.id,
        station_id: item.station_id,
        item_name: item.name,
        start,
        end,
      });
      const vals = pts.map((p) => p.val);
      let latest = 'NULL';
      let delta = 0;
      if (vals.length > 0) {
        latest = vals[vals.length - 1].toFixed(3);
        if (vals.length > 1) {
          delta = vals[vals.length - 1] - vals[vals.length - 2];
        }
      }
      let icon: CarouselCard['icon'] = 'mdi-equal';
      if (delta > 0) icon = 'mdi-arrow-up';
      else if (delta < 0) icon = 'mdi-arrow-down';

      return {
        stationName: st.name,
        itemName: item.name,
        value: latest,
        unit: getUnitForItem(item),
        change: Math.abs(delta).toFixed(3),
        icon,
        data: vals,
      };
    }),
  );

  carouselCards.value = results
    .filter((r): r is PromiseFulfilledResult<CarouselCard | null> => r.status === 'fulfilled')
    .map((r) => r.value)
    .filter((c): c is CarouselCard => c !== null);
}

async function showIocStationCard(code: string): Promise<void> {
  try {
    const rows = await getIocHistoryApi(code);
    const data = rows.map((r) => parseFloat(r[1])).filter((n) => Number.isFinite(n));
    let currentValue = 'NULL';
    let delta = 0;
    if (data.length > 0) {
      currentValue = data[data.length - 1].toFixed(3);
      if (data.length > 1) {
        delta = data[data.length - 1] - data[data.length - 2];
      }
    }
    const icon: IocCardInfo['icon'] =
      delta > 0 ? 'mdi-arrow-up' : delta < 0 ? 'mdi-arrow-down' : 'mdi-equal';
    activeIocCard.value = {
      name: code,
      currentValue,
      change: Math.abs(delta).toFixed(3),
      icon,
      data,
    };
  } catch {
    activeIocCard.value = {
      name: code,
      currentValue: 'NULL',
      change: '0.000',
      icon: 'mdi-equal',
      data: [],
    };
  }
}

function toggleGloss(val: boolean | null): void {
  if (!leafMap) return;
  if (val) glossLayer.addTo(leafMap);
  else leafMap.removeLayer(glossLayer);
}

async function toggleIoc(val: boolean | null): Promise<void> {
  if (!leafMap) return;
  if (val) {
    if (iocList.value.length === 0) await loadIocStations();
    iocLayer.addTo(leafMap);
  } else {
    leafMap.removeLayer(iocLayer);
    activeIocCard.value = null;
  }
}

async function toggleSonel(val: boolean | null): Promise<void> {
  if (!leafMap) return;
  if (val) {
    await loadSonelStations();
    sonelLayer.addTo(leafMap);
  } else {
    leafMap.removeLayer(sonelLayer);
  }
}

async function togglePsmsl(val: boolean | null): Promise<void> {
  if (!leafMap) return;
  if (val) {
    await loadPsmslStations();
    psmslLayer.addTo(leafMap);
  } else {
    leafMap.removeLayer(psmslLayer);
  }
}

function stopCarouselPolling(): void {
  if (carouselTimer !== null) {
    clearInterval(carouselTimer);
    carouselTimer = null;
  }
}

function startCarouselPolling(): void {
  stopCarouselPolling();
  refreshCarouselCards();
  carouselTimer = setInterval(refreshCarouselCards, 18_000);
}

function toggleCustomStations(): void {
  showCarousel.value = !showCarousel.value;
  if (!leafMap) return;
  if (showCarousel.value) {
    customLayer.addTo(leafMap);
    startCarouselPolling();
  } else {
    leafMap.removeLayer(customLayer);
    stopCarouselPolling();
  }
}

function stopCycleTimer(): void {
  if (cycleTimer !== null) {
    clearInterval(cycleTimer);
    cycleTimer = null;
  }
}

async function stepStationCycle(): Promise<void> {
  if (!leafMap || !props.active) return;

  if (selectedGlossNames.value.length > 0 && glossIdx < selectedGlossNames.value.length) {
    const name = selectedGlossNames.value[glossIdx];
    const marker = glossMarkerMap.get(name);
    if (marker) {
      activeIocCard.value = null;
      marker.openPopup();
      leafMap.setView(marker.getLatLng(), leafMap.getZoom(), { animate: true });
    }
    glossIdx += 1;
    if (glossIdx >= selectedGlossNames.value.length && selectedIocNames.value.length === 0) {
      glossIdx = 0;
    }
    return;
  }

  if (selectedIocNames.value.length > 0) {
    const code = selectedIocNames.value[iocIdx];
    const marker = iocMarkerMap.get(code);
    await showIocStationCard(code);
    if (marker) {
      leafMap.setView(marker.getLatLng(), leafMap.getZoom(), { animate: true });
    }
    iocIdx += 1;
    if (iocIdx >= selectedIocNames.value.length) {
      iocIdx = 0;
      glossIdx = 0;
    }
  }
}

function saveSelectStations(): void {
  showSelectDialog.value = false;
  stopCycleTimer();
  glossIdx = 0;
  iocIdx = 0;
  if (selectedGlossNames.value.length === 0 && selectedIocNames.value.length === 0) {
    return;
  }
  stepStationCycle();
  cycleTimer = setInterval(stepStationCycle, 5000);
}

watch(
  () => props.active,
  (isActive) => {
    if (isActive) {
      setTimeout(() => leafMap?.invalidateSize(), 50);
      if (showCarousel.value) startCarouselPolling();
    } else {
      stopCarouselPolling();
    }
  },
);

onMounted(async () => {
  if (mapRef.value) {
    leafMap = L.map(mapRef.value, {
      attributionControl: false,
      zoomControl: false,
    }).setView(mapConfig.bigScreenCenter, mapConfig.bigScreenZoom);

    L.tileLayer(mapboxTileUrl(mapConfig.bigScreenStyle), {
      maxZoom: mapConfig.maxZoom,
      tileSize: mapConfig.tileSize,
      zoomOffset: -1,
    }).addTo(leafMap);

    L.control.zoom({ position: 'bottomright' }).addTo(leafMap);
    glossLayer.addTo(leafMap);
  }

  await Promise.allSettled([loadGlossStations(), loadOwnStations()]);
  emit('readyForGuide');
});

onBeforeUnmount(() => {
  stopCycleTimer();
  stopCarouselPolling();
  glossMarkerMap.clear();
  iocMarkerMap.clear();
  leafMap?.remove();
  leafMap = null;
});
</script>

<style scoped>
.map-stations-wrap {
  position: relative;
  height: calc(100vh - 80px);
  width: 100%;
}

.map-canvas {
  height: 100%;
  width: 100%;
}

.top-right-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 500;
}

.legend-card {
  position: absolute;
  bottom: 14px;
  left: 14px;
  z-index: 500;
}

.sources-card {
  position: absolute;
  bottom: 92px;
  right: 12px;
  z-index: 500;
}

.bottom-center-btn {
  position: absolute;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 500;
}

.ioc-card {
  position: absolute;
  bottom: 84px;
  left: 190px;
  z-index: 500;
}

.data-carousel-position {
  position: absolute;
  top: 56px;
  right: 12px;
  z-index: 500;
}

.station-data-info {
  overflow: hidden;
  white-space: nowrap;
  position: absolute;
  top: 10px;
  left: 120px;
  right: 80px;
  z-index: 450;
  pointer-events: none;
}

.station-data-info p {
  display: inline-block;
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
  color: #e91e63;
  animation: marquee-scroll 55s linear infinite;
}

@keyframes marquee-scroll {
  0% {
    transform: translateX(100%);
  }
  100% {
    transform: translateX(-100%);
  }
}

:deep(.leaflet-popup-content-wrapper) {
  background: #000337;
  color: #ffffff;
  border: 1px solid #4cbaff;
}

:deep(.leaflet-popup-tip) {
  background: #000337;
}
</style>
