import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { listItemsApi, listStationsApi, listUsersApi } from '@/api/endpoints';
import { ManagedWebSocket } from '@/api/ws';
import commonConfig from '@/config/common';
import type { GlobalWsMessage, Item, Station, StatusEvent, StatusValue } from '@/types/api';
import { useAuthStore } from './auth';

type StatusEventListener = (event: StatusEvent) => void;

/**
 * Monotonic guard matching the server's stations/items UPDATE predicate:
 * accepts an incoming status only when it is strictly newer or changes status
 * at the same timestamp, preventing historical backfills or out-of-order frames
 * from clobbering newer live state.
 */
export function isNewerStatus(
  current: { status: StatusValue; status_changed_at?: number },
  incoming: { status: StatusValue; changed_at: number },
): boolean {
  const currentTs = current.status_changed_at ?? 0;
  if (incoming.changed_at < currentTs) return false;
  if (incoming.changed_at === currentTs && incoming.status === current.status) return false;
  return true;
}

export const useStationStore = defineStore('station', () => {
  const stations = ref<Station[]>([]);
  const items = ref<Item[]>([]);
  const loadingStations = ref(false);
  const wsConnected = ref(false);
  const liveEvents = ref<StatusEvent[]>([]);
  const unreadEventCount = ref(0);
  const pendingApplications = ref(0);
  const resyncSeq = ref(0);

  const listeners = new Set<StatusEventListener>();
  let globalWs: ManagedWebSocket<GlobalWsMessage> | null = null;
  let hasConnectedGlobalWs = false;
  let resyncPromise: Promise<void> | null = null;
  let resyncQueued = false;
  let unauthorizedCallback: (() => void) | null = null;

  const stationById = computed(() => {
    const map = new Map<string, Station>();
    for (const s of stations.value) {
      map.set(s.id, s);
    }
    return map;
  });

  const itemsByStation = computed(() => {
    const map = new Map<string, Item[]>();
    for (const item of items.value) {
      const list = map.get(item.station_id);
      if (list) {
        list.push(item);
      } else {
        map.set(item.station_id, [item]);
      }
    }
    return map;
  });

  function stationName(stationId: string, fallback?: string): string {
    return stationById.value.get(stationId)?.name || fallback || stationId;
  }

  async function fetchStations(): Promise<Station[]> {
    loadingStations.value = true;
    try {
      stations.value = await listStationsApi();
      return stations.value;
    } finally {
      loadingStations.value = false;
    }
  }

  async function fetchAllItems(): Promise<Item[]> {
    items.value = await listItemsApi();
    return items.value;
  }

  async function fetchStationItems(stationId: string, signal?: AbortSignal): Promise<Item[]> {
    const fetched = await listItemsApi(stationId, signal);
    const others = items.value.filter((it) => it.station_id !== stationId);
    items.value = [...others, ...fetched];
    return fetched;
  }

  function resync(): Promise<void> {
    if (resyncPromise) {
      resyncQueued = true;
      return resyncPromise;
    }
    resyncPromise = (async () => {
      do {
        resyncQueued = false;
        await Promise.allSettled([fetchStations(), fetchAllItems()]);
      } while (resyncQueued);
      resyncSeq.value += 1;
    })().finally(() => {
      resyncPromise = null;
    });
    return resyncPromise;
  }

  async function fetchPendingApplications(): Promise<number> {
    const auth = useAuthStore();
    if (!auth.isAdmin) {
      pendingApplications.value = 0;
      return 0;
    }
    try {
      const apps = await listUsersApi(true);
      pendingApplications.value = apps.length;
    } catch {
      pendingApplications.value = 0;
    }
    return pendingApplications.value;
  }

  function applyStatusEvent(ev: StatusEvent): boolean {
    if (!ev.item_name) {
      const idx = stations.value.findIndex((s) => s.id === ev.station_id);
      if (idx >= 0) {
        if (!isNewerStatus(stations.value[idx], ev)) return false;
        stations.value[idx] = {
          ...stations.value[idx],
          status: ev.status,
          status_changed_at: ev.changed_at,
        };
      }
    } else {
      const idx = items.value.findIndex(
        (it) => it.station_id === ev.station_id && it.name === ev.item_name,
      );
      if (idx >= 0) {
        if (!isNewerStatus(items.value[idx], ev)) return false;
        items.value[idx] = {
          ...items.value[idx],
          status: ev.status,
          status_changed_at: ev.changed_at,
        };
      }
    }

    liveEvents.value = [ev, ...liveEvents.value.slice(0, 99)];
    unreadEventCount.value += 1;

    for (const listener of listeners) {
      listener(ev);
    }
    return true;
  }

  function onStatusEvent(listener: StatusEventListener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function clearUnreadEvents(): void {
    unreadEventCount.value = 0;
  }

  function setWsUnauthorizedHandler(fn: () => void): void {
    unauthorizedCallback = fn;
  }

  function connectGlobalWs(): void {
    const auth = useAuthStore();
    if (!auth.token) return;
    if (!globalWs) {
      globalWs = new ManagedWebSocket<GlobalWsMessage>({
        url: () => {
          const t = useAuthStore().token;
          return t ? commonConfig.statusWsUrl(t) : null;
        },
        onMessage: (msg) => {
          if (msg?.type === 'StatusEvent' && msg.body) {
            applyStatusEvent(msg.body);
          } else if (msg?.type === 'Resync') {
            void resync();
          }
        },
        onStatusChange: (connected) => {
          wsConnected.value = connected;
          if (connected) {
            if (hasConnectedGlobalWs) {
              void resync();
            }
            hasConnectedGlobalWs = true;
          }
        },
        onUnauthorized: () => {
          unauthorizedCallback?.();
        },
      });
    }
    globalWs.connect();
  }

  function disconnectGlobalWs(): void {
    globalWs?.close();
    wsConnected.value = false;
  }

  function reset(): void {
    disconnectGlobalWs();
    hasConnectedGlobalWs = false;
    resyncQueued = false;
    stations.value = [];
    items.value = [];
    liveEvents.value = [];
    unreadEventCount.value = 0;
    pendingApplications.value = 0;
    resyncSeq.value = 0;
  }

  return {
    stations,
    items,
    loadingStations,
    wsConnected,
    liveEvents,
    unreadEventCount,
    pendingApplications,
    resyncSeq,
    stationById,
    itemsByStation,
    stationName,
    fetchStations,
    fetchAllItems,
    fetchStationItems,
    resync,
    fetchPendingApplications,
    applyStatusEvent,
    onStatusEvent,
    clearUnreadEvents,
    setWsUnauthorizedHandler,
    connectGlobalWs,
    disconnectGlobalWs,
    reset,
  };
});
