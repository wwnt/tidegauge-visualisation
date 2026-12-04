<template>
  <div class="map-sea-wrap">
    <div ref="chartRef" class="sea-canvas" />

    <div class="slider-overlay">
      <v-progress-linear
        v-if="loadingYear"
        indeterminate
        color="light-blue-accent-2"
        class="mb-2"
      />
      <v-card class="pa-3 d-flex align-center ga-3" elevation="4" width="520">
        <span class="font-weight-bold text-body-2">{{ startYear }}</span>
        <v-slider
          v-model="selectedYear"
          :min="startYear"
          :max="endYear"
          :step="1"
          color="success"
          thumb-label="always"
          hide-details
          class="flex-grow-1"
          @end="renderYear(selectedYear)"
        />
        <span class="font-weight-bold text-body-2">{{ endYear }}</span>
        <v-btn
          size="small"
          :color="isPlaying ? 'warning' : 'success'"
          @click="togglePlay"
        >
          {{ isPlaying ? t('showData.mapSeaHeight.pauseBtn') : t('showData.mapSeaHeight.playBtn') }}
        </v-btn>
      </v-card>
    </div>

    <div class="info-overlay">
      <v-tooltip location="left" max-width="280">
        <template #activator="{ props }">
          <v-btn
            v-bind="props"
            icon="mdi-information-outline"
            class="info-btn"
            variant="flat"
            size="small"
            elevation="2"
          />
        </template>
        {{ t('showData.mapSeaHeight.information') }}
      </v-tooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { init, registerMap, use, type ECharts, type EChartsCoreOption } from 'echarts/core';
