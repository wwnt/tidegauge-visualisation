import sealogo from '@/assets/sealogo.png';

export type LocaleCode = 'zhHans' | 'en' | 'pt';

export function resolveDirPath(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  if (pathname.endsWith('/')) return pathname;
  const lastSlash = pathname.lastIndexOf('/');
  const lastSegment = pathname.slice(lastSlash + 1);
  // Treat trailing segment with a dot (e.g. index.html) as a file; otherwise as a mount directory.
  if (lastSegment.includes('.')) {
    return pathname.slice(0, lastSlash + 1);
  }
  return `${pathname}/`;
}

export function resolveSubpathUrl(
  subpath: string,
  loc: Pick<Location, 'protocol' | 'hostname' | 'port' | 'pathname'> = window.location,
  override?: string,
): string {
  if (override) {
    return override.endsWith('/') ? override : `${override}/`;
  }
  const dir = resolveDirPath(loc.pathname);
  const hostPort = `${loc.hostname}${loc.port ? `:${loc.port}` : ''}`;
  const cleanSubpath = subpath.replace(/^\/+|\/+$/g, '');
  return `${loc.protocol}//${hostPort}${dir}${cleanSubpath}/`;
}

export function resolveApiBaseUrl(
  loc: Pick<Location, 'protocol' | 'hostname' | 'port' | 'pathname'> = window.location,
  override?: string,
): string {
  return resolveSubpathUrl('api', loc, override);
}

export function resolveWsBaseUrl(apiBaseUrl: string): string {
  if (apiBaseUrl.startsWith('https://')) {
    return `wss://${apiBaseUrl.slice('https://'.length)}ws/`;
  }
  if (apiBaseUrl.startsWith('http://')) {
    return `ws://${apiBaseUrl.slice('http://'.length)}ws/`;
  }
  const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const hostPort = `${window.location.hostname}${window.location.port ? `:${window.location.port}` : ''}`;
  const normalized = apiBaseUrl.startsWith('/') ? apiBaseUrl : `/${apiBaseUrl}`;
  return `${wsProto}//${hostPort}${normalized}ws/`;
}

const apiBaseUrl = resolveApiBaseUrl(window.location, import.meta.env.VITE_API_BASE);
const wsBaseUrl = resolveWsBaseUrl(apiBaseUrl);

export function publicAsset(filename: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base}${filename.replace(/^\/+/, '')}`;
}

export const commonConfig = {
  apiBaseUrl,
  wsBaseUrl,
  dataWsUrl: (token: string) => `${wsBaseUrl}data?token=${encodeURIComponent(token)}`,
  statusWsUrl: (token: string) => `${wsBaseUrl}global?token=${encodeURIComponent(token)}`,

  langs: {
    zhHans: '中文',
    en: 'English',
    pt: 'Português',
  } as Record<LocaleCode, string>,

  largeScreen: {
    logoUrl: sealogo,
  },

  seaHeightPhoto: resolveSubpathUrl(
    'sea_height_photo',
    window.location,
    import.meta.env.VITE_SEA_HEIGHT_PHOTO_URL,
  ),
  reportUrl: resolveSubpathUrl(
    'report',
    window.location,
    import.meta.env.VITE_REPORT_URL,
  ),
  seaHeightPhotoStartYear: 1993,
  seaHeightPhotoEndYear: 2022,
  seaHeightPhotoLessMonths: 8,
  mapSeaHeightStartYear: 1993,
  mapSeaHeightEndYear: 2020,
};

export default commonConfig;
