<template>
  <div class="login-page">
    <div ref="mapRef" class="map-canvas" />

    <div class="overlay-layer">
      <!-- Top-right action bar (desktop: floating pill; mobile: full-width compact header) -->
      <v-card class="top-actions" elevation="6" rounded="pill">
        <div class="brand-inline d-flex align-center ga-2 min-w-0">
          <img :src="faviconImg" height="24" alt="logo" class="flex-shrink-0" />
          <span class="brand-inline-title font-weight-bold text-truncate">
            {{ t('systemName') }}
          </span>
        </div>

        <div class="d-flex align-center ga-1 flex-shrink-0">
          <v-menu>
            <template #activator="{ props }">
              <v-btn
                v-bind="props"
                variant="text"
                size="small"
                rounded="pill"
                prepend-icon="mdi-translate"
                class="lang-btn text-medium-emphasis"
              >
                <span class="lang-label">{{ commonConfig.langs[locale as LocaleCode] || locale }}</span>
              </v-btn>
            </template>
            <v-list density="compact">
              <v-list-item
                v-for="(label, code) in commonConfig.langs"
                :key="code"
                :active="locale === code"
                @click="changeLocale(code as LocaleCode)"
              >
                <v-list-item-title>{{ label }}</v-list-item-title>
              </v-list-item>
            </v-list>
          </v-menu>

          <v-btn
            color="primary"
            variant="flat"
            size="small"
            rounded="pill"
            prepend-icon="mdi-account"
            class="px-4"
            @click="openLoginDialog"
          >
            {{ t('account.signIn') }}
          </v-btn>
        </div>
      </v-card>

      <!-- Top-left station count & location list card -->
      <v-card class="overview-panel" elevation="6" rounded="xl">
        <div class="brand-header px-3 pt-3 pb-2 d-flex align-center ga-2">
          <img :src="faviconImg" height="24" alt="logo" class="flex-shrink-0" />
          <span class="brand-title font-weight-bold text-truncate">
            {{ t('systemName') }}
          </span>
        </div>
        <v-divider class="brand-divider" />

        <div class="overview-header pa-3 d-flex align-center ga-3">
          <div class="count-badge d-flex align-center justify-center flex-shrink-0">
            <v-icon color="primary" size="24">mdi-map-marker-radius-outline</v-icon>
          </div>

          <div class="flex-grow-1 min-w-0">
            <div class="d-flex align-baseline ga-2">
              <span class="station-count text-primary">
                {{ loadingStations ? '—' : loadError ? '—' : stations.length }}
              </span>
              <span class="station-count-label text-high-emphasis text-truncate">
                {{ t('login.stationCountLabel') }}
              </span>
            </div>
            <div class="overview-subtitle text-medium-emphasis text-truncate">
              <template
                v-if="!loadingStations && !loadError && stations.length > 0 && mappedCount < stations.length"
              >
                {{ t('login.mappedSummary', { mapped: mappedCount, total: stations.length }) }}
              </template>
              <template v-else>
                {{ t('login.stationOverviewTitle') }}
              </template>
            </div>
          </div>

          <div class="d-flex align-center flex-shrink-0">
            <v-tooltip v-if="mappedCount > 0" location="bottom">
              <template #activator="{ props }">
                <v-btn
                  v-bind="props"
                  icon="mdi-crosshairs-gps"
                  variant="text"
                  size="small"
                  density="comfortable"
                  :aria-label="t('login.resetView')"
                  @click="fitAllStations(true)"
                />
              </template>
              {{ t('login.resetView') }}
            </v-tooltip>

            <v-btn
              v-if="!loadError && stations.length > 0"
              :icon="listExpanded ? 'mdi-chevron-up' : 'mdi-chevron-down'"
              variant="text"
              size="small"
              density="comfortable"
              :aria-label="t('login.toggleStationList')"
              @click="listExpanded = !listExpanded"
            />
          </div>
        </div>

        <v-progress-linear v-if="loadingStations" indeterminate color="primary" height="2" />

        <template v-if="!loadingStations && loadError">
          <v-divider />
          <div class="px-3 py-2 d-flex align-center justify-space-between ga-2">
            <span class="text-caption text-medium-emphasis">{{ t('login.loadFailed') }}</span>
            <v-btn
              variant="text"
              color="primary"
              size="x-small"
              prepend-icon="mdi-refresh"
              @click="loadPublicStations"
            >
              {{ t('login.retry') }}
            </v-btn>
          </div>
        </template>

        <template v-else-if="!loadingStations && stations.length === 0">
          <v-divider />
          <div class="px-3 py-2 text-caption text-medium-emphasis">
            {{ t('login.emptyStations') }}
          </div>
        </template>

        <template v-else-if="!loadError && stations.length > 0 && listExpanded">
          <v-divider />
          <v-list density="compact" class="station-list py-1" bg-color="transparent">
            <v-list-item
              v-for="entry in stationEntries"
              :key="entry.station.id"
              :active="activeStationId === entry.station.id"
              color="primary"
              class="station-list-item"
              @click="focusStation(entry)"
            >
              <template #prepend>
                <v-icon size="18" :color="entry.coords ? 'primary' : 'grey'">
                  mdi-map-marker
                </v-icon>
              </template>

              <v-list-item-title class="text-body-2 font-weight-medium">
                {{ entry.station.name }}
              </v-list-item-title>

              <v-list-item-subtitle class="text-caption">
                {{ entry.subtitle }}
              </v-list-item-subtitle>
            </v-list-item>
          </v-list>
        </template>
      </v-card>
    </div>

    <!-- On-demand login dialog -->
    <v-dialog v-model="loginDialog" max-width="420">
      <v-card class="login-dialog-card pa-6 pt-5" rounded="xl" elevation="12">
        <div class="d-flex justify-end">
          <v-btn
            icon="mdi-close"
            variant="text"
            size="small"
            density="comfortable"
            @click="loginDialog = false"
          />
        </div>

        <div class="d-flex flex-column align-center text-center mb-1">
          <img :src="faviconImg" height="46" alt="logo" class="mb-2" />
          <h1 class="auth-title font-weight-bold">{{ t('systemName') }}</h1>
          <p class="text-body-2 text-medium-emphasis mt-1 mb-0">
            {{ t('login.signInSubtitle') }}
          </p>
        </div>

        <v-divider class="my-5" />

        <v-form ref="formRef" validate-on="submit" @submit.prevent="handleLogin">
          <v-text-field
            ref="usernameInputRef"
            v-model="form.username"
            :label="t('account.username')"
            prepend-inner-icon="mdi-account"
            :rules="[(v) => Boolean(v) || t('account.nameRules')]"
            autocomplete="username"
            class="mb-2"
          />
          <v-text-field
            v-model="form.password"
            :label="t('account.password')"
            prepend-inner-icon="mdi-lock"
            :type="showPassword ? 'text' : 'password'"
            :append-inner-icon="showPassword ? 'mdi-eye-off' : 'mdi-eye'"
            :rules="[(v) => Boolean(v) || t('account.pwsRules')]"
            autocomplete="current-password"
            class="mb-4"
            @click:append-inner="showPassword = !showPassword"
          />
          <v-btn
            type="submit"
            color="primary"
            size="large"
            block
            :loading="submitting"
          >
            {{ t('account.signIn') }}
          </v-btn>
        </v-form>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useLocale } from 'vuetify';
