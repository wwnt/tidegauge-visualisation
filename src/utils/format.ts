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

export interface UptimeStats {
  totalMs: number;
  normalMs: number;
  abnormalMs: number;
  disconnectedMs: number;
  otherMs: number;
  normalPercent: number | null;
}

export function computeUptimeStats(
  intervals: StatusInterval[],
  rangeStart?: number,
  rangeEnd?: number,
): UptimeStats {
  const now = rangeEnd ?? Date.now();
  let normalMs = 0;
  let abnormalMs = 0;
  let disconnectedMs = 0;
  let otherMs = 0;

  for (const iv of intervals) {
    const rawStart = iv.started_at;
    const rawEnd = iv.ended_at && iv.ended_at > 0 ? iv.ended_at : now;
    const clampedStart = rangeStart !== undefined ? Math.max(rawStart, rangeStart) : rawStart;
    const clampedEnd = rangeEnd !== undefined ? Math.min(rawEnd, rangeEnd) : rawEnd;
    const dur = Math.max(0, clampedEnd - clampedStart);
    if (dur === 0) continue;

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
