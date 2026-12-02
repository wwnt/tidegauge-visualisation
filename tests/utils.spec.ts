import { describe, expect, it } from 'vitest';
import {
  computeUptimeStats,
  formatDateTime,
  formatDuration,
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
