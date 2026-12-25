import { describe, expect, test } from 'bun:test';
import { createExampleBuvetteMenu } from '../../src/domain/preset';
import {
  loadMenuFromStorage,
  parseMenuImport,
  saveJsonToStorage,
  serializeMenuExport,
  STORAGE_KEYS,
  type StorageLike,
} from '../../src/domain/storage';

function makeMemoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
  };
}

describe('storage & JSON import/export', () => {
  test('round-trips export and import cleanly', () => {
    const menu = createExampleBuvetteMenu();
    const json = serializeMenuExport(menu);
    const parsed = parseMenuImport(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.menu).toEqual(menu);
    }
  });

  test('rejects malformed, duplicate-id, or invalid-color imports', () => {
    expect(parseMenuImport('not json').ok).toBe(false);
    expect(parseMenuImport('{}').ok).toBe(false);

    const menu = createExampleBuvetteMenu();
    const badColor = JSON.parse(serializeMenuExport(menu));
    badColor.menu.categories[0].slots[1].color = 'neon-pink';
    expect(parseMenuImport(JSON.stringify(badColor)).ok).toBe(false);

    const dupId = JSON.parse(serializeMenuExport(menu));
    dupId.menu.categories[0].slots[0] = { ...dupId.menu.categories[0].slots[1] };
    expect(parseMenuImport(JSON.stringify(dupId)).ok).toBe(false);
  });

  test('backs up corrupted localStorage menu without throwing', () => {
    const storage = makeMemoryStorage();
    storage.setItem(STORAGE_KEYS.menu, '{"schema":1,"broken":true');

    const loaded = loadMenuFromStorage(storage);
    expect(loaded.menu).toBeNull();
    expect(loaded.corrupted).toBe(true);
    expect(storage.getItem(STORAGE_KEYS.corrupt)).toBe('{"schema":1,"broken":true');
  });

  test('persists and reloads valid menu cleanly', () => {
    const storage = makeMemoryStorage();
    const menu = createExampleBuvetteMenu();
    expect(saveJsonToStorage(storage, STORAGE_KEYS.menu, menu)).toBe(true);
    const loaded = loadMenuFromStorage(storage);
    expect(loaded.corrupted).toBe(false);
    expect(loaded.menu).toEqual(menu);
  });
});
