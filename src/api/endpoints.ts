import http from './http';
import type {
  CameraLatestImage,
  DataPoint,
  Device,
  DeviceRecord,
  EditDeviceRecordPayload,
  EditStationPayload,
  EditUpstreamPayload,
  GlossStation,
  IocHistoryRow,
  Item,
  LoginResponse,
  PermissionMap,
  PsmslStation,
  SateAltimetryPoint,
  SeaLevelPoint,
  SonelStation,
  Station,
  StatusEventPage,
  StatusEventQuery,
  StatusInterval,
  Upstream,
  UserInfo,
} from '@/types/api';

function formBody(fields: Record<string, string | number>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(fields)) {
    params.append(k, String(v));
  }
  return params;
}

// --- Auth ---

export async function loginApi(username: string, password: string): Promise<LoginResponse> {
  const { data } = await http.post<LoginResponse>('login', formBody({ username, password }), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return data;
}

export async function logoutApi(refreshToken: string): Promise<void> {
  await http.post('logout', formBody({ refresh_token: refreshToken }), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
}

export async function applyAccountApi(payload: {
  username: string;
  email: string;
  password: string;
}): Promise<string> {
  const { data } = await http.post<string>('applyAccount', payload);
  return data;
}

export async function getUserInfoApi(): Promise<UserInfo> {
  const { data } = await http.get<UserInfo>('userInfo');
  return data;
}

// --- Stations, Devices, Items ---

export async function listStationsApi(): Promise<Station[]> {
  const { data } = await http.get<Station[] | null>('listStation');
  return Array.isArray(data) ? data : [];
}

export async function editStationApi(payload: EditStationPayload): Promise<string> {
  const { data } = await http.post<string>('editStation', payload);
  return data;
}

export async function delStationApi(id: string): Promise<string> {
  const { data } = await http.post<string>('delStation', formBody({ id }), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return data;
}

export async function listItemsApi(stationId?: string): Promise<Item[]> {
  const { data } = await http.get<Item[] | null>('listItem', {
    params: stationId ? { station_id: stationId } : undefined,
  });
  return Array.isArray(data) ? data : [];
}

export async function listDevicesApi(stationId?: string): Promise<Device[]> {
  const { data } = await http.get<Device[] | null>('listDevice', {
    params: stationId ? { station_id: stationId } : undefined,
  });
  return Array.isArray(data) ? data : [];
}

export async function listDeviceRecordsApi(): Promise<DeviceRecord[]> {
  const { data } = await http.get<DeviceRecord[] | null>('listDeviceRecord');
  return Array.isArray(data) ? data : [];
}

export async function editDeviceRecordApi(payload: EditDeviceRecordPayload): Promise<string> {
  const { data } = await http.post<string>('editDeviceRecord', payload);
  return data;
}

// --- Data History & Status ---

export async function getDataHistoryApi(params: {
  item_id?: number;
  station_id?: string;
  item_name?: string;
  start?: number;
  end?: number;
}): Promise<DataPoint[]> {
  const query: Record<string, string | number> = {};
  if (params.item_id !== undefined && params.item_id > 0) {
    query.item_id = params.item_id;
  } else {
    if (params.station_id) query.station_id = params.station_id;
    if (params.item_name) query.item_name = params.item_name;
  }
  if (params.start !== undefined) query.start = params.start;
  if (params.end !== undefined) query.end = params.end;

  const { data } = await http.get<DataPoint[] | null>('dataHistory', {
    params: query,
    timeout: 30000,
  });
  return Array.isArray(data) ? data : [];
}

export async function listStatusEventsApi(query: StatusEventQuery = {}): Promise<StatusEventPage> {
  const params: Record<string, string | number> = {};
  if (query.station_id) params.station_id = query.station_id;
  if (query.item_name) params.item_name = query.item_name;
  if (query.scope && query.scope !== 'all') params.scope = query.scope;
  if (query.start) params.start = query.start;
  if (query.end) params.end = query.end;
  if (query.before) params.before = query.before;
  if (query.limit) params.limit = query.limit;

  const { data } = await http.get<StatusEventPage>('statusEvents', { params });
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    next_cursor: data?.next_cursor,
    has_more: Boolean(data?.has_more),
  };
}

export async function listStatusIntervalsApi(params: {
  station_id: string;
  item_name?: string;
  start?: number;
  end?: number;
}): Promise<StatusInterval[]> {
  const query: Record<string, string | number> = {
    station_id: params.station_id,
  };
  if (params.item_name) query.item_name = params.item_name;
  if (params.start !== undefined && params.start > 0) query.start = params.start;
  if (params.end !== undefined && params.end > 0) query.end = params.end;

  const { data } = await http.get<StatusInterval[] | null>('statusIntervals', { params: query });
  return Array.isArray(data) ? data : [];
}

// --- Cameras ---

export async function getCameraLiveSnapshotApi(stationId: string, name: string): Promise<Blob> {
  const { data } = await http.get<Blob>('cameraSnapshot', {
    params: { station_id: stationId, name },
    responseType: 'blob',
    timeout: 35000,
  });
  return data;
}

export async function getCameraLatestSnapshotApi(
  stationId: string,
  name: string,
): Promise<CameraLatestImage[]> {
  const { data } = await http.get<CameraLatestImage[] | null>('cameraLatestSnapshot', {
    params: { station_id: stationId, name },
    timeout: 30000,
  });
  return Array.isArray(data) ? data : [];
}

// --- Users & Permissions ---

export async function listUsersApi(application = false): Promise<UserInfo[]> {
  const { data } = await http.get<UserInfo[] | null>('listUser', {
    params: application ? { application: true } : undefined,
  });
  return Array.isArray(data) ? data : [];
}

export async function editUserApi(payload: {
  username?: string;
  email: string;
  password?: string;
  role?: number;
  live_camera?: boolean;
}): Promise<string> {
  const { data } = await http.post<string>('editUser', payload);
  return data;
}

export async function delUsersApi(usernames: string[]): Promise<string> {
  const { data } = await http.post<string>('delUser', usernames);
  return data;
}

export async function passApplicationsApi(usernames: string[]): Promise<string> {
  const { data } = await http.post<string>('passApplication', usernames);
  return data;
}

export async function listPermissionsApi(username?: string): Promise<PermissionMap> {
  const { data } = await http.get<PermissionMap | null>('listPermission', {
    params: username ? { username } : undefined,
  });
  return data && typeof data === 'object' ? data : {};
}

export async function editPermissionsApi(username: string, scopes: PermissionMap): Promise<string> {
  const { data } = await http.post<string>('editPermission', { username, scopes });
  return data;
}

export async function listCameraPermissionsApi(username?: string): Promise<PermissionMap> {
  const { data } = await http.get<PermissionMap | null>('listCameraStatusPermission', {
    params: username ? { username } : undefined,
  });
  return data && typeof data === 'object' ? data : {};
}

export async function editCameraPermissionsApi(
  username: string,
  scopes: PermissionMap,
): Promise<string> {
  const { data } = await http.post<string>('editCameraStatusPermission', { username, scopes });
  return data;
}

// --- Upstreams ---

export async function listUpstreamsApi(): Promise<Upstream[]> {
  const { data } = await http.get<Upstream[] | null>('listUpstream');
  return Array.isArray(data) ? data : [];
}

export async function editUpstreamApi(payload: EditUpstreamPayload): Promise<string> {
  const { data } = await http.post<string>('editUpstream', payload);
  return data;
}

export async function delUpstreamApi(id: number): Promise<string> {
  const { data } = await http.post<string>('delUpstream', formBody({ id }), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return data;
}

// --- Big Screen External Sea Data ---

export async function getSeaHeightDataApi(): Promise<SeaLevelPoint[]> {
  const { data } = await http.get<SeaLevelPoint[] | null>('seaHeightData');
  return Array.isArray(data) ? data : [];
}

export async function getSeaLevelListApi(year: number): Promise<SateAltimetryPoint[]> {
  const { data } = await http.get<SateAltimetryPoint[] | null>('getSeaLevelList', {
    params: { tableName: `${year}_01_01` },
    timeout: 30000,
  });
  return Array.isArray(data) ? data : [];
}

export async function getGlossDataApi(): Promise<GlossStation[]> {
  const { data } = await http.get<GlossStation[] | null>('getGlossDataList');
  return Array.isArray(data) ? data : [];
}

export async function getSonelDataApi(): Promise<SonelStation[]> {
  const { data } = await http.get<SonelStation[] | null>('getSonelDataList');
  return Array.isArray(data) ? data : [];
}

export async function getPsmslDataApi(): Promise<PsmslStation[]> {
  const { data } = await http.get<PsmslStation[] | null>('getPsmslDataList');
  return Array.isArray(data) ? data : [];
}

export async function getIocHistoryApi(code: string): Promise<IocHistoryRow[]> {
  const { data } = await http.get<IocHistoryRow[] | null>('IOCHistory', {
    params: { id: code },
    timeout: 5000,
  });
  return Array.isArray(data) ? data : [];
}
