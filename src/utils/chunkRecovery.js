import React from 'react';

const RELOAD_STORAGE_KEY = 'ds_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15000;

export function isChunkLoadError(error) {
  if (!error) return false;
  const msg = String(error?.message || error || '').toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('loading chunk') ||
    msg.includes('loading css chunk') ||
    msg.includes('dynamically imported module')
  );
}

export function attemptChunkReload() {
  try {
    const lastReload = Number(sessionStorage.getItem(RELOAD_STORAGE_KEY) || '0');
    const now = Date.now();
    if (!lastReload || now - lastReload > RELOAD_COOLDOWN_MS) {
      sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
      window.location.reload();
      return true;
    }
  } catch {
    window.location.reload();
    return true;
  }
  return false;
}

export function lazyWithRetry(importFn) {
  return React.lazy(() =>
    importFn().catch((error) => {
      if (isChunkLoadError(error) && attemptChunkReload()) {
        // Keep Suspense fallback visible while page reloads to latest deployment
        return new Promise(() => {});
      }
      throw error;
    })
  );
}