import { GeoComponent, VisualMapComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
// Import full echarts-gl in this lazy chunk so Geo3D's groundPlane/SSAO shaders (ecgl.displayShadow)
// are registered; echarts-gl@2.1 omits displayShadow.glsl from Geo3DComponent's standalone entry.
import 'echarts-gl';
import { feature } from 'topojson-client';
import worldTopology from 'world-atlas/countries-110m.json';
import commonConfig from '@/config/common';
import { getSeaLevelListApi } from '@/api/endpoints';
import type { SateAltimetryPoint } from '@/types/api';

use([GeoComponent, VisualMapComponent, CanvasRenderer]);

const props = defineProps<{
  active: boolean;
}>();

const { t } = useI18n();
const startYear = commonConfig.mapSeaHeightStartYear;
const endYear = commonConfig.mapSeaHeightEndYear;

const chartRef = ref<HTMLDivElement | null>(null);
const selectedYear = ref(endYear);
const isPlaying = ref(false);
const loadingYear = ref(false);

let chart: ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;
let playTimer: ReturnType<typeof setInterval> | null = null;
let initialized = false;
let destroyed = false;

const yearCache = new Map<number, SateAltimetryPoint[]>();
let worldRegistered = false;

function ensureWorldMapRegistered(): void {
  if (worldRegistered) return;
  const geoJson = feature(worldTopology, worldTopology.objects.countries);
  registerMap('world', geoJson as never);
  worldRegistered = true;
}

async function fetchYearData(year: number): Promise<SateAltimetryPoint[]> {
  const cached = yearCache.get(year);
  if (cached) return cached;
  try {
    const data = await getSeaLevelListApi(year);
    yearCache.set(year, data);
    return data;
  } catch {
    return [];
  }
}

async function renderYear(year: number): Promise<void> {
  if (!chart) return;
  loadingYear.value = !yearCache.has(year);
  const raw = await fetchYearData(year);
  loadingYear.value = false;
  if (destroyed || !chart) return;

  const seriesData = raw.map((item) => ({
    name: item.seaLevel.toFixed(2),
    value: [item.lon, item.lat, item.seaLevel],
  }));
  chart.setOption({
    series: [{ data: seriesData }],
  });
}

async function prefetchRemainingYears(): Promise<void> {
  const years: number[] = [];
  for (let y = startYear; y <= endYear; y++) {
    if (!yearCache.has(y)) years.push(y);
  }
  const batchSize = 4;
  for (let i = 0; i < years.length; i += batchSize) {
    if (destroyed) return;
    const batch = years.slice(i, i + batchSize);
    await Promise.allSettled(batch.map((y) => fetchYearData(y)));
  }
}

async function initChart(): Promise<void> {
  if (initialized || !chartRef.value) return;
  initialized = true;
  ensureWorldMapRegistered();
  chart = init(chartRef.value);

  chart.setOption({
    geo3D: {
      map: 'world',
      shading: 'lambert',
      light: {
        main: { intensity: 5 },
        ambient: { intensity: 0 },
        ambientCubemap: {
          texture: './pisa.jpg',
          exposure: 1,
          diffuseIntensity: 0.5,
          specularIntensity: 9,
        },
      },
      viewControl: {
        distance: 100,
      },
      groundPlane: {
        show: true,
        color: '#FFDCB9',
      },
      postEffect: {
        enable: true,
        bloom: { enable: false, bloomIntensity: 0.5 },
        SSAO: { radius: 1, intensity: 1, enable: true },
      },
      temporalSuperSampling: { enable: true },
      itemStyle: {
        color: 'grey',
        borderWidth: 0.4,
        borderColor: '#000',
      },
      regionHeight: 0.1,
    },
    visualMap: {
      type: 'piecewise',
      pieces: [
        { lt: 0, label: '<0', color: 'red' },
        { gte: 0, lt: 1, label: '>=0', color: '#82b1ff' },
        { gte: 1, lt: 2, label: '>=1', color: '#2196f3' },
        { gte: 2, lt: 3, label: '>=2', color: '#1976d2' },
        { gte: 3, label: '>=3', color: '#0e0aea' },
      ],
    },
    series: [
      {
        type: 'bar3D',
        coordinateSystem: 'geo3D',
        data: [],
        barSize: 0.25,
        bevelSize: 0.4,
        bevelSmoothness: 4,
        shading: 'realistic',
        realisticMaterial: { roughness: 0.3, metalness: 1 },
        emphasis: {
          label: {
            show: true,
            formatter: '{b}',
            distance: 0,
            fontWeight: 'bold',
            fontSize: 22,
          },
        },
      },
    ],
  } as EChartsCoreOption);

  resizeObserver = new ResizeObserver(() => {
    chart?.resize();
  });
  resizeObserver.observe(chartRef.value);

  await renderYear(selectedYear.value);
  prefetchRemainingYears();
}

function stopPlay(): void {
  isPlaying.value = false;
  if (playTimer !== null) {
    clearInterval(playTimer);
    playTimer = null;
  }
}

function startPlay(): void {
  stopPlay();
  isPlaying.value = true;
  if (selectedYear.value >= endYear) {
    selectedYear.value = startYear;
  }
  renderYear(selectedYear.value);
  playTimer = setInterval(() => {
    selectedYear.value = selectedYear.value >= endYear ? startYear : selectedYear.value + 1;
    renderYear(selectedYear.value);
  }, 2000);
}

function togglePlay(): void {
  if (isPlaying.value) stopPlay();
  else startPlay();
}

watch(
  () => props.active,
  async (isActive) => {
    if (isActive) {
      await initChart();
      setTimeout(() => chart?.resize(), 50);
    } else {
      stopPlay();
    }
  },
);

onMounted(async () => {
  if (props.active) {
    await initChart();
  }
});

onBeforeUnmount(() => {
  destroyed = true;
  stopPlay();
  resizeObserver?.disconnect();
  resizeObserver = null;
  chart?.dispose();
  chart = null;
});
</script>

<style scoped>
.map-sea-wrap {
  position: relative;
  height: calc(100vh - 80px);
  width: 100%;
  background: #000337;
}

.sea-canvas {
  height: 100%;
  width: 100%;
}

.slider-overlay {
  position: absolute;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
  max-width: calc(100vw - 32px);
}

.info-overlay {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 10;
}

.info-btn {
  background-color: rgba(15, 23, 42, 0.72) !important;
  color: #ffffff !important;
}
</style>
