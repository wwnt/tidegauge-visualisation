<template>
  <div class="status-timeline">
    <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-1">
      <div class="d-flex align-center ga-2">
        <span class="text-caption font-weight-medium">{{ title || t('intervals.title') }}</span>
        <v-chip
          v-if="stats.normalPercent !== null"
          size="x-small"
          :color="stats.normalPercent >= 99 ? 'success' : stats.normalPercent >= 90 ? 'warning' : 'error'"
          variant="tonal"
        >
          {{ rateLabel || t('intervals.uptimeRate') }} {{ stats.normalPercent.toFixed(2) }}%
        </v-chip>
      </div>
      <div class="d-flex align-center ga-3 text-caption text-medium-emphasis">
        <span v-if="stats.normalMs > 0">
          <v-icon size="10" color="success">mdi-circle</v-icon>
          {{ t('intervals.normalTime') }}: {{ formatDuration(stats.normalMs) }}
        </span>
        <span v-if="stats.abnormalMs > 0">
          <v-icon size="10" color="warning">mdi-circle</v-icon>
          {{ t('intervals.abnormalTime') }}: {{ formatDuration(stats.abnormalMs) }}
        </span>
        <span v-if="stats.disconnectedMs > 0">
          <v-icon size="10" color="error">mdi-circle</v-icon>
          {{ t('intervals.offlineTime') }}: {{ formatDuration(stats.disconnectedMs) }}
        </span>
      </div>
    </div>

    <v-progress-linear v-if="loading" indeterminate height="10" rounded color="primary" />

    <div v-else-if="segments.length === 0" class="text-caption text-medium-emphasis py-1">
      {{ t('intervals.noRecords') }}
    </div>

    <div v-else class="timeline-track">
      <v-tooltip v-for="(seg, idx) in segments" :key="idx" location="top">
        <template #activator="{ props: tipProps }">
          <div
            v-bind="tipProps"
            class="timeline-segment"
            :style="seg.style"
          />
        </template>
        <div class="text-caption">
          <div>
            <strong>{{ t(`status.${seg.status || 'NoStatus'}`) }}</strong>
            <span v-if="seg.detail"> — {{ seg.detail }}</span>
          </div>
          <div>{{ formatDateTime(seg.start) }} → {{ formatDateTime(seg.end) }}</div>
          <div>{{ formatDuration(seg.end - seg.start) }}</div>
        </div>
      </v-tooltip>
    </div>

    <div
      v-if="showAxisLabels && segments.length > 0"
      class="d-flex justify-space-between text-caption text-medium-emphasis mt-1"
    >
      <span>{{ formatDateTime(effectiveStart) }}</span>
      <span>{{ formatDateTime(effectiveEnd) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { StatusInterval } from '@/types/api';
import {
  computeUptimeStats,
  formatDateTime,
  formatDuration,
  normalizeStatusIntervals,
} from '@/utils/format';

const props = withDefaults(
  defineProps<{
    intervals: StatusInterval[];
    rangeStart?: number;
    rangeEnd?: number;
    loading?: boolean;
    title?: string;
    rateLabel?: string;
    showAxisLabels?: boolean;
  }>(),
  {
    loading: false,
    showAxisLabels: true,
  },
);

const { t } = useI18n();

const effectiveEnd = computed(() => props.rangeEnd ?? Date.now());
const effectiveStart = computed(() => {
  if (props.rangeStart !== undefined) return props.rangeStart;
  let minStart = Number.POSITIVE_INFINITY;
  for (const iv of props.intervals) {
    if (Number.isFinite(iv.started_at) && iv.started_at < minStart) {
      minStart = iv.started_at;
    }
  }
  if (Number.isFinite(minStart)) return minStart;
  return effectiveEnd.value - 86400_000;
});

const stats = computed(() =>
  computeUptimeStats(props.intervals, effectiveStart.value, effectiveEnd.value),
);

function segmentColor(status: string): string {
  switch (status) {
    case 'Normal':
      return '#4CAF50';
    case 'Abnormal':
      return '#FB8C00';
    case 'Disconnected':
      return '#EF5350';
    default:
      return '#BDBDBD';
  }
}

function segmentZIndex(status: string): number {
  switch (status) {
    case 'Disconnected':
      return 3;
    case 'Abnormal':
      return 2;
    default:
      return 1;
  }
}

const segments = computed(() => {
  const span = Math.max(1, effectiveEnd.value - effectiveStart.value);
  const normalized = normalizeStatusIntervals(
    props.intervals,
    effectiveStart.value,
    effectiveEnd.value,
  );

  return normalized.map((iv) => {
    const leftPercent = ((iv.start - effectiveStart.value) / span) * 100;
    const widthPercent = ((iv.end - iv.start) / span) * 100;
    const style: Record<string, string | number> = {
      width: `${widthPercent}%`,
      backgroundColor: segmentColor(iv.status),
      zIndex: segmentZIndex(iv.status),
    };
    if (leftPercent > 99.5 && widthPercent < 0.5) {
      style.right = '0';
    } else {
      style.left = `${leftPercent}%`;
    }

    return {
      status: iv.status,
      detail: iv.detail,
      start: iv.start,
      end: iv.end,
      style,
    };
  });
});
</script>

<style scoped>
.timeline-track {
  position: relative;
  width: 100%;
  height: 14px;
  border-radius: 4px;
  overflow: hidden;
  background: #eceff1;
}

.timeline-segment {
  position: absolute;
  top: 0;
  bottom: 0;
  min-width: 2px;
  cursor: pointer;
  transition: opacity 0.15s;
}

.timeline-segment:hover {
  opacity: 0.8;
}
</style>
