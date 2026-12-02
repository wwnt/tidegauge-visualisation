import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { ManagedWebSocket } from '@/api/ws';
import { useStationStore } from '@/stores/station';

class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  static instances: MockWebSocket[] = [];

  readyState = MockWebSocket.CONNECTING;
  url: string;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: ((ev: { code: number }) => void) | null = null;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(code = 1000): void {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({ code });
  }

  triggerOpen(): void {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.();
  }

  triggerMessage(obj: unknown): void {
    this.onmessage?.({ data: JSON.stringify(obj) });
  }
}

describe('ManagedWebSocket', () => {
  const originalWs = globalThis.WebSocket;

  beforeEach(() => {
    MockWebSocket.instances = [];
    vi.useFakeTimers();
    (globalThis as unknown as { WebSocket: typeof MockWebSocket }).WebSocket = MockWebSocket;
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.WebSocket = originalWs;
  });

  it('queues payload sent before OPEN and flushes upon connection', () => {
    const received: unknown[] = [];
    const ws = new ManagedWebSocket({
      url: () => 'ws://localhost/api/ws/data?token=abc',
      onMessage: (m) => received.push(m),
    });

    ws.connect();
    ws.sendJson({ st1: ['water_level'] });
    expect(MockWebSocket.instances).toHaveLength(1);
    expect(MockWebSocket.instances[0].sent).toEqual([]);

    MockWebSocket.instances[0].triggerOpen();
    expect(MockWebSocket.instances[0].sent).toEqual(['{"st1":["water_level"]}']);

    MockWebSocket.instances[0].triggerMessage({ station_id: 'st1', item_name: 'water_level', val: 1.5, msec: 100 });
    expect(received).toHaveLength(1);
    ws.close();
  });

  it('reconnects on abnormal close and stops on 4001 unauthorized', () => {
    const onUnauthorized = vi.fn();
    const ws = new ManagedWebSocket({
      url: () => 'ws://localhost/api/ws/global?token=abc',
      onMessage: () => {},
      onUnauthorized,
    });

    ws.connect();
    expect(MockWebSocket.instances).toHaveLength(1);

    // Unexpected close triggers backoff reconnect.
    MockWebSocket.instances[0].close(1006);
    vi.advanceTimersByTime(1000);
    expect(MockWebSocket.instances).toHaveLength(2);

    // 4001 unauthorized triggers callback and does NOT reconnect.
    MockWebSocket.instances[1].close(4001);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(30_000);
    expect(MockWebSocket.instances).toHaveLength(2);
  });
});

describe('useStationStore StatusEvent handling', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('updates station and item statuses reactively on StatusEvent', () => {
    const store = useStationStore();
    store.stations = [
      {
        id: 'st-1',
        identifier: 'lagos1',
        name: 'Lagos',
        location: { name: 'Lagos', position: '6.4,3.4' },
        partner: null,
        cameras: null,
        status: 'Normal',
        status_changed_at: 1000,
        upstream: false,
      },
    ];
    store.items = [
      {
        id: 10,
        station_id: 'st-1',
        name: 'rpi_cpu_temp',
        type: 'cpu_temp',
        device_name: 'system',
        status: 'Normal',
        status_changed_at: 1000,
        available: true,
      },
    ];

    store.applyStatusEvent({
      seq: 1,
      station_id: 'st-1',
      identifier: 'lagos1',
      item_name: '',
      status: 'Disconnected',
      detail: 'eof',
      changed_at: 2000,
    });
    expect(store.stations[0].status).toBe('Disconnected');
    expect(store.stations[0].status_changed_at).toBe(2000);

    store.applyStatusEvent({
      seq: 2,
      station_id: 'st-1',
      identifier: 'lagos1',
      item_name: 'rpi_cpu_temp',
      status: 'Abnormal',
      detail: 'timeout',
      changed_at: 3000,
    });
    expect(store.items[0].status).toBe('Abnormal');
    expect(store.items[0].status_changed_at).toBe(3000);
    expect(store.unreadEventCount).toBe(2);
    expect(store.liveEvents[0].seq).toBe(2);
  });
});
