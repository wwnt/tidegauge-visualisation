import { describe, expect, it } from 'vitest';
import {
  computeUptimeStats,
  formatCoords,
  formatDateTime,
  formatDuration,
  normalizeLongitude,
  normalizeStatusIntervals,
  parseLatLng,
} from '@/utils/format';
import { buildCsvContent, getUnitForItem, sanitizeFilename } from '@/utils/units';

describe('format utilities', () => {
  it('formats timestamps with zero padding', () => {
    const dt = new Date(2026, 0, 5, 4, 7, 9);
    expect(formatDateTime(dt)).toBe('2026-01-05 04:07:09');
    expect(formatDateTime(0)).toBe('');
    expect(formatDateTime(null)).toBe('');
  });

  it('formats durations across units', () => {
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(45_000)).toBe('45s');
    expect(formatDuration(90_000)).toBe('1m 30s');
    expect(formatDuration(3_720_000)).toBe('1h 2m');
    expect(formatDuration(90_000_000)).toBe('1d 1h');
  });

  it('parses valid lat/lng pairs and rejects invalid strings', () => {
    expect(parseLatLng('36.97,-25.10')).toEqual([36.97, -25.1]);
    expect(parseLatLng(' 10.5 , 20.25 ')).toEqual([10.5, 20.25]);
    expect(parseLatLng('')).toBeNull();
    expect(parseLatLng('abc,def')).toBeNull();
    expect(parseLatLng('10.5')).toBeNull();
  });

  it('formats latitude and longitude with hemisphere labels and wraps 0..360 longitudes', () => {
    expect(formatCoords(36.972, -25.154)).toBe('36.97° N, 25.15° W');
    expect(formatCoords(-23.861, -147.661)).toBe('23.86° S, 147.66° W');
    expect(formatCoords(-23.867778, 212.313194)).toBe('23.87° S, 147.69° W');
    expect(formatCoords(6.418, 3.41)).toBe('6.42° N, 3.41° E');
    expect(formatCoords(0, 0)).toBe('0.00° N, 0.00° E');
    expect(normalizeLongitude(180)).toBe(180);
    expect(normalizeLongitude(-180)).toBe(-180);
  });

  it('computes uptime stats with window clamping and open intervals', () => {
    const stats = computeUptimeStats(
      [
        { status: 'Normal', detail: '', started_at: 0, ended_at: 7500 },
        { status: 'Disconnected', detail: 'timeout', started_at: 7500, ended_at: 9000 },
        { status: 'Abnormal', detail: 'non-finite', started_at: 9000 },
      ],
      1000,
      11000,
    );
    // Clamped window is [1000, 11000] = 10000ms: Normal 6500ms, Disconnected 1500ms, Abnormal 2000ms.
    expect(stats.totalMs).toBe(10000);
    expect(stats.normalMs).toBe(6500);
    expect(stats.disconnectedMs).toBe(1500);
    expect(stats.abnormalMs).toBe(2000);
    expect(stats.normalPercent).toBe(65);
  });

  it('normalizes overlapping and unsorted status intervals without double-counting', () => {
    const start = 0;
    const end = 72 * 3600_000; // 3d
    const offline1Start = 30 * 3600_000;
    const offline1End = 31 * 3600_000; // 1h
    const offline2Start = 32 * 3600_000;
    const offline2End = 41 * 3600_000; // 9h

    const raw = [
      { status: 'Normal' as const, detail: '', started_at: start, ended_at: end },
      { status: 'Disconnected' as const, detail: '', started_at: offline2Start, ended_at: offline2End },
      { status: 'Disconnected' as const, detail: '', started_at: offline1Start, ended_at: offline1End },
    ];

    const normalized = normalizeStatusIntervals(raw, start, end);
    expect(normalized).toEqual([
      { status: 'Normal', detail: '', start: 0, end: offline1Start },
      { status: 'Disconnected', detail: '', start: offline1Start, end: offline1End },
      { status: 'Normal', detail: '', start: offline1End, end: offline2Start },
      { status: 'Disconnected', detail: '', start: offline2Start, end: offline2End },
      { status: 'Normal', detail: '', start: offline2End, end },
    ]);

    const stats = computeUptimeStats(raw, start, end);
    expect(stats.totalMs).toBe(end);
    expect(stats.disconnectedMs).toBe(10 * 3600_000);
    expect(stats.normalMs).toBe(62 * 3600_000);
    expect(stats.normalPercent).toBe(86.11);
  });

  it('applies severity priority on overlap and preserves gaps', () => {
    const normalized = normalizeStatusIntervals(
      [
        { status: 'Normal', detail: '', started_at: 2000, ended_at: 8000 },
        { status: 'Abnormal', detail: 'timeout', started_at: 3000, ended_at: 6000 },
        { status: 'Disconnected', detail: '', started_at: 4000, ended_at: 5000 },
        { status: 'Normal', detail: '', started_at: 9000, ended_at: 10000 },
      ],
      0,
      10000,
    );
    expect(normalized).toEqual([
      { status: 'Normal', detail: '', start: 2000, end: 3000 },
      { status: 'Abnormal', detail: 'timeout', start: 3000, end: 4000 },
      { status: 'Disconnected', detail: '', start: 4000, end: 5000 },
      { status: 'Abnormal', detail: 'timeout', start: 5000, end: 6000 },
      { status: 'Normal', detail: '', start: 6000, end: 8000 },
      { status: 'Normal', detail: '', start: 9000, end: 10000 },
    ]);
  });
});

describe('units and CSV utilities', () => {
  it('resolves units from item.type first and falls back to name', () => {
    expect(getUnitForItem({ name: 'rpi_cpu_temp', type: 'cpu_temp' })).toBe('℃');
    expect(getUnitForItem({ name: 'loc1_water_level', type: 'water_level' })).toBe('m');
    expect(getUnitForItem({ name: 'loc1_pressure', type: 'air_pressure' })).toBe('hPa');
    expect(getUnitForItem('WindSpeed')).toBe('m/s');
    expect(getUnitForItem('AirHumidity')).toBe('%');
    expect(getUnitForItem('unknown_metric')).toBe('');
  });

  it('sanitizes filenames and escapes CSV cells', () => {
    expect(sanitizeFilename('Station A/Water:Level')).toBe('Station A_Water_Level');
    expect(
      buildCsvContent([
        ['time', 'val'],
        ['2026-11-27 12:00:00', 1.25],
        ['note, "quoted"', 2],
      ]),
    ).toBe('time,val\n2026-11-27 12:00:00,1.25\n"note, ""quoted""",2');
  });
});
