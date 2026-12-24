import { create } from 'zustand';

export type ToastSeverity = 'success' | 'error' | 'warning' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: number;
  severity: ToastSeverity;
  message: string;
  action: ToastAction | undefined;
  durationMs: number;
}

export interface NewToast {
  severity: ToastSeverity;
  message: string;
  action?: ToastAction;
  durationMs?: number;
}

interface ToastState {
  toasts: Toast[];
  push: (toast: NewToast) => number;
  dismiss: (id: number) => void;
}

export const TOAST_AUTO_DISMISS_MS = 6000;

let nextToastId = 1;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (toast) => {
    const id = nextToastId;
    nextToastId += 1;
    set((state) => ({
      toasts: [
        ...state.toasts,
        {
          id,
          severity: toast.severity,
          message: toast.message,
          action: toast.action,
          durationMs: toast.durationMs ?? TOAST_AUTO_DISMISS_MS,
        },
      ],
    }));
    return id;
  },
  dismiss: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    }));
  },
}));