import type { VForm, VTextField } from 'vuetify/components';
import L from 'leaflet';
import faviconImg from '@/assets/i/favicon.png';
import { isRequestCanceled, listPublicStationsApi } from '@/api/endpoints';
import commonConfig, { publicAsset, type LocaleCode } from '@/config/common';
import mapConfig, { resolveTileLayerSpec } from '@/config/map';
import { useAuthStore } from '@/stores/auth';
import { useNotifyStore } from '@/stores/notify';
import type { PublicStation } from '@/types/api';
import { formatCoords, normalizeLongitude, parseLatLng } from '@/utils/format';

interface StationEntry {
  station: PublicStation;
  coords: [number, number] | null;
  locationName: string;
  coordsLabel: string;
  subtitle: string;
}

const DESKTOP_BREAKPOINT = 960;

const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const vuetifyLocale = useLocale();
const auth = useAuthStore();
const notify = useNotifyStore();

const formRef = ref<VForm | null>(null);
const usernameInputRef = ref<VTextField | null>(null);
const mapRef = ref<HTMLDivElement | null>(null);
const loginDialog = ref(false);
const showPassword = ref(false);
const submitting = ref(false);

const stations = ref<PublicStation[]>([]);
const loadingStations = ref(true);
const loadError = ref(false);
const activeStationId = ref<string | null>(null);
const listExpanded = ref(typeof window === 'undefined' ? true : window.innerWidth >= DESKTOP_BREAKPOINT);

