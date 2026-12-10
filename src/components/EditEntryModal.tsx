import { useEffect, useState, type FormEvent } from 'react';
import type { SlipEntry, TransactionType } from '../types/slip';
import { getCurrentTimeHHMM, getTodayIsoDate } from '../utils/format';
import { ModalDialog } from './ModalDialog';

interface EditEntryModalProps {
  open: boolean;
  entry: SlipEntry | null;
  onClose: () => void;
  onSave: (entry: SlipEntry) => void;
}

export function EditEntryModal({
  open,
  entry,
  onClose,
  onSave,
}: EditEntryModalProps) {
  const [date, setDate] = useState(getTodayIsoDate());
  const [time, setTime] = useState(getCurrentTimeHHMM());
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [bankName, setBankName] = useState('');
  const [memo, setMemo] = useState('');

  useEffect(() => {
    if (!open) return;
    if (entry) {
      setDate(entry.date);
      setTime(entry.time);
      setRecipient(entry.recipient);
      setAmount(String(entry.amount));
      setType(entry.type);
      setBankName(entry.bankName ?? '');
      setMemo(entry.memo ?? '');
    } else {
      setDate(getTodayIsoDate());
      setTime(getCurrentTimeHHMM());
      setRecipient('');
      setAmount('');
      setType('expense');
      setBankName('');
      setMemo('');
    }
  }, [open, entry]);

  const parsedAmount = Math.abs(Number(amount) || 0);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!recipient.trim() || parsedAmount <= 0) return;

    const saved: SlipEntry = {
      id: entry?.id ?? `slip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date,
      time,
      recipient: recipient.trim(),
      amount: Math.round(parsedAmount * 100) / 100,
      type,
      bankName: bankName.trim() || undefined,
      memo: memo.trim() || undefined,
      hasImage: entry?.hasImage,
      source: entry?.source ?? 'manual',
      confidence: entry?.confidence,
      createdAt: entry?.createdAt ?? new Date().toISOString(),
    };
    onSave(saved);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={entry ? 'แก้ไขรายการสลิป' : 'เพิ่มรายการรายรับ-รายจ่าย'}
      subtitle="ตรวจสอบหรือปรับแก้รายละเอียดให้ตรงกับสลิปจริง"
      size="md"
    >
      <form className="entry-form" onSubmit={handleSubmit}>
        <div className="segmented-control" role="group" aria-label="ประเภทรายการ">
          <button
            type="button"
            className={`seg-btn ${type === 'expense' ? 'seg-btn--expense-active' : ''}`}
            onClick={() => setType('expense')}
          >
            รายจ่าย
          </button>
          <button
            type="button"
            className={`seg-btn ${type === 'income' ? 'seg-btn--income-active' : ''}`}
            onClick={() => setType('income')}
          >
            รายรับ
          </button>
        </div>

        <div className="form-grid">
          <label className="form-field">
            <span>วันที่</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </label>

          <label className="form-field">
            <span>เวลา</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              required
            />
          </label>
        </div>

        <label className="form-field">
          <span>รายการ</span>
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="เช่น 7-Eleven, Cafe Amazon, ค่าอาหาร, เงินเดือน"
            required
          />
        </label>

        <div className="form-grid">
          <label className="form-field">
            <span>จำนวนเงิน (บาท)</span>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              required
            />
          </label>

          <label className="form-field">
            <span>ธนาคาร / ช่องทาง</span>
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="เช่น KBank, SCB, TrueMoney"
            />
          </label>
        </div>

        <label className="form-field">
          <span>หมายเหตุ (ไม่บังคับ)</span>
          <input
            type="text"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="รายละเอียดเพิ่มเติม"
          />
        </label>

        <div className="modal-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            ยกเลิก
          </button>
          <button type="submit" className="btn btn--primary">
            {entry ? 'บันทึกการแก้ไข' : 'บันทึกรายการ'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
