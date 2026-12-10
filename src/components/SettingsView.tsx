import { useRef, useState, type ChangeEvent } from 'react';
import {
  Check,
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Monitor,
  Moon,
  RefreshCw,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  buildPingTestUrl,
  GOOGLE_APPS_SCRIPT_CODE,
} from '../services/googleSheetsSync';
import type {
  AppSettings,
  CloudSyncStatus,
  GeminiModelId,
  SlipEntry,
  ThemePreference,
} from '../types/slip';

interface SettingsViewProps {
  settings: AppSettings;
  entries: SlipEntry[];
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onTestCloudSync: () => Promise<void>;
  onPushCloudSync: () => Promise<void>;
  onPullCloudSync: () => Promise<void>;
  onExportJson: () => void;
  onImportJson: (entries: SlipEntry[]) => void;
  onLoadSampleData: () => void;
  onClearAllData: () => void;
}

function formatSyncTimestamp(iso: string | null): string {
  if (!iso) return 'ยังไม่เคยซิงค์';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'ยังไม่เคยซิงค์';
  return d.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SettingsView({
  settings,
  entries,
  syncStatus,
  lastSyncedAt,
  syncError,
  onUpdateSettings,
  onTestCloudSync,
  onPushCloudSync,
  onPullCloudSync,
  onExportJson,
  onImportJson,
  onLoadSampleData,
  onClearAllData,
}: SettingsViewProps) {
  const [showKey, setShowKey] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [importError, setImportError] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);

  const hasSheetUrl = settings.googleSheetWebhookUrl.trim().length > 0;
  const isBusy = syncStatus === 'syncing';

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      // Fallback: select via temporary textarea
      const ta = document.createElement('textarea');
      ta.value = GOOGLE_APPS_SCRIPT_CODE;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2500);
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed?.entries;
      if (!Array.isArray(list)) {
        throw new Error('รูปแบบไฟล์ JSON ไม่ถูกต้อง');
      }
      onImportJson(list as SlipEntry[]);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'ไม่สามารถนำเข้าไฟล์สำรองข้อมูลได้'
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="settings-view">
      {/* Cloud Auto-Sync: Google Sheets */}
      <section className="settings-card settings-card--cloud" aria-labelledby="cloud-sync-title">
        <div className="settings-card-head">
          {syncStatus === 'offline' ? (
            <CloudOff size={20} aria-hidden="true" />
          ) : (
            <Cloud size={20} aria-hidden="true" />
          )}
          <div className="settings-card-head-body">
            <div className="settings-title-row">
              <h2 id="cloud-sync-title">ซิงค์อัตโนมัติขึ้น Cloud (Google Sheets)</h2>
              <span className={`cloud-badge cloud-badge--${syncStatus}`}>
                {syncStatus === 'syncing'
                  ? 'กำลังซิงค์...'
                  : syncStatus === 'synced'
                    ? 'ซิงค์แล้ว'
                    : syncStatus === 'offline'
                      ? 'ออฟไลน์ (รอซิงค์)'
                      : syncStatus === 'error'
                        ? 'ซิงค์ผิดพลาด'
                        : hasSheetUrl
                          ? 'พร้อมซิงค์'
                          : 'ยังไม่เชื่อมต่อ'}
              </span>
            </div>
            <p className="settings-card-sub">
              บันทึกตาราง 5 คอลัมน์ + ชีตสรุปรายวัน/สัปดาห์/เดือน ขึ้น Google Sheets อัตโนมัติทุกครั้งที่มีการเพิ่ม แก้ไข หรือลบข้อมูล (ฟรี 100%)
            </p>
          </div>
        </div>

        <label className="form-field">
          <span>Google Apps Script Web App URL</span>
          <input
            type="url"
            value={settings.googleSheetWebhookUrl}
            onChange={(e) =>
              onUpdateSettings({ googleSheetWebhookUrl: e.target.value })
            }
            placeholder="https://script.google.com/macros/s/.../exec"
            autoComplete="off"
            spellCheck={false}
          />
        </label>

        <label className="form-field">
          <span>รหัสลับซิงค์ / Sync Token (ไม่บังคับ)</span>
          <div className="input-with-action">
            <input
              type={showToken ? 'text' : 'password'}
              value={settings.googleSheetSyncToken}
              onChange={(e) =>
                onUpdateSettings({ googleSheetSyncToken: e.target.value })
              }
              placeholder="เว้นว่างไว้หากไม่ได้ตั้ง SYNC_TOKEN ในสคริปต์"
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={showToken ? 'ซ่อนรหัสลับ' : 'แสดงรหัสลับ'}
              onClick={() => setShowToken((s) => !s)}
            >
              {showToken ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </div>
        </label>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={settings.autoSyncEnabled}
            onChange={(e) =>
              onUpdateSettings({ autoSyncEnabled: e.target.checked })
            }
          />
          <span>
            <strong>ซิงค์อัตโนมัติทันที</strong> เมื่อเพิ่ม/แก้ไข/ลบรายการ และซิงค์ย้อนหลังอัตโนมัติเมื่อกลับมาออนไลน์
          </span>
        </label>

        <p className="settings-hint">
          ซิงค์ล่าสุด: <strong>{formatSyncTimestamp(lastSyncedAt)}</strong>
        </p>

        {syncError ? <p className="error-text">{syncError}</p> : null}

        <div className="settings-btn-grid">
          <button
            type="button"
            className="btn btn--secondary"
            disabled={!hasSheetUrl || isBusy}
            onClick={() => void onTestCloudSync()}
          >
            {isBusy ? (
              <Loader2 size={16} className="spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={16} aria-hidden="true" />
            )}
            ทดสอบเชื่อมต่อ
          </button>

          <button
            type="button"
            className="btn btn--primary"
            disabled={!hasSheetUrl || isBusy}
            onClick={() => void onPushCloudSync()}
          >
            <CloudUpload size={16} aria-hidden="true" />
            ส่งขึ้น Sheet ตอนนี้
          </button>

          <button
            type="button"
            className="btn btn--secondary"
            disabled={!hasSheetUrl || isBusy}
            onClick={() => void onPullCloudSync()}
          >
            <CloudDownload size={16} aria-hidden="true" />
            ดึงข้อมูลจาก Sheet
          </button>

          {(() => {
            const pingHref = buildPingTestUrl(
              settings.googleSheetWebhookUrl,
              settings.googleSheetSyncToken
            );
            return pingHref ? (
              <a
                href={pingHref}
                target="_blank"
                rel="noreferrer"
                className="btn btn--ghost"
              >
                <ExternalLink size={16} aria-hidden="true" />
                เปิดลิงก์ทดสอบในแท็บใหม่
              </a>
            ) : null;
          })()}
        </div>

        <details className="setup-guide">
          <summary>วิธีเชื่อมต่อ Google Sheets (ทำครั้งเดียว ใช้เวลา 2 นาที)</summary>
          <ol className="setup-steps">
            <li>
              เปิด <a href="https://sheets.new" target="_blank" rel="noreferrer">Google Sheets ใหม่</a> แล้วตั้งชื่อไฟล์ (เช่น <code>สลิปบัญชีรายรับรายจ่าย</code>)
            </li>
            <li>
              ไปที่เมนู <strong>ส่วนขยาย (Extensions) → Apps Script</strong>
            </li>
            <li>
              ลบโค้ดเดิมทั้งหมด แล้วกดปุ่ม <strong>คัดลอกโค้ดด้านล่าง</strong> ไปวางแทน จากนั้นกด <strong>บันทึก (Ctrl+S)</strong>
            </li>
            <li>
              กดปุ่มสีน้ำเงิน <strong>ทำให้ใช้งานได้ (Deploy) → รายการใหม่ (New deployment)</strong> → เลือกประเภทเป็น <strong>เว็บแอป (Web app)</strong>
              <br />• ดำเนินการในฐานะ: <strong>ฉัน (Me)</strong>
              <br />• ผู้ที่มีสิทธิ์เข้าถึง: <strong>ทุกคน (Anyone)</strong>
              <br />→ กด <strong>ทำให้ใช้งานได้</strong> และอนุญาตสิทธิ์ Google
            </li>
            <li>
              คัดลอก <strong>URL เว็บแอป</strong> (ลงท้ายด้วย <code>/exec</code>) มาวางในช่องด้านบน แล้วกด <strong>ทดสอบเชื่อมต่อ</strong>
            </li>
          </ol>

          <div className="script-box-actions">
            <button
              type="button"
              className="btn btn--sm btn--primary"
              onClick={() => void handleCopyScript()}
            >
              {copiedScript ? (
                <>
                  <Check size={15} aria-hidden="true" />
                  คัดลอกโค้ด Apps Script แล้ว!
                </>
              ) : (
                <>
                  <Copy size={15} aria-hidden="true" />
                  คัดลอกโค้ด Google Apps Script
                </>
              )}
            </button>
          </div>

          <pre className="script-preview">
            <code>{GOOGLE_APPS_SCRIPT_CODE}</code>
          </pre>
        </details>
      </section>

      {/* Gemini AI Config */}
      <section className="settings-card" aria-labelledby="ai-settings-title">
        <div className="settings-card-head">
          <KeyRound size={20} aria-hidden="true" />
          <div>
            <h2 id="ai-settings-title">ตั้งค่า Gemini AI อ่านสลิปอัตโนมัติ</h2>
            <p className="settings-card-sub">
              API Key จะถูกเก็บไว้ในเครื่องของคุณ (localStorage) เท่านั้น ไม่ส่งผ่านเซิร์ฟเวอร์อื่น
            </p>
          </div>
        </div>

        <label className="form-field">
          <span>Gemini API Key</span>
          <div className="input-with-action">
            <input
              type={showKey ? 'text' : 'password'}
              value={settings.geminiApiKey}
              onChange={(e) => onUpdateSettings({ geminiApiKey: e.target.value })}
              placeholder="AIzaSy..."
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={showKey ? 'ซ่อน API Key' : 'แสดง API Key'}
              onClick={() => setShowKey((s) => !s)}
            >
              {showKey ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </div>
        </label>

        <label className="form-field">
          <span>โมเดล Gemini สำหรับอ่านสลิป</span>
          <select
            value={settings.geminiModel}
            onChange={(e) =>
              onUpdateSettings({ geminiModel: e.target.value as GeminiModelId })
            }
          >
            <option value="gemini-4-hydrogen">
              Gemini 4 Hydrogen (แนะนำ — รวดเร็วและแม่นยำสูง)
            </option>
            <option value="gemini-4-neon">
              Gemini 4 Neon (ความละเอียดสูงสุดสำหรับสลิปที่อ่านยาก)
            </option>
          </select>
        </label>

        <p className="settings-hint">
          ยังไม่มี API Key? สามารถขอรับได้ที่{' '}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
          >
            Google AI Studio
          </a>{' '}
          (หากเว้นว่างไว้ แอปจะทำงานในโหมดทดสอบให้ทดลองอัปโหลดและแก้ไขข้อมูลได้ทันที)
        </p>
      </section>

      {/* Appearance & Defaults */}
      <section className="settings-card" aria-labelledby="ui-settings-title">
        <div className="settings-card-head">
          <Sun size={20} aria-hidden="true" />
          <div>
            <h2 id="ui-settings-title">การแสดงผลและค่าเริ่มต้น</h2>
            <p className="settings-card-sub">ปรับธีมสว่าง/มืด และค่าเริ่มต้นเมื่อส่งสลิปใหม่</p>
          </div>
        </div>

        <div className="form-field">
          <span>ธีมแอป</span>
          <div className="segmented-control" role="group" aria-label="เลือกธีมแอป">
            {(
              [
                { value: 'system', label: 'ตามระบบ', icon: Monitor },
                { value: 'light', label: 'สว่าง', icon: Sun },
                { value: 'dark', label: 'มืด', icon: Moon },
              ] as Array<{ value: ThemePreference; label: string; icon: typeof Sun }>
            ).map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                className={`seg-btn ${settings.theme === value ? 'seg-btn--active' : ''}`}
                onClick={() => onUpdateSettings({ theme: value })}
              >
                <Icon size={14} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="form-field">
          <span>ประเภทรายการเริ่มต้น</span>
          <select
            value={settings.defaultTransactionMode}
            onChange={(e) =>
              onUpdateSettings({
                defaultTransactionMode: e.target
                  .value as AppSettings['defaultTransactionMode'],
              })
            }
          >
            <option value="auto">ให้ AI แยกอัตโนมัติ</option>
            <option value="expense">รายจ่าย</option>
            <option value="income">รายรับ</option>
          </select>
        </label>
      </section>

      {/* Data Management */}
      <section className="settings-card" aria-labelledby="data-settings-title">
        <div className="settings-card-head">
          <Database size={20} aria-hidden="true" />
          <div>
            <h2 id="data-settings-title">จัดการข้อมูลในเครื่อง ({entries.length} รายการ)</h2>
            <p className="settings-card-sub">
              สำรองข้อมูลเป็นไฟล์ JSON นำเข้าข้อมูลเดิม หรือล้างข้อมูลทั้งหมด
            </p>
          </div>
        </div>

        <input
          ref={importRef}
          type="file"
          accept="application/json"
          className="sr-only"
          onChange={handleImportFile}
        />

        {importError ? <p className="error-text">{importError}</p> : null}

        <div className="settings-btn-grid">
          <button type="button" className="btn btn--secondary" onClick={onExportJson}>
            <Download size={16} aria-hidden="true" />
            สำรองข้อมูล (JSON)
          </button>

          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => importRef.current?.click()}
          >
            <Upload size={16} aria-hidden="true" />
            นำเข้าข้อมูล (JSON)
          </button>

          <button
            type="button"
            className="btn btn--ghost"
            onClick={onLoadSampleData}
          >
            <RotateCcw size={16} aria-hidden="true" />
            โหลดข้อมูลตัวอย่าง
          </button>

          <button
            type="button"
            className="btn btn--danger"
            onClick={onClearAllData}
          >
            <Trash2 size={16} aria-hidden="true" />
            ล้างข้อมูลทั้งหมด
          </button>
        </div>
      </section>
    </div>
  );
}
