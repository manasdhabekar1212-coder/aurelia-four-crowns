const SERVER_URL_STORAGE_KEY = 'aurelia_server_url_v1';

export const DEFAULT_LIVE_SERVER_URL =
  'https://ais-pre-ya4haob3wlatj4kmovupmp-1056261743673.asia-east1.run.app';

export function normalizeServerUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return `${parsed.protocol}//${parsed.host}${parsed.pathname === '/' ? '' : parsed.pathname}`.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = window.location.protocol;
  if (proto === 'capacitor:' || proto === 'ionic:' || proto === 'file:') {
    return true;
  }
  const win = window as Window & {
    Capacitor?: { isNativePlatform?: () => boolean };
  };
  if (typeof win.Capacitor?.isNativePlatform === 'function' && win.Capacitor.isNativePlatform()) {
    return true;
  }
  // Capacitor Android serves bundled assets at https://localhost (port empty)
  if (window.location.hostname === 'localhost' && window.location.port === '' && proto === 'https:') {
    return true;
  }
  return false;
}

export function getBuildServerUrl(): string | null {
  const envUrl = import.meta.env.VITE_SERVER_URL;
  return typeof envUrl === 'string' && envUrl.trim() ? normalizeServerUrl(envUrl) : null;
}

export function getServerUrlOverride(): string | null {
  try {
    const saved = localStorage.getItem(SERVER_URL_STORAGE_KEY);
    return saved ? normalizeServerUrl(saved) : null;
  } catch {
    return null;
  }
}

export function setServerUrlOverride(url: string): string | null {
  const normalized = normalizeServerUrl(url);
  if (!normalized) return null;
  try {
    localStorage.setItem(SERVER_URL_STORAGE_KEY, normalized);
  } catch {
    // ignore storage quota errors
  }
  return normalized;
}

export function resetServerUrlOverride(): void {
  try {
    localStorage.removeItem(SERVER_URL_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Returns the active base URL for backend API calls:
 * - On web previews and published web apps: '' (same-origin relative URLs) unless user set an override
 * - Inside a native Capacitor Android APK: override -> VITE_SERVER_URL -> DEFAULT_LIVE_SERVER_URL
 */
export function getActiveBaseUrl(): string {
  const override = getServerUrlOverride();
  if (override) return override;
  if (isNativeApp()) {
    return getBuildServerUrl() ?? DEFAULT_LIVE_SERVER_URL;
  }
  return '';
}

export function getEffectiveServerDisplayUrl(): string {
  const active = getActiveBaseUrl();
  if (active) return active;
  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin;
  }
  return getBuildServerUrl() ?? DEFAULT_LIVE_SERVER_URL;
}

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base = getActiveBaseUrl();
  return base ? `${base}${cleanPath}` : cleanPath;
}

export function wsUrl(path = '/ws'): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base = getActiveBaseUrl();
  if (base) {
    try {
      const parsed = new URL(base);
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      const prefix = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '');
      return `${wsProto}//${parsed.host}${prefix}${cleanPath}`;
    } catch {
      // fall through to window location
    }
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${cleanPath}`;
}
