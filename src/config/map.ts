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

export default mapConfig;
