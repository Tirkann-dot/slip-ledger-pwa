import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Cloud,
  CloudAlert,
  CloudOff,
  FileSpreadsheet,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  ReceiptText,
  ScanLine,
  Search,
  Settings,
  Sparkles,
  Table as TableIcon,
  X,
} from 'lucide-react';
import { EditEntryModal } from './components/EditEntryModal';
import { InstallAppBanner } from './components/InstallAppBanner';
import { ModalDialog } from './components/ModalDialog';
import { MonthlyCharts } from './components/MonthlyCharts';
import { SettingsView } from './components/SettingsView';
import { SlipTable } from './components/SlipTable';
import { UploadSlipModal } from './components/UploadSlipModal';
import { SAMPLE_SLIPS } from './data/sampleSlips';
import {
  pullEntriesFromGoogleSheets,
  pushEntriesToGoogleSheets,
  testGoogleSheetsConnection,
} from './services/googleSheetsSync';
import type {
  ActiveTab,
  AppSettings,
  CloudSyncStatus,
  SlipEntry,
  SortDirection,
  SortField,
} from './types/slip';
import { exportLedgerToExcel } from './utils/exportExcel';
import { formatBaht, formatThaiDateShort, formatThaiMonth } from './utils/format';
import {
  clearAllSlipImages,
  deleteSlipImage,
  getSlipImage,
  loadEntries,
  loadSettings,
  loadSyncMeta,
  saveEntries,
  saveSettings,
  saveSlipImage,
  saveSyncMeta,
} from './utils/storage';

type TypeFilter = 'all' | 'income' | 'expense';

interface StatusBanner {
  id: number;
  tone: 'success' | 'warn' | 'info';
  text: string;
}