const form = ref({
  username: localStorage.getItem('username') || '',
  password: '',
});

let leafMap: L.Map | null = null;
let mapResizeObserver: ResizeObserver | null = null;
let mobileMediaQuery: MediaQueryList | null = null;
let stationsController: AbortController | null = null;
const markerMap = new Map<string, L.Marker>();

const stationIcon = L.icon({
  iconUrl: publicAsset('tidegauge.png'),
  iconSize: [28, 30],
  iconAnchor: [14, 30],
  popupAnchor: [0, -28],
  tooltipAnchor: [0, -26],
});

const stationEntries = computed<StationEntry[]>(() =>
  stations.value.map((station) => {
    const rawCoords = parseLatLng(station.location?.position);
    const coords: [number, number] | null = rawCoords
      ? [rawCoords[0], normalizeLongitude(rawCoords[1])]
      : null;
    const locationName = (station.location?.name || '').trim();
    const coordsLabel = coords ? formatCoords(coords[0], coords[1]) : '';
    let subtitle = t('login.noCoordinates');
    if (locationName && coordsLabel) {
      subtitle = `${locationName} · ${coordsLabel}`;
    } else if (locationName) {
      subtitle = locationName;
    } else if (coordsLabel) {
      subtitle = coordsLabel;
    }
    return { station, coords, locationName, coordsLabel, subtitle };
  }),
);

const mappedEntries = computed(() =>
  stationEntries.value.filter(
    (entry): entry is StationEntry & { coords: [number, number] } => entry.coords !== null,
  ),
);

const mappedCount = computed(() => mappedEntries.value.length);

watch(loginDialog, (open) => {
  if (!open) {
    formRef.value?.resetValidation();
  }
});

