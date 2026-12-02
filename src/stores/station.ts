import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { listItemsApi, listStationsApi, listUsersApi } from '@/api/endpoints';
import { ManagedWebSocket } from '@/api/ws';
import commonConfig from '@/config/common';
import type { GlobalWsMessage, Item, Station, StatusEvent } from '@/types/api';
import { useAuthStore } from './auth';

type StatusEventListener = (event: StatusEvent) => void;

export const useStationStore = defineStore('station', () => {
  const stations = ref<Station[]>([]);
  const items = ref<Item[]>([]);
  const loadingStations = ref(false);
  const wsConnected = ref(false);
  const liveEvents = ref<StatusEvent[]>([]);
  const unreadEventCount = ref(0);
  const pendingApplications = ref(0);

  const listeners = new Set<StatusEventListener>();
  let globalWs: ManagedWebSocket<GlobalWsMessage> | null = null;
  let unauthorizedCallback: (() => void) | null = null;

  const stationById = computed(() => {
    const map = new Map<string, Station>();
    for (const s of stations.value) {
      map.set(s.id, s);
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

  function applyStatusEvent(ev: StatusEvent): void {
    if (!ev.item_name) {
      const idx = stations.value.findIndex((s) => s.id === ev.station_id);
      if (idx >= 0) {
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
          }
        },
        onStatusChange: (connected) => {
          wsConnected.value = connected;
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
    stations.value = [];
    items.value = [];
    liveEvents.value = [];
    unreadEventCount.value = 0;
    pendingApplications.value = 0;
  }

  return {
    stations,
    items,
    loadingStations,
    wsConnected,
    liveEvents,
    unreadEventCount,
    pendingApplications,
    stationById,
    stationName,
    fetchStations,
    fetchAllItems,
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
