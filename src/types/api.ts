export const Role = {
  Disabled: -1,
  Normal: 0,
  Admin: 1,
  SuperAdmin: 2,
} as const;

export type RoleValue = (typeof Role)[keyof typeof Role];

export type StatusValue = 'Normal' | 'Abnormal' | 'Disconnected' | 'NoStatus' | '';

export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
}

export interface UserInfo {
  username: string;
  email: string;
  role: number;
  live_camera: boolean;
}

export interface CreateUserPayload {
  username: string;
  email: string;
  password: string;
  role: number;
  live_camera: boolean;
}

export interface UpdateUserPayload {
  email: string;
  password?: string;
  role: number;
  live_camera: boolean;
}

export interface UpdateCurrentUserPayload {
  email: string;
  password?: string;
}

export interface LoginResponse {
  access_token: string;
  token_type?: string;
  expires_in?: number;
}

export interface StationLocation {
  name: string;
  position: string;
}

export interface StationPartner {
  name: string;
  contact: string;
}

export interface Station {
  id: string;
  identifier: string;
  name: string;
  ip_addr?: string;
  location: StationLocation | null;
  partner: StationPartner | null;
  cameras: string[] | null;
  status: StatusValue;
  status_changed_at: number;
  upstream: boolean;
}

export interface PublicStation {
  id: string;
  name: string;
  location: StationLocation | null;
}

export interface StationPayload {
  identifier: string;
  name: string;
  location: StationLocation;
  partner: StationPartner;
}

export interface Item {
  id: number;
  station_id: string;
  name: string;
  type: string;
  device_name: string;
  status: StatusValue;
  status_changed_at: number;
  available: boolean;
}

export interface Device {
  station_id: string;
  name: string;
  specs: unknown;
  last_maintenance: number;
}

export interface DeviceRecord {
  id: string;
  station_id: string;
  device_name: string;
  record: string;
  created_at: number;
  updated_at: number;
  version?: number;
}

export interface CreateDeviceRecordPayload {
  station_id: string;
  device_name: string;
  record: string;
}

export interface UpdateDeviceRecordPayload {
  record: string;
}

export interface Upstream {
  id: number;
  username: string;
  url: string;
}

export interface CreateUpstreamPayload {
  username: string;
  password: string;
  url: string;
}

export interface UpdateUpstreamPayload {
  username: string;
  password?: string;
  url: string;
}

export interface DataPoint {
  val: number;
  msec: number;
}

export interface StatusEvent {
  seq: number;
  station_id: string;
  identifier?: string;
  item_name: string;
  status: StatusValue;
  detail: string;
  changed_at: number;
}

export interface StatusEventPage {
  items: StatusEvent[];
  next_cursor?: string;
  has_more: boolean;
}

export interface StatusEventQuery {
  station_id?: string;
  item_name?: string;
  scope?: 'all' | 'station' | 'item';
  start?: number;
  end?: number;
  before?: string;
  limit?: number;
}

export interface StatusInterval {
  status: StatusValue;
  detail: string;
  started_at: number;
  ended_at?: number;
}

export type GlobalWsMessage =
  | { type: 'StatusEvent'; body: StatusEvent }
  | { type: 'Resync' };

export interface DataWsMessage {
  station_id: string;
  item_name: string;
  val: number;
  msec: number;
}

export interface CameraLatestImage {
  millisecond: number;
  img: string;
}

export type PermissionMap = Record<string, string[]>;

export interface SeaLevelPoint {
  name: string;
  value: [number, number, number];
}

export interface SateAltimetryPoint {
  lat: number;
  lon: number;
  seaLevel: number;
}

export interface GlossStation {
  '@_id': number;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  latestPsmsl: string;
  latestPsmslRlr: string;
  latestBodc: string;
  latestSonel: string;
  latestJasl: string;
  latestUhslcFast: string;
  latestVliz: string;
  'IOC code'?: string | null;
  'PSMSL number'?: number | null;
  dateUpdated?: 'faster' | 'slower';
}

export interface SonelStation {
  sta_id: number;
  sta_name: string | null;
  sta_acro: string | null;
  sta_type: string | null;
  sta_etat: number | null;
  sta_pays: string | null;
  sta_lon: number | null;
  sta_lat: number | null;
}

export interface PsmslStation {
  id: number;
  'Station Name': string | null;
  Lat: number | null;
  Lon: number | null;
  Coastline: number | null;
  Station: number | null;
  'GLOSS ID': number | null;
  Country: string | null;
  Date: string | null;
}

export type IocHistoryRow = [string, string];
