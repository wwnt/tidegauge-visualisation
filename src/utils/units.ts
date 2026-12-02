const TYPE_UNIT_MAP: Record<string, string> = {
  cpu_temp: '℃',
  air_temperature: '℃',
  water_temperature: '℃',
  air_humidity: '%',
  wind_direction: '°',
  wind_speed: 'm/s',
  air_pressure: 'hPa',
  rain_gauge: 'mm',
  rain_volume: 'mm',
  rain_intensity: 'mm/h',
  precipitation_detection: '',
  water_level: 'm',
  water_distance: 'm',
  water_salinity: 'PSU',
  water_conductivity: 'mS/cm',
  water_total_dissolved_solids: 'mg/L',
  air_visibility: 'km',
};

export function getUnitForItem(item: { name?: string; type?: string } | string): string {
  const type = typeof item === 'string' ? '' : (item.type || '').toLowerCase();
  if (type && type in TYPE_UNIT_MAP) {
    return TYPE_UNIT_MAP[type];
  }

  const name = (typeof item === 'string' ? item : item.name || '').toLowerCase();
  if (!name) return '';
  if (name.includes('cpu_temp')) return '℃';
  if (name.includes('air') && name.includes('humidity')) return '%';
  if (name.includes('temperature') || name.includes('temp')) return '℃';
  if (name.includes('wind') && name.includes('direction')) return '°';
  if (name.includes('wind') && name.includes('speed')) return 'm/s';
  if (name.includes('air') && name.includes('pressure')) return 'hPa';
  if (name.includes('precipitation') || name.includes('rain')) return 'mm';
  if (name.includes('water') && name.includes('salinity')) return 'PSU';
  if ((name.includes('water') && name.includes('height')) || name.includes('level') || name.includes('distance')) {
    return 'm';
  }
  if (name.includes('visibility')) return 'km';
  return '';
}

export function sanitizeFilename(raw: string): string {
  return raw.replace(/[<>:"/\\|?*]+/g, '_').trim() || 'export';
}

function escapeCsvCell(cell: string | number | null | undefined): string {
  const str = cell === null || cell === undefined ? '' : String(cell);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(rows: (string | number | null | undefined)[][]): string {
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]): void {
  const content = `\uFEFF${buildCsvContent(rows)}`;
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFilename(filename)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
