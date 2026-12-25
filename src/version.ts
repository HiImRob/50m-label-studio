import { PROTOCOL_BUILD_TAG } from './services/supvanProtocol';

export const APP_VERSION = '1.3.2';
export const APP_BUILD_TAG = PROTOCOL_BUILD_TAG;
export const APP_BUILD_TIME =
  typeof __APP_BUILD_TIME__ !== 'undefined' ? __APP_BUILD_TIME__ : 'dev';

export const APP_VERSION_LABEL = `v${APP_VERSION} · ${APP_BUILD_TAG}`;

/**
 * Clears stale service workers and HTTP/Workbox caches and reloads cleanly
 * without touching saved labels in device localStorage.
 */
export async function forceCheckForAppUpdate(): Promise<void> {
  if ('serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    } catch {
      // Fall back to cache clear + reload
    }
  }
  if (typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    } catch {
      // Ignore cache clear error
    }
  }
  window.location.reload();
}