function openLoginDialog(): void {
  loginDialog.value = true;
  void nextTick(() => {
    usernameInputRef.value?.focus();
  });
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildStationPopup(entry: StationEntry): string {
  const locLine = entry.locationName
    ? `<div class="login-station-popup__loc">${escapeHtml(entry.locationName)}</div>`
    : '';
  const coordsLine = entry.coordsLabel
    ? `<div class="login-station-popup__coords">${escapeHtml(entry.coordsLabel)}</div>`
    : '';
  return `<div class="login-station-popup"><div class="login-station-popup__name">${escapeHtml(entry.station.name)}</div>${locLine}${coordsLine}</div>`;
}

function syncMarkers(): void {
  if (!leafMap) return;
  for (const marker of markerMap.values()) {
    leafMap.removeLayer(marker);
  }
  markerMap.clear();

  for (const entry of mappedEntries.value) {
    const marker = L.marker(entry.coords, {
      icon: stationIcon,
      title: entry.station.name,
    }).addTo(leafMap);

    marker.bindTooltip(escapeHtml(entry.station.name), {
      direction: 'top',
      opacity: 0.92,
    });
    marker.bindPopup(() => buildStationPopup(entry), {
      minWidth: 180,
      autoPanPaddingTopLeft: L.point(24, 148),
      autoPanPaddingBottomRight: L.point(24, 36),
    });
    marker.on('click', () => {
      activeStationId.value = entry.station.id;
    });
    markerMap.set(entry.station.id, marker);
  }
}

function fitAllStations(animate = false): void {
  if (!leafMap) return;
  activeStationId.value = null;
  leafMap.closePopup();

  const entries = mappedEntries.value;
  if (entries.length === 0) {
    leafMap.setView(mapConfig.center, mapConfig.zoom, { animate });
    return;
  }
  if (entries.length === 1) {
    leafMap.setView(entries[0].coords, 6, { animate });
    return;
  }

  const bounds = L.latLngBounds(entries.map((entry) => entry.coords));
  const lngSpan = Math.abs(bounds.getEast() - bounds.getWest());
  const width = mapRef.value?.clientWidth ?? 0;

  let paddingTopLeft: [number, number] = [24, 144];
  let paddingBottomRight: [number, number] = [24, 36];

  if (width >= DESKTOP_BREAKPOINT) {
    paddingTopLeft = listExpanded.value && lngSpan <= 150 ? [352, 72] : [48, 76];
    paddingBottomRight = [48, 48];
  }

  leafMap.fitBounds(bounds, {
    paddingTopLeft,
    paddingBottomRight,
    maxZoom: 6,
    animate,
  });
}

function focusStation(entry: StationEntry): void {
  activeStationId.value = entry.station.id;
  if (!leafMap || !entry.coords) return;

  const width = mapRef.value?.clientWidth ?? 0;
  const targetZoom = Math.max(leafMap.getZoom(), 6);

  if (width < DESKTOP_BREAKPOINT) {
    listExpanded.value = false;
  }

  const projected = leafMap.project(entry.coords, targetZoom);
  let targetLatLng: L.LatLngExpression = entry.coords;
  if (width >= DESKTOP_BREAKPOINT && listExpanded.value) {
    // Shift center left so the marker and popup rest in the open area right of the panel.
    targetLatLng = leafMap.unproject(projected.subtract(L.point(160, 0)), targetZoom);
  } else if (width < DESKTOP_BREAKPOINT) {
    targetLatLng = leafMap.unproject(projected.subtract(L.point(0, 56)), targetZoom);
  }

  leafMap.flyTo(targetLatLng, targetZoom, { duration: 0.6 });
  markerMap.get(entry.station.id)?.openPopup();
}

function handleViewportChange(ev: MediaQueryListEvent): void {
  listExpanded.value = !ev.matches;
}

async function loadPublicStations(): Promise<void> {
  stationsController?.abort();
  const controller = new AbortController();
  stationsController = controller;

  loadingStations.value = true;
  loadError.value = false;
  try {
    const list = await listPublicStationsApi(controller.signal);
    if (stationsController !== controller) return;
    stations.value = list;
    syncMarkers();
    fitAllStations(false);
  } catch (err) {
    if (isRequestCanceled(err) || stationsController !== controller) return;
    stations.value = [];
    loadError.value = true;
    syncMarkers();
  } finally {
    if (stationsController === controller) {
      loadingStations.value = false;
      stationsController = null;
    }
  }
}

function changeLocale(code: LocaleCode): void {
  locale.value = code;
  vuetifyLocale.current.value = code;
  localStorage.setItem('lang', code);
}

async function handleLogin(): Promise<void> {
  const valid = await formRef.value?.validate();
  if (!valid?.valid) return;

  submitting.value = true;
  try {
    await auth.login(form.value.username.trim(), form.value.password);
    loginDialog.value = false;
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/stationList';
    await router.replace(redirect);
  } catch {
    notify.toast(t('login.invalidCredentials'), 'error');
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    mobileMediaQuery = window.matchMedia(`(max-width: ${DESKTOP_BREAKPOINT - 1}px)`);
    listExpanded.value = !mobileMediaQuery.matches;
    mobileMediaQuery.addEventListener('change', handleViewportChange);
  }

  if (mapRef.value) {
    leafMap = L.map(mapRef.value, {
      attributionControl: false,
      zoomControl: false,
      worldCopyJump: true,
      minZoom: 2,
      maxBounds: [
        [-85, -Infinity],
        [85, Infinity],
      ],
      maxBoundsViscosity: 0.85,
    }).setView(mapConfig.center, mapConfig.zoom);

    const tileSpec = resolveTileLayerSpec(mapConfig.style);
    L.tileLayer(tileSpec.url, tileSpec.options).addTo(leafMap);
    L.control.zoom({ position: 'bottomright' }).addTo(leafMap);

    if (typeof ResizeObserver !== 'undefined') {
      mapResizeObserver = new ResizeObserver(() => {
        leafMap?.invalidateSize();
      });
      mapResizeObserver.observe(mapRef.value);
    }
  }
  void loadPublicStations();
});

