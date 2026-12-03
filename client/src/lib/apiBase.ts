// [GSA-LIB-F-CFG] - Global API Base URL & Capacitor Native Fetch Interceptor
import { Capacitor } from '@capacitor/core';

export const LIVE_ORIGIN = 'https://samaj.khatahisab.in';

export const isNativeMobileApp = (): boolean => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return typeof window !== 'undefined' && window.location.protocol === 'capacitor:';
  }
};

export const getApiOrigin = (): string => {
  const custom = typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_API_ORIGIN : '';
  if (custom) return String(custom).replace(/\/+$/, '');
  return isNativeMobileApp() ? LIVE_ORIGIN : '';
};

export const resolveApiUrl = (path: string): string => {
  const origin = getApiOrigin();
  if (!origin || /^https?:\/\//i.test(path)) return path;
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`;
};

// [GSA-LIB-F-CFG-01: Single Global Fetch Interceptor for Native APK/AAB]
export function installApiFetchInterceptor(): void {
  if (typeof window === 'undefined' || (window as any).__gsaFetchPatched) return;
  const nativeFetch = window.fetch.bind(window);
  (window as any).__gsaFetchPatched = true;

  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const origin = getApiOrigin();
    if (!origin) return nativeFetch(input, init);

    if (typeof input === 'string' && input.startsWith('/api')) {
      return nativeFetch(`${origin}${input}`, init);
    }
    if (input instanceof URL && input.pathname.startsWith('/api') && input.origin === window.location.origin) {
      return nativeFetch(`${origin}${input.pathname}${input.search}`, init);
    }
    return nativeFetch(input, init);
  };
}
