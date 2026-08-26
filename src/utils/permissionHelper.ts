/**
 * Helper utility for handling Android TV & Browser Execution Permissions
 * Allows launching native packages, keeping TV screen active, and requesting installation permissions.
 */

export interface ExecutionPermissionsState {
  granted: boolean;
  intentLauncher: boolean;
  unknownSourcesGuideSeen: boolean;
  wakeLockEnabled: boolean;
  autoLaunchConfirmed: boolean;
  lastUpdated: number;
}

const STORAGE_KEY = 'ody_execution_permissions_v1';

export function getExecutionPermissions(): ExecutionPermissionsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('Error reading permissions:', e);
  }

  // Default state: not yet explicitly granted by user
  return {
    granted: false,
    intentLauncher: true,
    unknownSourcesGuideSeen: false,
    wakeLockEnabled: true,
    autoLaunchConfirmed: true,
    lastUpdated: Date.now(),
  };
}

export function saveExecutionPermissions(state: Partial<ExecutionPermissionsState>): ExecutionPermissionsState {
  const current = getExecutionPermissions();
  const updated: ExecutionPermissionsState = {
    ...current,
    ...state,
    lastUpdated: Date.now(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Error saving permissions:', e);
  }
  return updated;
}

let wakeLockSentinel: any = null;

/**
 * Requests Wake Lock so TV screen stays on during app execution or video streaming
 */
export async function requestScreenWakeLock(): Promise<boolean> {
  try {
    if ('wakeLock' in navigator) {
      wakeLockSentinel = await (navigator as any).wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
      });
      return true;
    }
  } catch (err) {
    console.warn('Wake Lock not available or denied:', err);
  }
  return false;
}

/**
 * Releases the active Screen Wake Lock
 */
export function releaseScreenWakeLock(): void {
  try {
    if (wakeLockSentinel) {
      wakeLockSentinel.release();
      wakeLockSentinel = null;
    }
  } catch (e) {}
}

/**
 * Requests persistent storage for downloaded APKs
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const isPersisted = await navigator.storage.persist();
      return isPersisted;
    }
  } catch (e) {}
  return false;
}

/**
 * Android Device and TV Box detection
 */
export function getDeviceInfo(): {
  isAndroid: boolean;
  isAndroidTv: boolean;
  isFireTv: boolean;
  browserName: string;
} {
  if (typeof window === 'undefined') {
    return { isAndroid: false, isAndroidTv: false, isFireTv: false, browserName: 'Unknown' };
  }

  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isAndroidTv = /Android TV|GoogleTV|AFTT|AFTM|SmartTV|HbbTV|CrKey/i.test(ua) || (isAndroid && /TV|Large/i.test(ua));
  const isFireTv = /AFT/i.test(ua) || /FireTV/i.test(ua);

  let browserName = 'Navegador';
  if (/Chrome/i.test(ua)) browserName = 'Google Chrome / WebView';
  else if (/Firefox/i.test(ua)) browserName = 'Mozilla Firefox';
  else if (/Safari/i.test(ua)) browserName = 'Safari';

  return { isAndroid, isAndroidTv, isFireTv, browserName };
}

/**
 * Triggers native execution with full fallback suite
 */
export function executeAppPackage(
  packageName: string,
  options?: {
    appUrl?: string;
    appName?: string;
    onSuccess?: () => void;
  }
): { method: string; success: boolean } {
  try {
    // 1. Try screen wake lock
    requestScreenWakeLock();

    const cleanPackage = (packageName || '').trim();
    const cleanUrl = (options?.appUrl || '').trim();
    const isAndroid = /Android/i.test(navigator.userAgent);

    if (cleanPackage) {
      // Primary Android Intent URI Scheme with standard Main launcher action and NEW_TASK flag (0x10000000)
      const intentUri = `intent:#Intent;package=${cleanPackage};action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;launchFlags=0x10000000;end;`;
      
      // Secondary fallback URI
      const androidAppUri = `android-app://${cleanPackage}`;

      if (isAndroid) {
        // Direct assignment triggers the OS package manager
        window.location.href = intentUri;
        return { method: 'android_intent', success: true };
      } else {
        // In desktop/browser, attempt iframe or location
        try {
          const iframe = document.createElement('iframe');
          iframe.style.display = 'none';
          iframe.src = intentUri;
          document.body.appendChild(iframe);
          setTimeout(() => {
            try {
              document.body.removeChild(iframe);
            } catch (e) {}
          }, 2000);
        } catch (e) {
          window.location.href = intentUri;
        }

        if (cleanUrl) {
          window.open(cleanUrl, '_blank', 'noopener,noreferrer');
          return { method: 'web_url_fallback', success: true };
        }

        return { method: 'intent_simulated', success: true };
      }
    }

    if (cleanUrl) {
      window.open(cleanUrl, '_blank', 'noopener,noreferrer');
      return { method: 'web_url', success: true };
    }

    return { method: 'none', success: false };
  } catch (err) {
    console.error('Error executing app:', err);
    return { method: 'error', success: false };
  }
}
