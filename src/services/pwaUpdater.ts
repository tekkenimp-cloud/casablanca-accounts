import { Capacitor } from '@capacitor/core';

let swRegistration: ServiceWorkerRegistration | null = null;
let reloadScheduled = false;

export async function initPwaAutoUpdater(onUpdateReady: (applyUpdate: () => void) => void): Promise<void> {
  if (Capacitor.isNativePlatform()) return;
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  try {
    const { registerSW } = await import('virtual:pwa-register');

    const updateSW = registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        swRegistration = registration;

        const checkNow = () => {
          if (navigator.onLine) {
            registration.update().catch(() => {});
          }
        };

        // 1. Check shortly after app launch
        setTimeout(checkNow, 2500);

        // 2. Check whenever user returns to the tab/PWA
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            checkNow();
          }
        });

        // 3. Check whenever network reconnects
        window.addEventListener('online', checkNow);

        // Periodic check every 15 minutes
        window.setInterval(checkNow, 15 * 60 * 1000);
      },
      onNeedRefresh() {
        onUpdateReady(() => {
          void updateSW(true);
        });
      },
    });

    // Reload smoothly when the new Service Worker takes control
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloadScheduled) return;
      reloadScheduled = true;
      window.location.reload();
    });
  } catch {
    // Dev mode or unsupported browser
  }
}

export async function checkPwaUpdateManually(): Promise<boolean> {
  if (Capacitor.isNativePlatform() || !swRegistration) return false;
  try {
    await swRegistration.update();
    return Boolean(swRegistration.waiting || swRegistration.installing);
  } catch {
    return false;
  }
}