onBeforeUnmount(() => {
  stationsController?.abort();
  stationsController = null;
  mobileMediaQuery?.removeEventListener('change', handleViewportChange);
  mobileMediaQuery = null;
  mapResizeObserver?.disconnect();
  mapResizeObserver = null;
  markerMap.clear();
  leafMap?.remove();
  leafMap = null;
});
</script>

<style scoped>
.login-page {
  position: relative;
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  height: 100dvh;
  overflow: hidden;
  background: #cad2d3;
}

.map-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background: #cad2d3;
}

.map-canvas.leaflet-container {
  background: #cad2d3;
}

.overlay-layer {
  position: relative;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 500;
}

.top-actions {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 520;
  display: flex;
  align-items: center;
  padding: 6px 8px;
  pointer-events: auto;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(15, 23, 42, 0.08);
}

.brand-inline {
  display: none !important;
}

.overview-panel {
  position: absolute;
  top: 16px;
  left: 16px;
  width: 316px;
  z-index: 510;
  pointer-events: auto;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(15, 23, 42, 0.08);
  overflow: hidden;
}

.brand-title {
  font-size: 0.95rem;
  color: #0f172a;
}

.count-badge {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(25, 118, 210, 0.1);
}

.station-count {
  font-size: 1.65rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.station-count-label {
  font-size: 0.95rem;
  font-weight: 600;
  line-height: 1.25;
}

.overview-subtitle {
  font-size: 0.75rem;
  line-height: 1.35;
  margin-top: 2px;
}

.station-list {
  max-height: min(46vh, 360px);
  overflow-y: auto;
}

.station-list-item {
  cursor: pointer;
}

.station-list-item :deep(.v-list-item__spacer) {
  width: 10px;
}

.station-list-item :deep(.v-list-item-subtitle) {
  line-height: 1.35;
  padding-bottom: 1px;
}

.auth-title {
  font-size: 1.45rem;
  line-height: 1.3;
  color: #0f172a;
}

.min-w-0 {
  min-width: 0;
}

.login-page :deep(.leaflet-bottom.leaflet-right) {
  margin-right: 12px;
  margin-bottom: 12px;
}

:deep(.login-station-popup__name) {
  font-weight: 600;
  font-size: 0.9rem;
  color: #0f172a;
  margin-bottom: 2px;
}

:deep(.login-station-popup__loc) {
  font-size: 0.8rem;
  color: #334155;
}

:deep(.login-station-popup__coords) {
  font-size: 0.75rem;
  color: #64748b;
  font-variant-numeric: tabular-nums;
  margin-top: 2px;
}

@media (max-width: 959px) {
  .overlay-layer {
    display: flex;
    flex-direction: column;
    padding: 12px;
    gap: 8px;
  }

  .top-actions {
    position: relative;
    top: auto;
    right: auto;
    width: 100%;
    justify-content: space-between;
    border-radius: 16px !important;
    padding: 8px 10px 8px 12px;
    gap: 8px;
  }

  .brand-inline {
    display: flex !important;
  }

  .brand-inline-title {
    font-size: 0.95rem;
    color: #0f172a;
  }

  .lang-label {
    display: none;
  }

  .lang-btn {
    min-width: 34px;
    padding: 0 6px;
  }

  .overview-panel {
    position: relative;
    top: auto;
    left: auto;
    width: 100%;
  }

  .brand-header,
  .brand-divider {
    display: none !important;
  }

  .station-list {
    max-height: 44vh;
  }
}
</style>
