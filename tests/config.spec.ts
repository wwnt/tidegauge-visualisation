import { describe, expect, it } from 'vitest';
import {
  resolveApiBaseUrl,
  resolveDirPath,
  resolveSubpathUrl,
  resolveWsBaseUrl,
} from '@/config/common';
import { resolveTileLayerSpec } from '@/config/map';

describe('URL path resolution', () => {
  it('resolves root and subpath directories cleanly', () => {
    expect(resolveDirPath('/')).toBe('/');
    expect(resolveDirPath('/index.html')).toBe('/');
    expect(resolveDirPath('/frontend')).toBe('/frontend/');
    expect(resolveDirPath('/frontend/')).toBe('/frontend/');
    expect(resolveDirPath('/frontend/index.html')).toBe('/frontend/');
  });

  it('builds API and WebSocket URLs matching protocol and mount path', () => {
    const rootApi = resolveApiBaseUrl({
      protocol: 'https:',
      hostname: 'oceans.navi-tech.net',
      port: '',
      pathname: '/',
    });
    expect(rootApi).toBe('https://oceans.navi-tech.net/api/');
    expect(resolveWsBaseUrl(rootApi)).toBe('wss://oceans.navi-tech.net/api/ws/');

    const subApi = resolveApiBaseUrl({
      protocol: 'http:',
      hostname: '193.137.36.89',
      port: '8080',
      pathname: '/frontend/index.html',
    });
    expect(subApi).toBe('http://193.137.36.89:8080/frontend/api/');
    expect(resolveWsBaseUrl(subApi)).toBe('ws://193.137.36.89:8080/frontend/api/ws/');

    expect(
      resolveApiBaseUrl(
        { protocol: 'http:', hostname: 'localhost', port: '8080', pathname: '/' },
        '/custom-api',
      ),
    ).toBe('/custom-api/');
  });

  it('derives sea_height_photo and report URLs from mount path with override support', () => {
    const rootLoc = {
      protocol: 'https:',
      hostname: 'oceans.navi-tech.net',
      port: '',
      pathname: '/',
    };
    expect(resolveSubpathUrl('sea_height_photo', rootLoc)).toBe(
      'https://oceans.navi-tech.net/sea_height_photo/',
    );
    expect(resolveSubpathUrl('report', rootLoc)).toBe('https://oceans.navi-tech.net/report/');

    const lanSubLoc = {
      protocol: 'http:',
      hostname: '192.168.1.6',
      port: '',
      pathname: '/tide/',
    };
    expect(resolveSubpathUrl('sea_height_photo', lanSubLoc)).toBe(
      'http://192.168.1.6/tide/sea_height_photo/',
    );
    expect(resolveSubpathUrl('report', lanSubLoc)).toBe('http://192.168.1.6/tide/report/');

    expect(
      resolveSubpathUrl('sea_height_photo', lanSubLoc, 'https://cdn.example.com/photos'),
    ).toBe('https://cdn.example.com/photos/');
  });
});

describe('resolveTileLayerSpec', () => {
  it('uses Mapbox tiles when token is provided and falls back to OSM when empty', () => {
    const mapbox = resolveTileLayerSpec('mapbox/light-v10', 'pk.test-token');
    expect(mapbox.url).toContain('api.mapbox.com/styles/v1/mapbox/light-v10');
    expect(mapbox.url).toContain('access_token=pk.test-token');
    expect(mapbox.options.tileSize).toBe(512);
    expect(mapbox.options.zoomOffset).toBe(-1);

    const osm = resolveTileLayerSpec('mapbox/light-v10', '');
    expect(osm.url).toBe('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
    expect(osm.options.tileSize).toBe(256);
    expect(osm.options.zoomOffset).toBe(0);
  });
});
