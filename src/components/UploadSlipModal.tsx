import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  Camera,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { createDemoSlipFile } from '../data/sampleSlips';
import {
  extractSlipDemoMode,
  extractSlipWithGemini,
} from '../services/geminiSlipParser';
import type {
  AppSettings,
  ParsedSlipDraft,
  SlipEntry,
  TransactionType,
} from '../types/slip';
import { getCurrentTimeHHMM, getTodayIsoDate } from '../utils/format';
import { prepareSlipImage } from '../utils/imageHash';
import { ModalDialog } from './ModalDialog';

interface UploadSlipModalProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onCommitSlips: (items: Array<{ entry: SlipEntry; previewUrl: string }>) => void;
  onOpenSettings: () => void;
}

export function UploadSlipModal({
  open,
  settings,
  onClose,
  onCommitSlips,
  onOpenSettings,
}: UploadSlipModalProps) {
  const [defaultType, setDefaultType] = useState<'auto' | TransactionType>(
    settings.defaultTransactionMode
  );
  const [drafts, setDrafts] = useState<ParsedSlipDraft[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setDefaultType(settings.defaultTransactionMode);
    } else {
      setDrafts([]);
      setIsDragging(false);
    }
  }, [open, settings.defaultTransactionMode]);

  const hasApiKey = settings.geminiApiKey.trim().length > 0;

  const processFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileArray.length === 0) return;

    const placeholders: ParsedSlipDraft[] = fileArray.map((file, idx) => ({
      tempId: `draft-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      fileName: file.name,
      previewUrl: '',
      date: getTodayIsoDate(),
      time: getCurrentTimeHHMM(),
      recipient: '',
      amount: 0,
      type: defaultType === 'income' ? 'income' : 'expense',
      source: hasApiKey ? 'gemini' : 'demo',
      status: 'parsing',
    }));

    setDrafts((prev) => [...prev, ...placeholders]);

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];
      const tempId = placeholders[i].tempId;

      try {
        const prepared = await prepareSlipImage(file);

        const extracted = hasApiKey
          ? await extractSlipWithGemini({
              apiKey: settings.geminiApiKey,
              model: settings.geminiModel,
              base64Data: prepared.aiBase64,
              mimeType: prepared.aiMimeType,
              defaultType,
            })
          : await extractSlipDemoMode({
              seedHex: prepared.imageHash,
              fileName: file.name,
              defaultType,
            });

        setDrafts((prev) =>
          prev.map((item) => {
            if (item.tempId !== tempId) return item;
            return {
              ...item,
              previewUrl: prepared.thumbnailDataUrl,
              date: extracted.date,
              time: extracted.time,
              recipient: extracted.recipient,
              sender: extracted.sender,
              amount: extracted.amount,
              type: extracted.type,
              bankName: extracted.bankName,
              memo: extracted.memo,
              source: extracted.source,
              confidence: extracted.confidence,
              status: 'ready' as const,
            };
          })
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'ไม่สามารถอ่านข้อมูลจากสลิปนี้ได้';
        setDrafts((prev) =>
          prev.map((item) =>
            item.tempId === tempId
              ? {
                  ...item,
                  status: 'error',
                  errorMessage: message,
                }
              : item
          )
        );
      }
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void processFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const handleSimulateDemo = async () => {
    const file = await createDemoSlipFile();
    await processFiles([file]);
  };

  const updateDraftField = <K extends keyof ParsedSlipDraft>(
    tempId: string,
    key: K,
    value: ParsedSlipDraft[K]
  ) => {
    setDrafts((prev) =>
      prev.map((d) => (d.tempId === tempId ? { ...d, [key]: value } : d))
    );
  };

  const removeDraft = (tempId: string) => {
    setDrafts((prev) => prev.filter((d) => d.tempId !== tempId));
  };

  const isParsingAny = drafts.some((d) => d.status === 'parsing');
  const saveableDrafts = drafts.filter(
    (d) => d.status === 'ready' && d.recipient.trim().length > 0 && d.amount > 0
  );

  const handleSaveAll = () => {
    if (saveableDrafts.length === 0) return;
    const nowIso = new Date().toISOString();
    const payload = saveableDrafts.map((d, idx) => ({
      entry: {
        id: `slip-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        date: d.date,
        time: d.time,
        recipient: d.recipient.trim(),
        sender: d.sender,
        amount: Math.round(Math.abs(d.amount) * 100) / 100,
        type: d.type,
        bankName: d.bankName?.trim() || undefined,
        memo: d.memo?.trim() || undefined,
        hasImage: Boolean(d.previewUrl),
        source: d.source,
        confidence: d.confidence,
        createdAt: new Date(Date.parse(nowIso) + idx).toISOString(),
      } satisfies SlipEntry,
      previewUrl: d.previewUrl,
    }));

    onCommitSlips(payload);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="ส่งสลิปโอนเงินเข้าตาราง"
      subtitle={
        hasApiKey
          ? `เชื่อมต่อ Gemini AI (${settings.geminiModel}) พร้อมอ่านสลิปอัตโนมัติ`
          : 'โหมดทดสอบ (ยังไม่ได้ใส่ Gemini API Key) — อัปโหลดรูปเพื่อทดลองและแก้ไขข้อมูลได้ทันที'
      }
      size="lg"
      closeOnBackdrop={drafts.length === 0}
    >
      <div className="upload-modal-content">
        {!hasApiKey ? (
          <div className="inline-alert inline-alert--info">
            <Sparkles size={18} aria-hidden="true" />
            <div className="inline-alert-body">
              <strong>ต้องการให้ AI อ่านข้อความจากสลิปจริงอัตโนมัติ?</strong>
              <p>
                ใส่ Gemini API Key ในหน้าตั้งค่าเพื่อให้ระบบอ่านสลิปทุกธนาคารไทยแม่นยำสูง หรือกดทดสอบด้านล่างก่อนได้ทันที
              </p>
            </div>
            <button
              type="button"
              className="btn btn--sm btn--secondary"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
            >
              ตั้งค่า Key
            </button>
          </div>
        ) : null}

        {/* Default Type selector */}
        <section className="upload-config-card" aria-label="กำหนดประเภทรายการเริ่มต้น">
          <div className="form-field">
            <span>ประเภทรายการเริ่มต้น</span>
            <div className="segmented-control segmented-control--compact" role="group">
              <button
                type="button"
                className={`seg-btn ${defaultType === 'auto' ? 'seg-btn--active' : ''}`}
                onClick={() => setDefaultType('auto')}
              >
                ให้ AI แยกอัตโนมัติ
              </button>
              <button
                type="button"
                className={`seg-btn ${
                  defaultType === 'expense' ? 'seg-btn--expense-active' : ''
                }`}
                onClick={() => setDefaultType('expense')}
              >
                รายจ่าย
              </button>
              <button
                type="button"
                className={`seg-btn ${
                  defaultType === 'income' ? 'seg-btn--income-active' : ''
                }`}
                onClick={() => setDefaultType('income')}
              >
                รายรับ
              </button>
            </div>
          </div>
        </section>

        {/* Dropzone & Mobile Upload Triggers */}
        <div
          className={`dropzone ${isDragging ? 'dropzone--active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={handleFileChange}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={handleFileChange}
          />

          <Upload size={28} className="dropzone-icon" aria-hidden="true" />
          <p className="dropzone-title">เลือกรูปสลิป (เลือกพร้อมกันหลายใบได้)</p>
          <p className="dropzone-hint">
            รองรับ K PLUS, SCB, Krungthai NEXT, BBL, TrueMoney, PromptPay (JPG / PNG / WebP)
          </p>

          <div className="dropzone-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={16} aria-hidden="true" />
              เลือกรูปสลิป
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => cameraInputRef.current?.click()}
            >
              <Camera size={16} aria-hidden="true" />
              ถ่ายรูปสลิป
            </button>
          </div>

          <div className="demo-trigger-row">
            <span className="demo-trigger-label">
              <FlaskConical size={14} aria-hidden="true" /> ทดสอบทันที:
            </span>
            <button
              type="button"
              className="btn btn--xs btn--ghost"
              onClick={() => void handleSimulateDemo()}
            >
              + ส่งสลิปทดสอบ
            </button>
          </div>
        </div>

        {/* Parsed Drafts Queue */}
        {drafts.length > 0 ? (
          <div className="draft-list">
            <div className="draft-list-header">
              <h2>รายการที่สแกนได้ ({drafts.length} ใบ)</h2>
            </div>

            {drafts.map((draft, index) => (
              <article key={draft.tempId} className="draft-card">
                <div className="draft-card-top">
                  <div className="draft-thumb-box">
                    {draft.previewUrl ? (
                      <img
                        src={draft.previewUrl}
                        alt={`ตัวอย่างสลิป ${draft.fileName}`}
                        className="draft-thumb-img"
                      />
                    ) : (
                      <Loader2 size={20} className="spin" aria-hidden="true" />
                    )}
                  </div>

                  <div className="draft-head-info">
                    <div className="draft-title-row">
                      <span className="draft-index">#{index + 1}</span>
                      <span className="draft-filename">{draft.fileName}</span>
                      {draft.status === 'parsing' ? (
                        <span className="status-chip status-chip--loading">
                          <Loader2 size={12} className="spin" aria-hidden="true" />
                          กำลังอ่านสลิป...
                        </span>
                      ) : draft.status === 'error' ? (
                        <span className="status-chip status-chip--error">อ่านไม่สำเร็จ</span>
                      ) : (
                        <span className="status-chip status-chip--ok">
                          <CheckCircle2 size={12} aria-hidden="true" />
                          {draft.source === 'gemini' ? 'Gemini AI' : 'โหมดทดสอบ'}
                        </span>
                      )}
                    </div>

                    {draft.status === 'error' ? (
                      <p className="error-text">{draft.errorMessage}</p>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    className="icon-button row-action-btn row-action-btn--danger"
                    aria-label={`ลบสลิป ${draft.fileName} ออกจากคิว`}
                    onClick={() => removeDraft(draft.tempId)}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>

                {draft.status === 'ready' ? (
                  <div className="draft-fields">
                    <div className="draft-fields-row">
                      <label className="form-field">
                        <span>ประเภท</span>
                        <select
                          value={draft.type}
                          onChange={(e) =>
                            updateDraftField(
                              draft.tempId,
                              'type',
                              e.target.value as TransactionType
                            )
                          }
                        >
                          <option value="expense">รายจ่าย (-)</option>
                          <option value="income">รายรับ (+)</option>
                        </select>
                      </label>

                      <label className="form-field">
                        <span>วันที่</span>
                        <input
                          type="date"
                          value={draft.date}
                          onChange={(e) =>
                            updateDraftField(draft.tempId, 'date', e.target.value)
                          }
                        />
                      </label>

                      <label className="form-field">
                        <span>เวลา</span>
                        <input
                          type="time"
                          value={draft.time}
                          onChange={(e) =>
                            updateDraftField(draft.tempId, 'time', e.target.value)
                          }
                        />
                      </label>
                    </div>

                    <div className="draft-fields-row draft-fields-row--main">
                      <label className="form-field form-field--grow">
                        <span>รายการ</span>
                        <input
                          type="text"
                          value={draft.recipient}
                          onChange={(e) =>
                            updateDraftField(draft.tempId, 'recipient', e.target.value)
                          }
                          placeholder="ชื่อรายการ / ร้านค้า / ผู้รับเงิน"
                        />
                      </label>

                      <label className="form-field">
                        <span>จำนวนเงิน (บาท)</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min="0"
                          value={draft.amount}
                          onChange={(e) =>
                            updateDraftField(
                              draft.tempId,
                              'amount',
                              Math.abs(Number(e.target.value) || 0)
                            )
                          }
                        />
                      </label>

                      <label className="form-field">
                        <span>ธนาคาร</span>
                        <input
                          type="text"
                          value={draft.bankName ?? ''}
                          onChange={(e) =>
                            updateDraftField(draft.tempId, 'bankName', e.target.value)
                          }
                          placeholder="KBank / SCB"
                        />
                      </label>
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        ) : null}

        <div className="modal-actions modal-actions--sticky">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            ปิด
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={isParsingAny || saveableDrafts.length === 0}
            onClick={handleSaveAll}
          >
            {isParsingAny ? (
              <>
                <Loader2 size={16} className="spin" aria-hidden="true" />
                กำลังประมวลผล...
              </>
            ) : (
              <>บันทึกลงตาราง ({saveableDrafts.length} รายการ)</>
            )}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
