export const mapConfig = {
  mapBoxAccessToken: (import.meta.env.VITE_MAPBOX_TOKEN || '').trim(),
  zoom: 2,
  center: [10.87617, 103.676308] as [number, number],
  style: 'mapbox/light-v10',
  maxZoom: 18,
  tileSize: 512,
  bigScreenStyle: 'mapbox/dark-v10',
  bigScreenCenter: [39.273, -31.075] as [number, number],
  bigScreenZoom: 4,
};

export function mapboxTileUrl(styleId: string = mapConfig.style): string {
  return `https://api.mapbox.com/styles/v1/${styleId}/tiles/{z}/{x}/{y}?access_token=${encodeURIComponent(mapConfig.mapBoxAccessToken)}`;
}

export interface TileLayerSpec {
  url: string;
  options: {
    maxZoom: number;
    tileSize: number;
    zoomOffset: number;
  };
}

export function resolveTileLayerSpec(
  styleId: string = mapConfig.style,
  token: string = mapConfig.mapBoxAccessToken,
): TileLayerSpec {
  if (token.trim()) {
    return {
      url: `https://api.mapbox.com/styles/v1/${styleId}/tiles/{z}/{x}/{y}?access_token=${encodeURIComponent(token.trim())}`,
      options: {
        maxZoom: mapConfig.maxZoom,
        tileSize: mapConfig.tileSize,
        zoomOffset: -1,
      },
    };
  }
  return {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: {
      maxZoom: mapConfig.maxZoom,
      tileSize: 256,
      zoomOffset: 0,
    },
  };
}

export default mapConfig;
