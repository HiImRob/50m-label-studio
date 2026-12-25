import { PROTOCOL_BUILD_TAG } from './services/supvanProtocol';

export const APP_VERSION = '1.2.0';
export const APP_BUILD_TAG = PROTOCOL_BUILD_TAG;
export const APP_BUILD_TIME =
  typeof __APP_BUILD_TIME__ !== 'undefined' ? __APP_BUILD_TIME__ : 'dev';

export const APP_VERSION_LABEL = `v${APP_VERSION} · ${APP_BUILD_TAG}`;

/**
 * Checks for a newer service worker from GitHub Pages / host and reloads cleanly
 * without touching saved labels in device localStorage.
 */
export async function forceCheckForAppUpdate(): Promise<void> {
  if ('serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.update()));
      const waiting = registrations.find((reg) => reg.waiting);
      if (waiting?.waiting) {
        waiting.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
    } catch {
      // Fall back to a plain reload
    }
  }
  window.location.reload();
}
