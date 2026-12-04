<template>
  <div class="globe-wrap">
    <div ref="globeRef" class="globe-canvas" />
    <div class="controls-overlay">
      <v-btn icon variant="text" size="large" @click="toggleSpin">
        <v-icon color="white" size="38">
          {{ autoRotate ? 'mdi-pause-circle-outline' : 'mdi-play-circle-outline' }}
        </v-icon>
      </v-btn>
      <v-btn icon variant="text" size="large" @click="toggleLabels">
        <v-icon color="white" size="38">
          {{ showLabel ? 'mdi-eye-outline' : 'mdi-eye-off-outline' }}
        </v-icon>
      </v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { init, use, type ECharts, type EChartsCoreOption } from 'echarts/core';
import { VisualMapComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { Bar3DChart } from 'echarts-gl/charts';
import { GlobeComponent } from 'echarts-gl/components';
import { getSeaHeightDataApi } from '@/api/endpoints';

use([VisualMapComponent, CanvasRenderer, Bar3DChart, GlobeComponent]);

const props = defineProps<{
  active: boolean;
}>();

const globeRef = ref<HTMLDivElement | null>(null);
const autoRotate = ref(true);
const showLabel = ref(false);

let chart: ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let initialized = false;

async function fetchGlobeBars() {
  try {
    const raw = await getSeaHeightDataApi();
    return raw.map((item) => ({
      name: item.name,
      value: [item.value[0], item.value[1], Math.abs(item.value[2])],
      itemStyle: {
        color: item.value[2] < 0 ? 'red' : 'green',
        opacity: 1,
      },
    }));
  } catch {
    return [];
  }
}

async function initGlobe(): Promise<void> {
  if (initialized || !globeRef.value) return;
  initialized = true;
  chart = init(globeRef.value);
  const data = await fetchGlobeBars();

  chart.setOption({
    visualMap: {
      show: false,
      min: 0,
      max: 60,
      inRange: { symbolSize: [1.0, 10.0] },
    },
    globe: {
      baseTexture: './world.topo.bathy.200401.jpg',
      heightTexture: './world.topo.bathy.200401.jpg',
      shading: 'color',
      environment: './starfield.jpg',
      light: { main: { intensity: 2 } },
      viewControl: { autoRotate: autoRotate.value },
    },
    series: [
      {
        type: 'bar3D',
        coordinateSystem: 'globe',
        data,
        barSize: 0.6,
        minHeight: 0.2,
        label: {
          fontSize: 12,
          show: showLabel.value,
          position: 'right',
          formatter: '{b}',
          color: 'orange',
        },
        silent: true,
      },
    ],
  } as EChartsCoreOption);

  resizeObserver = new ResizeObserver(() => {
    chart?.resize();
  });
  resizeObserver.observe(globeRef.value);
}

async function refreshData(): Promise<void> {
  if (!chart || !props.active) return;
  const data = await fetchGlobeBars();
  chart.setOption({
    series: [{ data }],
  });
}

function toggleSpin(): void {
  autoRotate.value = !autoRotate.value;
  chart?.setOption({
    globe: { viewControl: { autoRotate: autoRotate.value } },
  });
}

function toggleLabels(): void {
  showLabel.value = !showLabel.value;
  chart?.setOption({
    series: [{ label: { show: showLabel.value } }],
  });
}

function startPolling(): void {
  stopPolling();
  pollTimer = setInterval(refreshData, 60_000);
}

function stopPolling(): void {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

watch(
  () => props.active,
  async (isActive) => {
    if (isActive) {
      await initGlobe();
      setTimeout(() => chart?.resize(), 50);
      startPolling();
    } else {
      stopPolling();
    }
  },
);

onMounted(async () => {
  if (props.active) {
    await initGlobe();
    startPolling();
  }
});

onBeforeUnmount(() => {
  stopPolling();
  resizeObserver?.disconnect();
  resizeObserver = null;
  chart?.dispose();
  chart = null;
});
</script>

<style scoped>
.globe-wrap {
  position: relative;
  height: calc(100vh - 80px);
  width: 100%;
  background: #000337;
}

.globe-canvas {
  height: 100%;
  width: 100%;
}

.controls-overlay {
  position: absolute;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
  z-index: 10;
}
</style>
