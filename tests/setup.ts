import { beforeEach, vi } from 'vitest';

type Items = Record<string, any>;
type ChangeListener = (changes: Record<string, { newValue?: unknown }>, area: string) => void;

const PER_ITEM_LIMIT = 8192;
const listeners: ChangeListener[] = [];
export let store: Items = {};

const copy = <T>(value: T): T => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

/** In-memory chrome.storage.sync with the real per-item size limit. */
const sync = {
  get: vi.fn(async (key: string | null) => {
    if (key === null) return copy(store);
    return key in store ? { [key]: copy(store[key]) } : {};
  }),
  set: vi.fn(async (items: Items) => {
    for (const [key, value] of Object.entries(items)) {
      if (new TextEncoder().encode(key + JSON.stringify(value)).length > PER_ITEM_LIMIT) {
        throw new Error('QUOTA_BYTES_PER_ITEM quota exceeded');
      }
    }
    Object.assign(store, copy(items));
    const changes = Object.fromEntries(Object.entries(items).map(([k, v]) => [k, { newValue: copy(v) }]));
    listeners.forEach((listener) => listener(changes, 'sync'));
  }),
  remove: vi.fn(async (key: string) => {
    delete store[key];
    listeners.forEach((listener) => listener({ [key]: {} }, 'sync'));
  }),
};

vi.stubGlobal('chrome', {
  runtime: { id: 'test-extension-id', onMessage: { addListener: vi.fn() } },
  storage: { sync, onChanged: { addListener: (l: ChangeListener) => listeners.push(l) } },
});

vi.stubGlobal('ResizeObserver', class {
  observe() {}
  disconnect() {}
});

beforeEach(() => {
  store = {};
  vi.clearAllMocks();
});
