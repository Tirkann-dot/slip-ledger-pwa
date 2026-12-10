export type TransactionType = 'expense' | 'income';

export type GeminiModelId = 'gemini-4-hydrogen' | 'gemini-4-neon';

export type ThemePreference = 'system' | 'light' | 'dark';

export type CloudSyncStatus =
  | 'unconfigured'
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export interface SlipEntry {
  id: string;
  date: string; // YYYY-MM-DD (ค.ศ.)
  time: string; // HH:mm
  recipient: string; // รายการ
  sender?: string;
  amount: number; // จำนวนเงิน (บาท) ค่าบวกเสมอ ใช้ type แยกรายรับ/รายจ่าย
  type: TransactionType;
  bankName?: string;
  memo?: string;
  hasImage?: boolean;
  source: 'gemini' | 'demo' | 'manual';
  confidence?: 'high' | 'medium' | 'low';
  createdAt: string;
}

export interface ParsedSlipDraft {
  tempId: string;
  fileName: string;
  previewUrl: string;
  date: string;
  time: string;
  recipient: string;
  sender?: string;
  amount: number;
  type: TransactionType;
  bankName?: string;
  memo?: string;
  source: 'gemini' | 'demo' | 'manual';
  confidence?: 'high' | 'medium' | 'low';
  status: 'parsing' | 'ready' | 'error';
  errorMessage?: string;
}

export interface AppSettings {
  geminiApiKey: string;
  geminiModel: GeminiModelId;
  theme: ThemePreference;
  defaultTransactionMode: 'auto' | TransactionType;
  googleSheetWebhookUrl: string;
  googleSheetSyncToken: string;
  autoSyncEnabled: boolean;
}

export interface SyncMeta {
  lastSyncedAt: string | null;
  pendingSync: boolean;
}

export type SortField = 'dateTime' | 'recipient' | 'amount';
export type SortDirection = 'asc' | 'desc';

export type ActiveTab = 'ledger' | 'charts' | 'settings';
