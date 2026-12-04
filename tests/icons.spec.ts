import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_MDI_ICONS } from '@/plugins/icons';

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (full.endsWith('.vue') || full.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results;
}

describe('MDI SVG icon registry', () => {
  it('registers every mdi-* icon referenced in src/', () => {
    const srcRoot = resolve(__dirname, '../src');
    const files = collectSourceFiles(srcRoot);
    const missing = new Set<string>();

    for (const file of files) {
      if (file.endsWith('icons.ts')) continue;
      const content = readFileSync(file, 'utf8');
      const matches = content.match(/\bmdi-[a-z0-9-]+\b/g) || [];
      for (const name of matches) {
        if (!APP_MDI_ICONS[name]) {
          missing.add(name);
        }
      }
    }

    expect(Array.from(missing)).toEqual([]);
  });

  it('stores non-empty SVG path strings for every registered icon', () => {
    const entries = Object.entries(APP_MDI_ICONS);
    expect(entries.length).toBeGreaterThan(0);
    for (const [name, svgPath] of entries) {
      expect(typeof svgPath, name).toBe('string');
      expect(svgPath.length, name).toBeGreaterThan(10);
    }
  });
});
