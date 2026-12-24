import '@testing-library/jest-dom/vitest';

function createInMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

for (const storageName of ['localStorage', 'sessionStorage'] as const) {
  if (typeof globalThis[storageName]?.clear !== 'function') {
    Object.defineProperty(globalThis, storageName, {
      value: createInMemoryStorage(),
      configurable: true,
      writable: true,
    });
  }
}
