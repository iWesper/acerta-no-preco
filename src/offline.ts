import { registerSW } from 'virtual:pwa-register';

/**
 * Keeps the whole game in the browser so it plays with no internet, once it
 * has been opened online. A new version never replaces the running one by
 * itself: the title screen offers it, so a show is never cut off mid-way.
 */
export type OfflineStatus = 'unsupported' | 'preparing' | 'ready';

export interface Offline {
  status: OfflineStatus;
  update: boolean;
  apply: () => void;
}

export function startOffline(onChange: () => void): Offline {
  const supported = 'serviceWorker' in navigator;
  const state: Offline = { status: supported ? 'preparing' : 'unsupported', update: false, apply: () => undefined };
  if (!supported) return state;

  const set = (patch: Partial<Offline>) => {
    Object.assign(state, patch);
    onChange();
  };
  const updateSW = registerSW({
    onOfflineReady: () => set({ status: 'ready' }),
    onNeedRefresh: () => set({ update: true }),
    // Some privacy settings and private windows refuse it; say so rather than "preparing" forever.
    onRegisterError: () => set({ status: 'unsupported' }),
  });
  state.apply = () => void updateSW(true);
  // An active worker means everything was cached on an earlier visit.
  void navigator.serviceWorker.ready.then(() => set({ status: state.status === 'unsupported' ? 'unsupported' : 'ready' }));
  return state;
}
