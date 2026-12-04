<template>
  <div class="big-screen-shell">
    <v-app-bar color="#000337" theme="dark" class="header-bar" height="64">
      <div class="d-flex align-center pl-3">
        <img :src="commonConfig.largeScreen.logoUrl" height="52" alt="logo" class="mr-3" />
        <span class="big-screen-title">{{ t('systemName') }}</span>
      </div>

      <v-spacer />

      <div class="d-flex align-center ga-4 pr-4">
        <div class="text-right">
          <div class="text-h5 font-weight-bold text-white lh-1">
            {{ currentHour }}<span class="blink-colon">:</span>{{ currentMinute }}
          </div>
          <div class="text-caption text-grey-lighten-1">{{ currentDate }}</div>
        </div>

        <v-btn
          id="back"
          rounded
          variant="outlined"
          color="cyan-accent-2"
          prepend-icon="mdi-arrow-left"
          to="/stationList"
        >
          {{ t('showData.signOutBtn') }}
        </v-btn>
      </div>
    </v-app-bar>

    <v-main class="big-screen-main">
      <!-- Floating layer switcher -->
      <div id="layerController" class="layer-controller">
        <v-btn
          color="surface"
          size="small"
          prepend-icon="mdi-layers-triple"
          :append-icon="showLayerPanel ? 'mdi-chevron-up' : 'mdi-chevron-down'"
          @click="showLayerPanel = !showLayerPanel"
        >
          {{ t('showData.overlayer.title') }}
        </v-btn>

        <v-card v-if="showLayerPanel" width="210" class="mt-2" elevation="4">
          <v-card-title class="d-flex align-center justify-space-between py-2 text-subtitle-2">
            <span>{{ t('showData.overlayer.title') }}</span>
            <v-btn
              id="setting"
              icon="mdi-cog"
              size="x-small"
              variant="text"
              @click="showPlaySettingDialog = true"
            />
          </v-card-title>
          <v-divider />
          <v-list density="compact" nav>
            <v-list-item
              v-for="layer in layers"
              :key="layer.key"
              :prepend-icon="layer.icon"
              :title="t(layer.labelKey)"
              :active="activeLayerKey === layer.key"
              color="primary"
              @click="selectLayerManually(layer.key)"
            />
          </v-list>
        </v-card>
      </div>

      <!-- Layer viewport -->
      <div class="viewport-frame">
        <MapStationsLayer
          v-show="activeLayerKey === 'mapStations'"
          :active="activeLayerKey === 'mapStations'"
          @ready-for-guide="maybeStartGuide"
        />
        <GlobeSeaHeightLayer
          v-if="mountedLayers.globeSeaHeight"
          v-show="activeLayerKey === 'globeSeaHeight'"
          :active="activeLayerKey === 'globeSeaHeight'"
        />
        <MapSeaHeightLayer
          v-if="mountedLayers.mapSeaHeight"
          v-show="activeLayerKey === 'mapSeaHeight'"
          :active="activeLayerKey === 'mapSeaHeight'"
        />
        <SeaHeightPhotoLayer
          v-if="activeLayerKey === 'seaHeightPhoto'"
          :active="activeLayerKey === 'seaHeightPhoto'"
        />
      </div>
    </v-main>

    <!-- Playback settings dialog -->
    <v-dialog v-model="showPlaySettingDialog" max-width="540">
      <v-card>
        <v-card-title>{{ t('showData.settingDialog.title') }}</v-card-title>
        <v-card-text>
          <div
            v-for="(layer, idx) in layers"
            :key="layer.key"
            class="d-flex align-center ga-2 mb-3 pa-2 rounded bg-grey-lighten-4"
          >
            <div class="d-flex flex-column">
              <v-btn
                icon="mdi-chevron-up"
                size="x-small"
                variant="text"
                :disabled="idx === 0"
                :title="t('showData.settingDialog.moveUp')"
                @click="moveLayer(idx, -1)"
              />
              <v-btn
                icon="mdi-chevron-down"
                size="x-small"
                variant="text"
                :disabled="idx === layers.length - 1"
                :title="t('showData.settingDialog.moveDown')"
                @click="moveLayer(idx, 1)"
              />
            </div>

            <v-icon size="20" class="mr-1">{{ layer.icon }}</v-icon>
            <span class="font-weight-medium flex-grow-1">{{ t(layer.labelKey) }}</span>

            <v-text-field
              v-model.number="layer.autoPlayTime"
              type="number"
              min="1"
              density="compact"
              hide-details
              :disabled="!layer.enabled"
              :suffix="t('showData.settingDialog.unit')"
              style="max-width: 110px"
            />

            <v-switch
              v-model="layer.enabled"
              color="primary"
              density="compact"
              hide-details
              class="ml-1"
            />
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showPlaySettingDialog = false">
            {{ t('showData.settingDialog.cancelBtn') }}
          </v-btn>
          <v-btn color="primary" variant="flat" @click="savePlaySettings">
            {{ t('showData.settingDialog.saveBtn') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { driver, type Driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import commonConfig from '@/config/common';
import { useNotifyStore } from '@/stores/notify';
import MapStationsLayer from './MapStationsLayer.vue';

const GlobeSeaHeightLayer = defineAsyncComponent(() => import('./GlobeSeaHeightLayer.vue'));
const MapSeaHeightLayer = defineAsyncComponent(() => import('./MapSeaHeightLayer.vue'));
const SeaHeightPhotoLayer = defineAsyncComponent(() => import('./SeaHeightPhotoLayer.vue'));

type LayerKey = 'mapStations' | 'globeSeaHeight' | 'mapSeaHeight' | 'seaHeightPhoto';

interface LayerItem {
  key: LayerKey;
  icon: string;
  labelKey: string;
  autoPlayTime: number;
  enabled: boolean;
}

const { t } = useI18n();
const notify = useNotifyStore();

const currentHour = ref('');
const currentMinute = ref('');
const currentDate = ref('');
const showLayerPanel = ref(false);
const showPlaySettingDialog = ref(false);
const activeLayerKey = ref<LayerKey>('mapStations');
const mountedLayers = reactive<Record<LayerKey, boolean>>({
  mapStations: true,
  globeSeaHeight: false,
  mapSeaHeight: false,
  seaHeightPhoto: false,
});

watch(activeLayerKey, (key) => {
  mountedLayers[key] = true;
});

const layers = ref<LayerItem[]>([
  { key: 'mapStations', icon: 'mdi-chart-line', labelKey: 'showData.overlayer.data', autoPlayTime: 40, enabled: true },
  { key: 'globeSeaHeight', icon: 'mdi-earth', labelKey: 'showData.overlayer.threedHeight', autoPlayTime: 30, enabled: true },
  { key: 'mapSeaHeight', icon: 'mdi-waveform', labelKey: 'showData.overlayer.mapSeaHeight', autoPlayTime: 30, enabled: true },
  { key: 'seaHeightPhoto', icon: 'mdi-image', labelKey: 'showData.overlayer.seaHeightPhoto', autoPlayTime: 30, enabled: true },
]);

let clockTimer: ReturnType<typeof setInterval> | null = null;
let autoPlayTimer: ReturnType<typeof setTimeout> | null = null;
let activeTour: Driver | null = null;
let guideShown = false;
let unmounted = false;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function updateClock(): void {
  const d = new Date();
  currentHour.value = pad2(d.getHours());
  currentMinute.value = pad2(d.getMinutes());
  currentDate.value = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function stopAutoPlay(): void {
  if (autoPlayTimer !== null) {
    clearTimeout(autoPlayTimer);
    autoPlayTimer = null;
  }
}

function selectLayerManually(key: LayerKey): void {
  stopAutoPlay();
  activeLayerKey.value = key;
}

function moveLayer(idx: number, delta: -1 | 1): void {
  const target = idx + delta;
  if (target < 0 || target >= layers.value.length) return;
  const copy = [...layers.value];
  const [moved] = copy.splice(idx, 1);
  copy.splice(target, 0, moved);
  layers.value = copy;
}

function runAutoPlayFrom(enabledList: LayerItem[], idx: number): void {
  stopAutoPlay();
  if (enabledList.length === 0) return;
  const current = enabledList[idx % enabledList.length];
  activeLayerKey.value = current.key;
  if (enabledList.length === 1) return;

  autoPlayTimer = setTimeout(() => {
    runAutoPlayFrom(enabledList, (idx + 1) % enabledList.length);
  }, current.autoPlayTime * 1000);
}

function savePlaySettings(): void {
  const enabled = layers.value.filter((l) => l.enabled);
  const invalid = enabled.some((l) => !Number.isFinite(l.autoPlayTime) || l.autoPlayTime <= 0);
  if (enabled.length === 0 || invalid) {
    notify.toast(t('showData.settingDialog.saveError'), 'error');
    return;
  }
  showPlaySettingDialog.value = false;
  runAutoPlayFrom(enabled, 0);
}

function maybeStartGuide(): void {
  if (guideShown || localStorage.getItem('isShowNavigation') === 'notShow') return;
  guideShown = true;

  const tour = driver({
    showProgress: true,
    nextBtnText: t('showData.screenGuide.nextBtn'),
    prevBtnText: t('showData.screenGuide.upBtn'),
    doneBtnText: t('showData.screenGuide.finishBtn'),
    steps: [
      {
        popover: {
          description: `1. ${t('showData.screenGuide.first')}`,
        },
      },
      {
        element: '#layerController',
        popover: {
          description: `2. ${t('showData.screenGuide.second')}`,
          side: 'right',
        },
      },
      {
        element: '#showStationDatas',
        popover: {
          description: `3. ${t('showData.screenGuide.selectStationDatas')}`,
          side: 'left',
        },
      },
      {
        element: '#stationLegend',
        popover: {
          description: `4. ${t('showData.screenGuide.stationLegend')}`,
          side: 'right',
        },
      },
      {
        element: '#showCustomStations',
        popover: {
          description: `5. ${t('showData.screenGuide.playCustomStation')}`,
          side: 'top',
        },
      },
      {
        element: '#dataSources',
        popover: {
          description: `6. ${t('showData.screenGuide.third')}`,
          side: 'left',
        },
      },
      {
        element: '#back',
        popover: {
          description: `7. ${t('showData.screenGuide.forth')}`,
          side: 'left',
        },
      },
    ],
    onDestroyed: () => {
      if (activeTour === tour) activeTour = null;
      if (unmounted) return;
      void notify
        .confirm({
          title: t('showData.screenGuide.isShowNavigationTitle'),
          text: t('showData.screenGuide.isShowNavigationText'),
          confirmText: t('showData.screenGuide.confirmBtn'),
          cancelText: t('showData.screenGuide.cancelBtn'),
        })
        .then((keep) => {
          localStorage.setItem('isShowNavigation', keep ? 'show' : 'notShow');
        });
    },
  });

  activeTour = tour;
  tour.drive();
}

onMounted(() => {
  updateClock();
  clockTimer = setInterval(updateClock, 1000);
});

onBeforeUnmount(() => {
  unmounted = true;
  stopAutoPlay();
  if (activeTour) {
    activeTour.destroy();
    activeTour = null;
  }
  if (clockTimer !== null) {
    clearInterval(clockTimer);
    clockTimer = null;
  }
});
</script>

<style scoped>
.big-screen-shell {
  min-height: 100vh;
  background: #000337;
}

.big-screen-title {
  font-size: 1.5rem;
  font-weight: 700;
  color: #07f0f8;
}

.blink-colon {
  animation: opacity-colon 1s ease-in-out infinite;
}

@keyframes opacity-colon {
  25%,
  75% {
    opacity: 1;
  }
  50% {
    opacity: 0.15;
  }
}

.big-screen-main {
  position: relative;
  background: #000337;
  padding-top: 64px;
}

.layer-controller {
  position: fixed;
  top: 78px;
  left: 14px;
  z-index: 600;
}

.viewport-frame {
  border: 1px solid #4cbaff;
  margin: 8px;
  overflow: hidden;
}

.lh-1 {
  line-height: 1.1;
}
</style>
