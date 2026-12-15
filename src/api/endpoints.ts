import axios from 'axios';
import http from './http';
import type {
  CameraLatestImage,
  CreateDeviceRecordPayload,
  CreateUpstreamPayload,
  CreateUserPayload,
  DataPoint,
  Device,
  DeviceRecord,
  GlossStation,
  IocHistoryRow,
  Item,
  LoginResponse,
  PermissionMap,
  PsmslStation,
  PublicStation,
  SateAltimetryPoint,
  SeaLevelPoint,
  SonelStation,
  Station,
  StationPayload,
  StatusEventPage,
  StatusEventQuery,
  StatusInterval,
  UpdateCurrentUserPayload,
  UpdateDeviceRecordPayload,
  UpdateUpstreamPayload,
  UpdateUserPayload,
  Upstream,
  UserInfo,
} from '@/types/api';

// --- Auth ---

export async function loginApi(username: string, password: string): Promise<LoginResponse> {
  const { data } = await http.post<LoginResponse>('auth/login', { username, password });
  return data;
}

export async function applyAccountApi(payload: {
  username: string;
  email: string;
  password: string;
}): Promise<UserInfo> {
  const { data } = await http.post<UserInfo>('auth/register', payload);
  return data;
}

export async function getUserInfoApi(): Promise<UserInfo> {
  const { data } = await http.get<UserInfo>('auth/me');
  return data;
}

export async function updateCurrentUserApi(payload: UpdateCurrentUserPayload): Promise<UserInfo> {
  const { data } = await http.put<UserInfo>('auth/me', payload);
  return data;
}

// --- Stations, Devices, Items ---

export async function listPublicStationsApi(signal?: AbortSignal): Promise<PublicStation[]> {
  const { data } = await http.get<PublicStation[]>('stations/public', { signal });
  return Array.isArray(data) ? data : [];
}

export async function listStationsApi(): Promise<Station[]> {
  const { data } = await http.get<Station[]>('stations');
  return Array.isArray(data) ? data : [];
}

export async function createStationApi(payload: StationPayload): Promise<Station> {
  const { data } = await http.post<Station>('stations', payload);
  return data;
}

export async function updateStationApi(id: string, payload: StationPayload): Promise<Station> {
  const { data } = await http.put<Station>(`stations/${encodeURIComponent(id)}`, payload);
  return data;
}

export async function delStationApi(id: string): Promise<void> {
  await http.delete(`stations/${encodeURIComponent(id)}`);
}

export function isRequestCanceled(err: unknown): boolean {
  return axios.isCancel(err);
}

export async function listItemsApi(stationId?: string, signal?: AbortSignal): Promise<Item[]> {
  const { data } = await http.get<Item[]>('items', {
    params: stationId ? { station_id: stationId } : undefined,
    signal,
  });
  return Array.isArray(data) ? data : [];
}

export async function listDevicesApi(stationId?: string): Promise<Device[]> {
  const { data } = await http.get<Device[]>('devices', {
    params: stationId ? { station_id: stationId } : undefined,
  });
  return Array.isArray(data) ? data : [];
}

export async function listDeviceRecordsApi(): Promise<DeviceRecord[]> {
  const { data } = await http.get<DeviceRecord[]>('device-records');
  return Array.isArray(data) ? data : [];
}

export async function createDeviceRecordApi(
  payload: CreateDeviceRecordPayload,
): Promise<DeviceRecord> {
  const { data } = await http.post<DeviceRecord>('device-records', payload);
  return data;
}

export async function updateDeviceRecordApi(
  id: string,
  payload: UpdateDeviceRecordPayload,
): Promise<DeviceRecord> {
  const { data } = await http.put<DeviceRecord>(
    `device-records/${encodeURIComponent(id)}`,
    payload,
  );
  return data;
}

// --- Telemetry (History & Status) ---

