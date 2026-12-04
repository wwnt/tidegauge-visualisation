<template>
  <div ref="containerRef" class="ts-chart" :style="{ height: `${height}px` }" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { init, use, type ComposeOption, type ECharts } from 'echarts/core';
import {
  BarChart,
  LineChart,
  type BarSeriesOption,
  type LineSeriesOption,
} from 'echarts/charts';
import {
  DataZoomComponent,
  GridComponent,
  MarkAreaComponent,
  TitleComponent,
  TooltipComponent,
  type DataZoomComponentOption,
  type GridComponentOption,
  type MarkAreaComponentOption,
  type TitleComponentOption,
  type TooltipComponentOption,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { DataPoint, StatusInterval } from '@/types/api';
import { formatDateTime } from '@/utils/format';

use([
  LineChart,
  BarChart,
  TitleComponent,
  TooltipComponent,
  GridComponent,
  DataZoomComponent,
  MarkAreaComponent,
  CanvasRenderer,
]);

type TimeSeriesChartOption = ComposeOption<
  | LineSeriesOption
  | BarSeriesOption
  | TitleComponentOption
  | TooltipComponentOption
  | GridComponentOption
  | DataZoomComponentOption
  | MarkAreaComponentOption
>;

const props = withDefaults(
  defineProps<{
    title: string;
    unit?: string;
    points: DataPoint[];
    chartType?: 'line' | 'waterfall';
    intervals?: StatusInterval[];
    showIntervals?: boolean;
    height?: number;
    enableZoom?: boolean;
  }>(),
  {
    unit: '',
    chartType: 'line',
    intervals: () => [],
    showIntervals: false,
    height: 320,
    enableZoom: false,
  },
);

const containerRef = ref<HTMLDivElement | null>(null);
let chart: ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;

function buildOption(): TimeSeriesChartOption {
  const unitLabel = props.unit || '';
  const markAreas: Array<[Record<string, unknown>, Record<string, unknown>]> = [];

  if (props.showIntervals && props.intervals.length > 0 && props.points.length > 0) {
    const minTs = props.points[0].msec;
    const maxTs = props.points[props.points.length - 1].msec;
    for (const iv of props.intervals) {
      if (iv.status !== 'Abnormal' && iv.status !== 'Disconnected') continue;
      const start = Math.max(iv.started_at, minTs);
      const rawEnd = iv.ended_at && iv.ended_at > 0 ? iv.ended_at : maxTs;
      const end = Math.min(rawEnd, maxTs);
      if (end <= start) continue;
      markAreas.push([
        {
          xAxis: start,
          name: iv.detail ? `${iv.status}: ${iv.detail}` : iv.status,
          itemStyle: {
            color:
              iv.status === 'Disconnected'
                ? 'rgba(239, 83, 80, 0.16)'
                : 'rgba(251, 140, 0, 0.18)',
          },
        },
        { xAxis: end },
      ]);
    }
  }

  const dataZoom: DataZoomComponentOption[] = props.enableZoom
    ? [
        { type: 'inside', xAxisIndex: 0 },
        { type: 'slider', xAxisIndex: 0, height: 22, bottom: 8 },
      ]
    : [];

  if (props.chartType === 'waterfall') {
    const categories: string[] = [];
    const baseData: number[] = [];
    const positiveData: Array<number | '-'> = [];
    const negativeData: Array<number | '-'> = [];

    let running = 0;
    for (let i = 1; i < props.points.length; i++) {
      const delta = Number((props.points[i].val - props.points[i - 1].val).toFixed(6));
      categories.push(formatDateTime(props.points[i].msec));
      if (delta >= 0) {
        baseData.push(running);
        positiveData.push(delta);
        negativeData.push('-');
      } else {
        baseData.push(running + delta);
        positiveData.push('-');
        negativeData.push(Math.abs(delta));
      }
      running += delta;
    }

    return {
      title: { text: props.title, left: 'center', textStyle: { fontSize: 14 } },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [];
          const pos = list.find((p) => p.seriesName === '+' && p.value !== '-');
          const neg = list.find((p) => p.seriesName === '-' && p.value !== '-');
          const header = list[0]?.axisValue || '';
          if (pos) return `${header}<br/>+${pos.value} ${unitLabel}`;
          if (neg) return `${header}<br/>-${neg.value} ${unitLabel}`;
          return header;
        },
      },
      grid: { left: 56, right: 20, top: 44, bottom: props.enableZoom ? 54 : 36 },
      xAxis: { type: 'category', data: categories },
      yAxis: { type: 'value', name: unitLabel },
      dataZoom,
      series: [
        {
          name: 'base',
          type: 'bar',
          stack: 'waterfall',
          silent: true,
          itemStyle: { color: 'transparent' },
          emphasis: { itemStyle: { color: 'transparent' } },
          data: baseData,
        },
        {
          name: '+',
          type: 'bar',
          stack: 'waterfall',
          itemStyle: { color: '#1976D2' },
          data: positiveData,
        },
        {
          name: '-',
          type: 'bar',
          stack: 'waterfall',
          itemStyle: { color: '#FB8C00' },
          data: negativeData,
        },
      ],
    };
  }

  const seriesData = props.points.map((p) => [p.msec, p.val]);

  return {
    title: { text: props.title, left: 'center', textStyle: { fontSize: 14 } },
    tooltip: {
      trigger: 'axis',
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [];
        const first = list[0];
        if (!first || !Array.isArray(first.value)) return '';
        return `${formatDateTime(first.value[0])}<br/><strong>${first.value[1]}</strong> ${unitLabel}`;
      },
    },
    grid: { left: 56, right: 20, top: 44, bottom: props.enableZoom ? 54 : 36 },
    xAxis: { type: 'time' },
    yAxis: { type: 'value', name: unitLabel, scale: true },
    dataZoom,
    series: [
      {
        name: props.title,
        type: 'line',
        showSymbol: props.points.length <= 80,
        symbolSize: 5,
        sampling: 'lttb',
        lineStyle: { width: 2, color: '#1976D2' },
        itemStyle: { color: '#1976D2' },
        data: seriesData,
        markArea:
          markAreas.length > 0
            ? {
                silent: true,
                label: { show: false },
                data: markAreas as never,
              }
            : undefined,
      },
    ],
  };
}

function render(): void {
  if (!chart) return;
  chart.setOption(buildOption(), true);
}

onMounted(() => {
  if (!containerRef.value) return;
  chart = init(containerRef.value);
  render();
  resizeObserver = new ResizeObserver(() => {
    chart?.resize();
  });
  resizeObserver.observe(containerRef.value);
});

watch(
  () => [props.title, props.unit, props.points, props.chartType, props.intervals, props.showIntervals, props.enableZoom],
  () => {
    render();
  },
  { deep: false },
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  chart?.dispose();
  chart = null;
});
</script>

<style scoped>
.ts-chart {
  width: 100%;
}
</style>
