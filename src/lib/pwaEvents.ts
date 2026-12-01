export interface PWAStatusState {
  needRefresh: boolean;
  offlineReady: boolean;
  swSupported: boolean;
}

type Listener = (state: PWAStatusState) => void;

let state: PWAStatusState = {
  needRefresh: false,
  offlineReady: false,
  swSupported: typeof window !== 'undefined' && 'serviceWorker' in navigator,
};

let updateSwCallback: ((reloadPage?: boolean) => Promise<void>) | null = null;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((listener) => listener({ ...state }));
}

export function setUpdateSWHandler(handler: (reloadPage?: boolean) => Promise<void>) {
  updateSwCallback = handler;
}

export function notifyNeedRefresh() {
  state = { ...state, needRefresh: true };
  emit();
}

export function notifyOfflineReady() {
  state = { ...state, offlineReady: true };
  emit();
}

export function dismissOfflineReady() {
  state = { ...state, offlineReady: false };
  emit();
}

export function dismissNeedRefresh() {
  state = { ...state, needRefresh: false };
  emit();
}

export async function applyPWAUpdate() {
  if (updateSwCallback) {
    await updateSwCallback(true);
  } else if (typeof window !== 'undefined') {
    window.location.reload();
  }
}

export function getPWAStatusState(): PWAStatusState {
  return { ...state };
}

export function subscribePWAStatus(listener: Listener): () => void {
  listeners.add(listener);
  listener({ ...state });
  return () => {
    listeners.delete(listener);
  };
}
