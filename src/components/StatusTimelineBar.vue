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
          {{ t('intervals.uptimeRate') }} {{ stats.normalPercent.toFixed(2) }}%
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
            :style="{ width: `${seg.percent}%`, backgroundColor: seg.bgColor }"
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

    <div v-if="segments.length > 0" class="d-flex justify-space-between text-caption text-medium-emphasis mt-1">
      <span>{{ formatDateTime(effectiveStart) }}</span>
      <span>{{ formatDateTime(effectiveEnd) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { StatusInterval } from '@/types/api';
import { computeUptimeStats, formatDateTime, formatDuration } from '@/utils/format';

const props = defineProps<{
  intervals: StatusInterval[];
  rangeStart?: number;
  rangeEnd?: number;
  loading?: boolean;
  title?: string;
}>();

const { t } = useI18n();

const effectiveEnd = computed(() => props.rangeEnd ?? Date.now());
const effectiveStart = computed(() => {
  if (props.rangeStart !== undefined) return props.rangeStart;
  if (props.intervals.length > 0) return props.intervals[0].started_at;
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

const segments = computed(() => {
  const span = Math.max(1, effectiveEnd.value - effectiveStart.value);
  const result: Array<{
    status: string;
    detail: string;
    start: number;
    end: number;
    percent: number;
    bgColor: string;
  }> = [];

  for (const iv of props.intervals) {
    const start = Math.max(iv.started_at, effectiveStart.value);
    const rawEnd = iv.ended_at && iv.ended_at > 0 ? iv.ended_at : effectiveEnd.value;
    const end = Math.min(rawEnd, effectiveEnd.value);
    if (end <= start) continue;
    result.push({
      status: iv.status,
      detail: iv.detail,
      start,
      end,
      percent: Math.max(0.5, ((end - start) / span) * 100),
      bgColor: segmentColor(iv.status),
    });
  }
  return result;
});
</script>

<style scoped>
.timeline-track {
  display: flex;
  width: 100%;
  height: 14px;
  border-radius: 4px;
  overflow: hidden;
  background: #eceff1;
  gap: 1px;
}

.timeline-segment {
  height: 100%;
  cursor: pointer;
  transition: opacity 0.15s;
}

.timeline-segment:hover {
  opacity: 0.8;
}
</style>
