import type { AppSettings, SlipEntry, SyncMeta } from '../types/slip';

const ENTRIES_KEY = 'slip-ledger:entries:v2';
const SETTINGS_KEY = 'slip-ledger:settings:v2';
const INITIALIZED_KEY = 'slip-ledger:initialized:v2';
const SYNC_META_KEY = 'slip-ledger:sync-meta:v1';

const DB_NAME = 'slip-ledger-images-db';
const DB_VERSION = 1;
const STORE_NAME = 'slips';

export const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: '',
  geminiModel: 'gemini-4-hydrogen',
  theme: 'system',
  defaultTransactionMode: 'auto',
  googleSheetWebhookUrl: '',
  googleSheetSyncToken: '',
  autoSyncEnabled: true,
};

export function loadEntries(): SlipEntry[] | null {
  try {
    const initialized = localStorage.getItem(INITIALIZED_KEY);
    if (!initialized) return null;
    const raw = localStorage.getItem(ENTRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SlipEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveEntries(entries: SlipEntry[]): void {
  try {
    localStorage.setItem(INITIALIZED_KEY, '1');
    localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      geminiModel:
        parsed.geminiModel === 'gemini-4-neon' ? 'gemini-4-neon' : 'gemini-4-hydrogen',
      theme:
        parsed.theme === 'light' || parsed.theme === 'dark' ? parsed.theme : 'system',
      defaultTransactionMode:
        parsed.defaultTransactionMode === 'income' ||
        parsed.defaultTransactionMode === 'expense'
          ? parsed.defaultTransactionMode
          : 'auto',
      googleSheetWebhookUrl: typeof parsed.googleSheetWebhookUrl === 'string'
        ? parsed.googleSheetWebhookUrl
        : '',
      googleSheetSyncToken: typeof parsed.googleSheetSyncToken === 'string'
        ? parsed.googleSheetSyncToken
        : '',
      autoSyncEnabled: parsed.autoSyncEnabled !== false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function loadSyncMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (!raw) return { lastSyncedAt: null, pendingSync: false };
    const parsed = JSON.parse(raw) as Partial<SyncMeta>;
    return {
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      pendingSync: Boolean(parsed.pendingSync),
    };
  } catch {
    return { lastSyncedAt: null, pendingSync: false };
  }
}

export function saveSyncMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore
  }
}

function openImageDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveSlipImage(entryId: string, dataUrl: string): Promise<void> {
  try {
    const db = await openImageDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, entryId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal
  }
}

export async function getSlipImage(entryId: string): Promise<string | null> {
  try {
    const db = await openImageDb();
    const result = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(entryId);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function deleteSlipImage(entryId: string): Promise<void> {
  try {
    const db = await openImageDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(entryId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal
  }
}

export async function clearAllSlipImages(): Promise<void> {
  try {
    const db = await openImageDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal
  }
}