export async function getDataHistoryApi(
  params: {
    item_id?: number;
    station_id?: string;
    item_name?: string;
    start?: number;
    end?: number;
  },
  signal?: AbortSignal,
): Promise<DataPoint[]> {
  const query: Record<string, string | number> = {};
  if (params.item_id !== undefined && params.item_id > 0) {
    query.item_id = params.item_id;
  } else {
    if (params.station_id) query.station_id = params.station_id;
    if (params.item_name) query.item_name = params.item_name;
  }
  if (params.start !== undefined) query.start = params.start;
  if (params.end !== undefined) query.end = params.end;

  const { data } = await http.get<DataPoint[]>('data/history', {
    params: query,
    timeout: 30000,
    signal,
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

  const { data } = await http.get<StatusEventPage>('status/events', { params });
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    next_cursor: data?.next_cursor,
    has_more: Boolean(data?.has_more),
  };
}

export async function listStatusIntervalsApi(
  params: {
    station_id: string;
    item_name?: string;
    start?: number;
    end?: number;
  },
  signal?: AbortSignal,
): Promise<StatusInterval[]> {
  const query: Record<string, string | number> = {
    station_id: params.station_id,
  };
  if (params.item_name) query.item_name = params.item_name;
  if (params.start !== undefined && params.start > 0) query.start = params.start;
  if (params.end !== undefined && params.end > 0) query.end = params.end;

  const { data } = await http.get<StatusInterval[]>('status/intervals', {
    params: query,
    signal,
  });
  return Array.isArray(data) ? data : [];
}

// --- Cameras ---

export async function getCameraLiveSnapshotApi(stationId: string, name: string): Promise<Blob> {
  const { data } = await http.get<Blob>(
    `stations/${encodeURIComponent(stationId)}/cameras/${encodeURIComponent(name)}/live-snapshot`,
    {
      responseType: 'blob',
      timeout: 35000,
    },
  );
  return data;
}

export async function getCameraLatestSnapshotApi(
  stationId: string,
  name: string,
): Promise<CameraLatestImage[]> {
  const { data } = await http.get<CameraLatestImage[]>(
    `stations/${encodeURIComponent(stationId)}/cameras/${encodeURIComponent(name)}/snapshots`,
    {
      timeout: 30000,
    },
  );
  return Array.isArray(data) ? data : [];
}

// --- Users & Permissions ---

export async function listUsersApi(application = false): Promise<UserInfo[]> {
  const { data } = await http.get<UserInfo[]>('users', {
    params: application ? { application: true } : undefined,
  });
  return Array.isArray(data) ? data : [];
}

export async function createUserApi(payload: CreateUserPayload): Promise<UserInfo> {
  const { data } = await http.post<UserInfo>('users', payload);
  return data;
}

export async function updateUserApi(
  username: string,
  payload: UpdateUserPayload,
): Promise<UserInfo> {
  const { data } = await http.put<UserInfo>(`users/${encodeURIComponent(username)}`, payload);
  return data;
}

export async function delUserApi(username: string): Promise<void> {
  await http.delete(`users/${encodeURIComponent(username)}`);
}

export async function batchDelUsersApi(usernames: string[]): Promise<void> {
  await http.post('users/batch-delete', { usernames });
}

export async function passApplicationsApi(usernames: string[]): Promise<void> {
  await http.post('users/applications/approve', { usernames });
}

export async function listPermissionsApi(
  username?: string,
  signal?: AbortSignal,
): Promise<PermissionMap> {
  const { data } = await http.get<PermissionMap>('permissions', {
    params: username ? { username } : undefined,
    signal,
  });
  return data && typeof data === 'object' ? data : {};
}

export async function editPermissionsApi(
  username: string,
  scopes: PermissionMap,
): Promise<PermissionMap> {
  const { data } = await http.put<PermissionMap>(
    `permissions/${encodeURIComponent(username)}`,
    { scopes },
  );
  return data && typeof data === 'object' ? data : {};
}

export async function listCameraPermissionsApi(username?: string): Promise<PermissionMap> {
  const { data } = await http.get<PermissionMap>('camera-permissions', {
    params: username ? { username } : undefined,
  });
  return data && typeof data === 'object' ? data : {};
}

export async function editCameraPermissionsApi(
  username: string,
  scopes: PermissionMap,
): Promise<PermissionMap> {
  const { data } = await http.put<PermissionMap>(
    `camera-permissions/${encodeURIComponent(username)}`,
    { scopes },
  );
  return data && typeof data === 'object' ? data : {};
}

// --- Upstreams ---

export async function listUpstreamsApi(): Promise<Upstream[]> {
  const { data } = await http.get<Upstream[]>('upstreams');
  return Array.isArray(data) ? data : [];
}

export async function createUpstreamApi(payload: CreateUpstreamPayload): Promise<Upstream> {
  const { data } = await http.post<Upstream>('upstreams', payload);
  return data;
}

export async function updateUpstreamApi(
  id: number,
  payload: UpdateUpstreamPayload,
): Promise<Upstream> {
  const { data } = await http.put<Upstream>(`upstreams/${id}`, payload);
  return data;
}

export async function delUpstreamApi(id: number): Promise<void> {
  await http.delete(`upstreams/${id}`);
}

// --- Big Screen External Sea Data ---

export async function getSeaHeightDataApi(): Promise<SeaLevelPoint[]> {
  const { data } = await http.get<SeaLevelPoint[]>('sea/levels');
  return Array.isArray(data) ? data : [];
}

export async function getSeaLevelListApi(year: number): Promise<SateAltimetryPoint[]> {
  const { data } = await http.get<SateAltimetryPoint[]>(`sea/altimetry/${year}_01_01`, {
    timeout: 30000,
  });
  return Array.isArray(data) ? data : [];
}

export async function getGlossDataApi(): Promise<GlossStation[]> {
  const { data } = await http.get<GlossStation[]>('sea/gloss');
  return Array.isArray(data) ? data : [];
}

export async function getSonelDataApi(): Promise<SonelStation[]> {
  const { data } = await http.get<SonelStation[]>('sea/sonel');
  return Array.isArray(data) ? data : [];
}

export async function getPsmslDataApi(): Promise<PsmslStation[]> {
  const { data } = await http.get<PsmslStation[]>('sea/psmsl');
  return Array.isArray(data) ? data : [];
}

export async function getIocHistoryApi(code: string): Promise<IocHistoryRow[]> {
  const { data } = await http.get<IocHistoryRow[]>(
    `sea/ioc/${encodeURIComponent(code)}/history`,
    {
      timeout: 5000,
    },
  );
  return Array.isArray(data) ? data : [];
}
