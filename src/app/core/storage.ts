/**
 * Accès sécurisé à localStorage : ne plante pas si le stockage est
 * indisponible (navigation privée, stockage bloqué, environnement de test).
 */
function storage(): Storage | null {
  try {
    const store = globalThis.localStorage;
    return store && typeof store.getItem === 'function' ? store : null;
  } catch {
    return null;
  }
}

export const safeStorage = {
  get(key: string): string | null {
    try {
      return storage()?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      storage()?.setItem(key, value);
    } catch {
      /* stockage plein ou bloqué : on ignore */
    }
  },
  remove(key: string): void {
    try {
      storage()?.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};
