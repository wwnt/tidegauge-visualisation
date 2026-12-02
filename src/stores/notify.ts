import { defineStore } from 'pinia';
import { ref } from 'vue';

export type ToastColor = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: number;
  text: string;
  color: ToastColor;
  timeout: number;
}

export interface ConfirmOptions {
  title: string;
  text: string;
  confirmText?: string;
  cancelText?: string;
  confirmColor?: string;
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (result: boolean) => void;
}

let nextToastId = 1;

export const useNotifyStore = defineStore('notify', () => {
  const toasts = ref<ToastMessage[]>([]);
  const confirmState = ref<PendingConfirm | null>(null);

  function toast(text: string, color: ToastColor = 'info', timeout = 3500): void {
    const id = nextToastId++;
    toasts.value.push({ id, text, color, timeout });
    if (toasts.value.length > 5) {
      toasts.value.shift();
    }
  }

  function dismissToast(id: number): void {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function confirm(options: ConfirmOptions): Promise<boolean> {
    if (confirmState.value) {
      confirmState.value.resolve(false);
    }
    return new Promise<boolean>((resolve) => {
      confirmState.value = { ...options, resolve };
    });
  }

  function resolveConfirm(result: boolean): void {
    const current = confirmState.value;
    confirmState.value = null;
    current?.resolve(result);
  }

  return {
    toasts,
    confirmState,
    toast,
    dismissToast,
    confirm,
    resolveConfirm,
  };
});