export function App() {
  const [entries, setEntries] = useState<SlipEntry[]>(() => {
    const stored = loadEntries();
    if (stored === null) {
      saveEntries(SAMPLE_SLIPS);
      return SAMPLE_SLIPS;
    }
    return stored;
  });

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeTab, setActiveTab] = useState<ActiveTab>('ledger');

  // Cloud Sync State
  const initialMeta = useMemo(() => loadSyncMeta(), []);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(
    initialMeta.lastSyncedAt
  );
  const [pendingSync, setPendingSync] = useState<boolean>(initialMeta.pendingSync);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>(() => {
    const s = loadSettings();
    if (!s.googleSheetWebhookUrl.trim()) return 'unconfigured';
    if (!navigator.onLine) return 'offline';
    return initialMeta.lastSyncedAt ? 'synced' : 'idle';
  });

  const skipNextAutoPushRef = useRef(true);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('dateTime');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [viewMode, setViewMode] = useState<'auto' | 'table' | 'cards'>('auto');

  // Modals
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<SlipEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<SlipEntry | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [previewState, setPreviewState] = useState<{
    entry: SlipEntry;
    imageUrl: string | null;
    loading: boolean;
  } | null>(null);

  // Accessible status banner
  const [banner, setBanner] = useState<StatusBanner | null>(null);

  const announce = useCallback((text: string, tone: StatusBanner['tone'] = 'info') => {
    setBanner({ id: Date.now(), tone, text });
    const doc = document as Document & { ariaNotify?: (msg: string) => void };
    if (typeof doc.ariaNotify === 'function') {
      doc.ariaNotify(text);
    }
  }, []);

  useEffect(() => {
    if (!banner || banner.tone === 'warn') return;
    const timer = window.setTimeout(() => {
      setBanner((cur) => (cur?.id === banner.id ? null : cur));
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [banner]);

  // Persist entries locally immediately
  useEffect(() => {
    saveEntries(entries);
  }, [entries]);

  // Persist sync metadata
  useEffect(() => {
    saveSyncMeta({ lastSyncedAt, pendingSync });
  }, [lastSyncedAt, pendingSync]);

  // Persist settings & apply theme preference to :root
  useEffect(() => {
    saveSettings(settings);
    const root = document.documentElement;
    if (settings.theme === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', settings.theme);
    }
    if (!settings.googleSheetWebhookUrl.trim()) {
      setSyncStatus('unconfigured');
      setSyncError(null);
    } else if (syncStatus === 'unconfigured') {
      setSyncStatus(navigator.onLine ? 'idle' : 'offline');
    }
  }, [settings, syncStatus]);

  // Core Push to Google Sheets
  const pushToCloud = useCallback(
    async (dataToPush: SlipEntry[], notifyUser = false) => {
      const url = settings.googleSheetWebhookUrl.trim();
      if (!url) return;

      if (!navigator.onLine) {
        setSyncStatus('offline');
        setPendingSync(true);
        if (notifyUser) {
          announce('ขณะนี้ออฟไลน์ — ระบบบันทึกในเครื่องแล้ว และจะซิงค์ขึ้น Sheet อัตโนมัติเมื่อออนไลน์', 'warn');
        }
        return;
      }

      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const res = await pushEntriesToGoogleSheets(
          url,
          settings.googleSheetSyncToken,
          dataToPush
        );
        setLastSyncedAt(res.updatedAt ?? new Date().toISOString());
        setPendingSync(false);
        setSyncStatus('synced');
        if (notifyUser) {
          announce(`ซิงค์ข้อมูล ${dataToPush.length} รายการขึ้น Google Sheets สำเร็จ`, 'success');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'ซิงค์ขึ้น Google Sheets ไม่สำเร็จ';
        setSyncError(msg);
        setPendingSync(true);
        setSyncStatus('error');
        if (notifyUser) {
          announce(msg, 'warn');
        }
      }
    },
    [settings.googleSheetWebhookUrl, settings.googleSheetSyncToken, announce]
  );

  // Core Pull from Google Sheets
  const pullFromCloud = useCallback(
    async (notifyUser = true) => {
      const url = settings.googleSheetWebhookUrl.trim();
      if (!url) return;

      if (!navigator.onLine) {
        setSyncStatus('offline');
        if (notifyUser) announce('ไม่สามารถดึงข้อมูลได้ขณะออฟไลน์', 'warn');
        return;
      }

      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const res = await pullEntriesFromGoogleSheets(
          url,
          settings.googleSheetSyncToken
        );
        const remoteEntries = res.entries ?? [];
        if (remoteEntries.length > 0 || notifyUser) {
          skipNextAutoPushRef.current = true;
          setEntries(remoteEntries);
        }
        setLastSyncedAt(res.updatedAt ?? new Date().toISOString());
        setPendingSync(false);
        setSyncStatus('synced');
        if (notifyUser) {
          announce(`ดึงข้อมูลจาก Google Sheets สำเร็จ (${remoteEntries.length} รายการ)`, 'success');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'ดึงข้อมูลจาก Google Sheets ไม่สำเร็จ';
        setSyncError(msg);
        setSyncStatus('error');
        if (notifyUser) {
          announce(msg, 'warn');
        }
      }
    },
    [settings.googleSheetWebhookUrl, settings.googleSheetSyncToken, announce]
  );

  // Test Google Sheets connection
  const handleTestCloudSync = useCallback(async () => {
    const url = settings.googleSheetWebhookUrl.trim();
    if (!url) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const res = await testGoogleSheetsConnection(url, settings.googleSheetSyncToken);
      setSyncStatus('synced');
      announce(
        `เชื่อมต่อไฟล์ "${res.sheetName ?? 'Google Sheets'}" สำเร็จ! พร้อมซิงค์อัตโนมัติ`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'เชื่อมต่อไม่สำเร็จ';
      setSyncError(msg);
      setSyncStatus('error');
      announce(msg, 'warn');
    }
  }, [settings.googleSheetWebhookUrl, settings.googleSheetSyncToken, announce]);

  // Auto-push debounced whenever entries change
  useEffect(() => {
    if (skipNextAutoPushRef.current) {
      skipNextAutoPushRef.current = false;
      return;
    }
    if (!settings.googleSheetWebhookUrl.trim() || !settings.autoSyncEnabled) {
      return;
    }

    if (!navigator.onLine) {
      setPendingSync(true);
      setSyncStatus('offline');
      return;
    }

    setPendingSync(true);
    const timer = window.setTimeout(() => {
      void pushToCloud(entriesRef.current, false);
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [entries, settings.googleSheetWebhookUrl, settings.autoSyncEnabled, pushToCloud]);

  // Online / Offline listeners for automatic queue flush
  useEffect(() => {
    const handleOnline = () => {
      if (!settings.googleSheetWebhookUrl.trim()) return;
      if (pendingSync && settings.autoSyncEnabled) {
        void pushToCloud(entriesRef.current, true);
      } else {
        setSyncStatus(lastSyncedAt ? 'synced' : 'idle');
      }
    };
    const handleOffline = () => {
      if (settings.googleSheetWebhookUrl.trim()) {
        setSyncStatus('offline');
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [
    settings.googleSheetWebhookUrl,
    settings.autoSyncEnabled,
    pendingSync,
    lastSyncedAt,
    pushToCloud,
  ]);

  // Initial sync on app startup: flush pending local changes OR pull latest from cloud
  const didInitialSyncRef = useRef(false);
  useEffect(() => {
    if (didInitialSyncRef.current) return;
    didInitialSyncRef.current = true;
    if (!settings.googleSheetWebhookUrl.trim() || !settings.autoSyncEnabled) return;
    if (!navigator.onLine) return;

    if (initialMeta.pendingSync) {
      void pushToCloud(entriesRef.current, false);
    } else {
      void pullFromCloud(false);
    }
  }, [
    settings.googleSheetWebhookUrl,
    settings.autoSyncEnabled,
    initialMeta.pendingSync,
    pushToCloud,
    pullFromCloud,
  ]);

  const existingMonths = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) {
      if (e.date.length >= 7) set.add(e.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = entries.filter((entry) => {
      if (typeFilter === 'income' && entry.type !== 'income') return false;
      if (typeFilter === 'expense' && entry.type !== 'expense') return false;
      if (monthFilter !== 'all' && !entry.date.startsWith(monthFilter)) return false;

      if (q) {
        const hay = [
          entry.recipient,
          entry.bankName ?? '',
          entry.memo ?? '',
          String(entry.amount),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    const dir = sortDirection === 'asc' ? 1 : -1;
    return matched.sort((a, b) => {
      if (sortField === 'dateTime') {
        const cmp = `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`);
        return cmp !== 0 ? cmp * dir : a.createdAt.localeCompare(b.createdAt) * dir;
      }
      if (sortField === 'recipient') {
        return a.recipient.localeCompare(b.recipient, 'th') * dir;
      }
      const amtA = a.type === 'income' ? a.amount : -a.amount;
      const amtB = b.type === 'income' ? b.amount : -b.amount;
      return (amtA - amtB) * dir;
    });
  }, [entries, searchQuery, typeFilter, monthFilter, sortField, sortDirection]);

  const filteredSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const e of filteredEntries) {
      if (e.type === 'income') income += e.amount;
      else expense += e.amount;
    }
    return { income, expense, net: income - expense };
  }, [filteredEntries]);

  const handleSortChange = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'dateTime' ? 'desc' : 'asc');
    }
  };

  const handleCommitSlips = async (
    items: Array<{ entry: SlipEntry; previewUrl: string }>
  ) => {
    const newEntries = items.map((i) => i.entry);
    setEntries((prev) => [...prev, ...newEntries]);

    for (const item of items) {
      if (item.previewUrl) {
        await saveSlipImage(item.entry.id, item.previewUrl);
      }
    }

    announce(`บันทึกสลิปลงตารางจำนวน ${items.length} รายการสำเร็จ`, 'success');
    setActiveTab('ledger');
  };

  const handleSaveEntry = (saved: SlipEntry) => {
    setEntries((prev) => {
      const exists = prev.some((e) => e.id === saved.id);
      if (exists) {
        return prev.map((e) => (e.id === saved.id ? saved : e));
      }
      return [...prev, saved];
    });
    announce('บันทึกรายการเรียบร้อยแล้ว', 'success');
  };

  const handleConfirmDelete = async () => {
    if (!deletingEntry) return;
    const target = deletingEntry;
    setEntries((prev) => prev.filter((e) => e.id !== target.id));
    if (target.hasImage) {
      await deleteSlipImage(target.id);
    }
    setDeletingEntry(null);
    announce(`ลบรายการ "${target.recipient}" แล้ว`, 'info');
  };

  const handlePreviewImage = async (entry: SlipEntry) => {
    setPreviewState({ entry, imageUrl: null, loading: true });
    const img = await getSlipImage(entry.id);
    setPreviewState({ entry, imageUrl: img, loading: false });
  };

  const handleExportExcel = () => {
    if (filteredEntries.length === 0) {
      announce('ไม่มีรายการสำหรับส่งออกไฟล์ Excel', 'warn');
      return;
    }
    const scopeLabel =
      monthFilter !== 'all'
        ? monthFilter
        : typeFilter !== 'all'
          ? typeFilter
          : 'ทั้งหมด';

    const filename = exportLedgerToExcel({
      entries: filteredEntries,
      scopeLabel,
    });
    announce(
      `ส่งออกไฟล์ Excel (${filename}) สำเร็จ 4 ชีต (รายการ + รายวัน/สัปดาห์/เดือน)`,
      'success'
    );
  };

  const handleExportJson = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), entries }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `slip-ledger-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    announce('ดาวน์โหลดไฟล์สำรองข้อมูล JSON สำเร็จ', 'success');
  };

  const handleImportJson = (imported: SlipEntry[]) => {
    setEntries(imported);
    announce(`นำเข้าข้อมูลสำเร็จ ${imported.length} รายการ`, 'success');
    setActiveTab('ledger');
  };

  const handleLoadSampleData = () => {
    setEntries(SAMPLE_SLIPS);
    announce(`โหลดข้อมูลตัวอย่าง ${SAMPLE_SLIPS.length} รายการเรียบร้อยแล้ว`, 'success');
    setActiveTab('ledger');
  };

  const handleClearAllConfirmed = async () => {
    setEntries([]);
    await clearAllSlipImages();
    setConfirmClearOpen(false);
    announce('ล้างข้อมูลทั้งหมดเรียบร้อยแล้ว', 'info');
  };

  const handleHeaderCloudClick = () => {
    if (!settings.googleSheetWebhookUrl.trim()) {
      setActiveTab('settings');
      return;
    }
    void pushToCloud(entries, true);
  };

  const cloudShortTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <div className="app-shell">
      {/* Top App Bar */}
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <ReceiptText size={20} />
            </div>
            <div>
              <h1 className="brand-title">สลิปบัญชี</h1>
              <p className="brand-sub">
                {settings.geminiApiKey.trim() ? (
                  <>
                    <Sparkles size={11} aria-hidden="true" /> Gemini AI พร้อมใช้งาน
                  </>
                ) : (
                  'โหมดทดสอบ • แตะตั้งค่าเพื่อใส่ API Key'
                )}
              </p>
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className={`cloud-pill cloud-pill--${syncStatus}`}
              onClick={handleHeaderCloudClick}
              title={
                syncStatus === 'unconfigured'
                  ? 'ตั้งค่าซิงค์อัตโนมัติขึ้น Google Sheets'
                  : syncError || 'แตะเพื่อซิงค์ข้อมูลขึ้น Google Sheets ทันที'
              }
            >
              {syncStatus === 'syncing' ? (
                <Loader2 size={14} className="spin" aria-hidden="true" />
              ) : syncStatus === 'synced' ? (
                <CheckCircle2 size={14} aria-hidden="true" />
              ) : syncStatus === 'offline' ? (
                <CloudOff size={14} aria-hidden="true" />
              ) : syncStatus === 'error' ? (
                <CloudAlert size={14} aria-hidden="true" />
              ) : (
                <Cloud size={14} aria-hidden="true" />
              )}
              <span className="hide-xs">
                {syncStatus === 'unconfigured'
                  ? 'เชื่อม Sheet'
                  : syncStatus === 'syncing'
                    ? 'กำลังซิงค์'
                    : syncStatus === 'synced'
                      ? `ซิงค์ ${cloudShortTime}`
                      : syncStatus === 'offline'
                        ? 'รอซิงค์'
                        : syncStatus === 'error'
                          ? 'ซิงค์พลาด'
                          : 'ซิงค์ Sheet'}
              </span>
            </button>

            <button
              type="button"
              className="btn btn--sm btn--excel"
              onClick={handleExportExcel}
              title="ส่งออกตารางเป็นไฟล์ Excel (.xlsx)"
            >
              <FileSpreadsheet size={16} aria-hidden="true" />
              <span>Excel</span>
            </button>

            <button
              type="button"
              className="btn btn--sm btn--secondary"
              onClick={() => {
                setEditingEntry(null);
                setEditModalOpen(true);
              }}
            >
              <Plus size={16} aria-hidden="true" />
              <span className="hide-xs">เพิ่มเอง</span>
            </button>
          </div>
        </div>
      </header>

      {/* Accessible Live Status Region */}
      <div
        className="status-region"
        role="region"
        aria-label="การแจ้งเตือนสถานะ"
        aria-live="polite"
      >
        {banner ? (
          <div className={`status-banner status-banner--${banner.tone}`}>
            <span>{banner.text}</span>
            <button
              type="button"
              className="icon-button status-dismiss"
              aria-label="ปิดการแจ้งเตือน"
              onClick={() => setBanner(null)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      {/* Main Content */}
      <main className="app-main">
        <InstallAppBanner />
        {activeTab === 'ledger' ? (
          <div className="ledger-view">
            {/* Compact Mobile Financial Summary Strip */}
            <section className="balance-strip" aria-label="สรุปยอดเงิน">
              <div className="balance-item">
                <span className="balance-label">รายรับ</span>
                <strong className="balance-value text-income">
                  +฿{formatBaht(filteredSummary.income)}
                </strong>
              </div>
              <div className="balance-divider" aria-hidden="true" />
              <div className="balance-item">
                <span className="balance-label">รายจ่าย</span>
                <strong className="balance-value text-expense">
                  -฿{formatBaht(filteredSummary.expense)}
                </strong>
              </div>
              <div className="balance-divider" aria-hidden="true" />
              <div className="balance-item">
                <span className="balance-label">คงเหลือสุทธิ</span>
                <strong
                  className={`balance-value ${
                    filteredSummary.net >= 0 ? 'text-income' : 'text-expense'
                  }`}
                >
                  {filteredSummary.net >= 0 ? '+' : '-'}฿
                  {formatBaht(Math.abs(filteredSummary.net))}
                </strong>
              </div>
            </section>

            {/* Filter & Search Toolbar */}
            <section className="toolbar-card" aria-label="ค้นหาและกรองรายการ">
              <div className="toolbar-row">
                <div className="search-box">
                  <Search size={16} className="search-icon" aria-hidden="true" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหารายการ, ธนาคาร, หมายเหตุ..."
                    aria-label="ค้นหารายการสลิป"
                  />
                </div>

                <div className="view-toggle" role="group" aria-label="รูปแบบการแสดงตาราง">
                  <button
                    type="button"
                    className={`icon-button view-toggle-btn ${
                      viewMode === 'auto' ? 'view-toggle-btn--active' : ''
                    }`}
                    aria-label="แสดงผลอัตโนมัติตามหน้าจอ"
                    title="อัตโนมัติ"
                    onClick={() => setViewMode('auto')}
                  >
                    <LayoutGrid size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={`icon-button view-toggle-btn ${
                      viewMode === 'table' ? 'view-toggle-btn--active' : ''
                    }`}
                    aria-label="แสดงแบบตาราง 5 คอลัมน์"
                    title="แบบตาราง"
                    onClick={() => setViewMode('table')}
                  >
                    <TableIcon size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={`icon-button view-toggle-btn ${
                      viewMode === 'cards' ? 'view-toggle-btn--active' : ''
                    }`}
                    aria-label="แสดงแบบการ์ดมือถือ"
                    title="แบบการ์ด"
                    onClick={() => setViewMode('cards')}
                  >
                    <List size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="filter-pills-row">
                <div className="filter-group" role="group" aria-label="กรองตามประเภท">
                  {(
                    [
                      { id: 'all', label: `ทั้งหมด (${entries.length})` },
                      { id: 'income', label: 'รายรับ' },
                      { id: 'expense', label: 'รายจ่าย' },
                    ] as Array<{ id: TypeFilter; label: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`chip-btn ${
                        typeFilter === item.id ? 'chip-btn--active' : ''
                      }`}
                      onClick={() => setTypeFilter(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="select-filters">
                  <select
                    aria-label="กรองตามเดือน"
                    value={monthFilter}
                    onChange={(e) => setMonthFilter(e.target.value)}
                  >
                    <option value="all">ทุกเดือน</option>
                    {existingMonths.map((m) => (
                      <option key={m} value={m}>
                        {formatThaiMonth(m, true)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Responsive 5-Column Slip Ledger Table */}
            <SlipTable
              entries={filteredEntries}
              sortField={sortField}
              sortDirection={sortDirection}
              onSortChange={handleSortChange}
              viewMode={viewMode}
              onEdit={(entry) => {
                setEditingEntry(entry);
                setEditModalOpen(true);
              }}
              onDelete={(entry) => setDeletingEntry(entry)}
              onPreviewImage={(entry) => void handlePreviewImage(entry)}
            />
          </div>
        ) : activeTab === 'charts' ? (
          <MonthlyCharts entries={entries} />
        ) : (
          <SettingsView
            settings={settings}
            entries={entries}
            syncStatus={syncStatus}
            lastSyncedAt={lastSyncedAt}
            syncError={syncError}
            onUpdateSettings={(patch) =>
              setSettings((prev) => ({ ...prev, ...patch }))
            }
            onTestCloudSync={handleTestCloudSync}
            onPushCloudSync={() => pushToCloud(entries, true)}
            onPullCloudSync={() => pullFromCloud(true)}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onLoadSampleData={handleLoadSampleData}
            onClearAllData={() => setConfirmClearOpen(true)}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="bottom-nav" aria-label="เมนูหลัก">
        <div className="bottom-nav-inner">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'ledger' ? 'nav-tab--active' : ''}`}
            aria-current={activeTab === 'ledger' ? 'page' : undefined}
            onClick={() => setActiveTab('ledger')}
          >
            <ReceiptText size={20} aria-hidden="true" />
            <span>ตาราง</span>
          </button>

          <button
            type="button"
            className="nav-fab"
            onClick={() => setUploadOpen(true)}
          >
            <ScanLine size={22} aria-hidden="true" />
            <span>ส่งสลิป</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'charts' ? 'nav-tab--active' : ''}`}
            aria-current={activeTab === 'charts' ? 'page' : undefined}
            onClick={() => setActiveTab('charts')}
          >
            <BarChart3 size={20} aria-hidden="true" />
            <span>กราฟสรุป</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'settings' ? 'nav-tab--active' : ''}`}
            aria-current={activeTab === 'settings' ? 'page' : undefined}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={20} aria-hidden="true" />
            <span>ตั้งค่า</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <UploadSlipModal
        open={uploadOpen}
        settings={settings}
        onClose={() => setUploadOpen(false)}
        onCommitSlips={(items) => void handleCommitSlips(items)}
        onOpenSettings={() => setActiveTab('settings')}
      />

      <EditEntryModal
        open={editModalOpen}
        entry={editingEntry}
        onClose={() => {
          setEditModalOpen(false);
          setEditingEntry(null);
        }}
        onSave={handleSaveEntry}
      />

      {/* Delete Confirmation Dialog */}
      <ModalDialog
        open={Boolean(deletingEntry)}
        onClose={() => setDeletingEntry(null)}
        title="ยืนยันการลบรายการ"
        size="sm"
      >
        {deletingEntry ? (
          <div className="confirm-body">
            <p>
              ต้องการลบรายการ <strong>{deletingEntry.recipient}</strong> จำนวน{' '}
              <strong>฿{formatBaht(deletingEntry.amount)}</strong> (
              {formatThaiDateShort(deletingEntry.date)} {deletingEntry.time}) ใช่หรือไม่?
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn--ghost"
                autoFocus
                onClick={() => setDeletingEntry(null)}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => void handleConfirmDelete()}
              >
                ลบรายการ
              </button>
            </div>
          </div>
        ) : null}
      </ModalDialog>

      {/* Clear All Confirmation Dialog */}
      <ModalDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="ล้างข้อมูลทั้งหมด?"
        size="sm"
      >
        <div className="confirm-body">
          <p>
            การดำเนินการนี้จะลบรายการรายรับ-รายจ่ายและรูปสลิปทั้งหมด{' '}
            <strong>{entries.length} รายการ</strong> ออกจากเครื่องนี้ (แนะนำให้สำรองข้อมูล JSON หรือส่งออก Excel ก่อน)
          </p>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn--ghost"
              autoFocus
              onClick={() => setConfirmClearOpen(false)}
            >
              ยกเลิก
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => void handleClearAllConfirmed()}
            >
              ยืนยันล้างข้อมูล
            </button>
          </div>
        </div>
      </ModalDialog>

      {/* Slip Image Preview Dialog */}
      <ModalDialog
        open={Boolean(previewState)}
        onClose={() => setPreviewState(null)}
        title={previewState?.entry.recipient ?? 'รูปสลิป'}
        subtitle={
          previewState
            ? `${formatThaiDateShort(previewState.entry.date)} ${previewState.entry.time} • ฿${formatBaht(previewState.entry.amount)}`
            : undefined
        }
        size="md"
      >
        {previewState ? (
          <div className="slip-preview-body">
            {previewState.loading ? (
              <p className="muted-note">กำลังโหลดรูปสลิป...</p>
            ) : previewState.imageUrl ? (
              <img
                src={previewState.imageUrl}
                alt={`รูปสลิปของ ${previewState.entry.recipient}`}
                className="slip-preview-full"
              />
            ) : (
              <p className="muted-note">ไม่พบรูปสลิปที่บันทึกไว้ในเครื่องนี้</p>
            )}
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}

export default App;
