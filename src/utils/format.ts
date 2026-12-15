import type { StatusInterval, StatusValue } from '@/types/api';

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatDateTime(input: number | Date | string | null | undefined): string {
  if (input === null || input === undefined || input === '' || input === 0) return '';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export function formatLocalInputDateTime(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function parseLocalInputDateTime(value: string): number {
  if (!value) return Number.NaN;
  return new Date(value).getTime();
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0s';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0 && days === 0) parts.push(`${minutes}m`);
  if (seconds > 0 && days === 0 && hours === 0) parts.push(`${seconds}s`);
  return parts.join(' ') || '0s';
}

export function parseLatLng(position?: string | null): [number, number] | null {
  if (!position) return null;
  const parts = position.split(',');
  if (parts.length !== 2) return null;
  const lat = Number(parts[0].trim());
  const lng = Number(parts[1].trim());
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
}

export function normalizeLongitude(lng: number): number {
  if (!Number.isFinite(lng)) return lng;
  let norm = ((((lng + 180) % 360) + 360) % 360) - 180;
  if (norm === -180 && lng > 0) norm = 180;
  return norm;
}

export function formatCoords(lat: number, lng: number, digits = 2): string {
  const normLng = normalizeLongitude(lng);
  const latHemisphere = lat >= 0 ? 'N' : 'S';
  const lngHemisphere = normLng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(digits)}° ${latHemisphere}, ${Math.abs(normLng).toFixed(digits)}° ${lngHemisphere}`;
}

export function statusColor(status: StatusValue | string): string {
  switch (status) {
    case 'Normal':
      return 'success';
    case 'Abnormal':
      return 'warning';
    case 'Disconnected':
      return 'error';
    default:
      return 'grey';
  }
}

export interface NormalizedStatusInterval {
  status: StatusValue | string;
  detail: string;
  start: number;
  end: number;
}

export interface UptimeStats {
  totalMs: number;
  normalMs: number;
  abnormalMs: number;
  disconnectedMs: number;
  otherMs: number;
  normalPercent: number | null;
}

function statusPriority(status: string): number {
  switch (status) {
    case 'Disconnected':
      return 3;
    case 'Abnormal':
      return 2;
    case 'Normal':
      return 1;
    default:
      return 0;
  }
}

/**
 * Clamp status intervals to [rangeStart, rangeEnd], resolve any overlapping segments
 * deterministically by severity priority (Disconnected > Abnormal > Normal > other),
 * and merge touching segments with identical status and detail.
 */
export function normalizeStatusIntervals(
  intervals: StatusInterval[],
  rangeStart?: number,
  rangeEnd?: number,
): NormalizedStatusInterval[] {
  if (intervals.length === 0) return [];
  const fallbackEnd = rangeEnd ?? Date.now();

  const clamped: NormalizedStatusInterval[] = [];
  for (const iv of intervals) {
    const rawStart = iv.started_at;
    const rawEnd = iv.ended_at && iv.ended_at > 0 ? iv.ended_at : fallbackEnd;
    const start = rangeStart !== undefined ? Math.max(rawStart, rangeStart) : rawStart;
    const end = rangeEnd !== undefined ? Math.min(rawEnd, rangeEnd) : rawEnd;
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    clamped.push({
      status: iv.status,
      detail: iv.detail || '',
      start,
      end,
    });
  }
  if (clamped.length === 0) return [];

  clamped.sort((a, b) => a.start - b.start || a.end - b.end);

  const boundaries: number[] = [];
  for (const iv of clamped) {
    boundaries.push(iv.start, iv.end);
  }
  boundaries.sort((a, b) => a - b);

  const uniquePoints: number[] = [];
  for (const pt of boundaries) {
    if (uniquePoints.length === 0 || uniquePoints[uniquePoints.length - 1] !== pt) {
      uniquePoints.push(pt);
    }
  }

  const result: NormalizedStatusInterval[] = [];
  const active: NormalizedStatusInterval[] = [];
  let nextIdx = 0;

  for (let i = 0; i < uniquePoints.length - 1; i++) {
    const segStart = uniquePoints[i];
    const segEnd = uniquePoints[i + 1];
    if (segEnd <= segStart) continue;

    while (nextIdx < clamped.length && clamped[nextIdx].start <= segStart) {
      if (clamped[nextIdx].end > segStart) {
        active.push(clamped[nextIdx]);
      }
      nextIdx++;
    }
    for (let j = active.length - 1; j >= 0; j--) {
      if (active[j].end <= segStart) {
        active.splice(j, 1);
      }
    }
    if (active.length === 0) continue;

    let winner = active[0];
    let bestPrio = statusPriority(winner.status);
    for (let j = 1; j < active.length; j++) {
      const cand = active[j];
      const prio = statusPriority(cand.status);
      if (prio > bestPrio || (prio === bestPrio && cand.start > winner.start)) {
        winner = cand;
        bestPrio = prio;
      }
    }

    const prev = result[result.length - 1];
    if (
      prev &&
      prev.end === segStart &&
      prev.status === winner.status &&
      prev.detail === winner.detail
    ) {
      prev.end = segEnd;
    } else {
      result.push({
        status: winner.status,
        detail: winner.detail,
        start: segStart,
        end: segEnd,
      });
    }
  }

  return result;
}

export function computeUptimeStats(
  intervals: StatusInterval[],
  rangeStart?: number,
  rangeEnd?: number,
): UptimeStats {
  const normalized = normalizeStatusIntervals(intervals, rangeStart, rangeEnd);
  let normalMs = 0;
  let abnormalMs = 0;
  let disconnectedMs = 0;
  let otherMs = 0;

  for (const iv of normalized) {
    const dur = iv.end - iv.start;
    if (dur <= 0) continue;

    if (iv.status === 'Normal') {
      normalMs += dur;
    } else if (iv.status === 'Abnormal') {
      abnormalMs += dur;
    } else if (iv.status === 'Disconnected') {
      disconnectedMs += dur;
    } else {
      otherMs += dur;
    }
  }

  const totalMs = normalMs + abnormalMs + disconnectedMs + otherMs;
  const normalPercent = totalMs > 0 ? Math.round((normalMs / totalMs) * 10000) / 100 : null;
  return { totalMs, normalMs, abnormalMs, disconnectedMs, otherMs, normalPercent };
}
