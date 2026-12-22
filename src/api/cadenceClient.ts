import { createInMemoryCadenceClient, defaultSettings } from './inMemoryClient';
import { createTauriCadenceClient } from './tauriClient';
import type { CadenceClient } from './types';

export * from './types';
export { createInMemoryCadenceClient, createTauriCadenceClient, defaultSettings };

export function createDefaultCadenceClient(): CadenceClient {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    return createTauriCadenceClient();
  }
  return createInMemoryCadenceClient();
}
