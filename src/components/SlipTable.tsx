import { useId } from 'react';
import {
  ArrowDownUp,
  ArrowUpDown,
  Image as ImageIcon,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { SlipEntry, SortDirection, SortField } from '../types/slip';
import { formatBaht, formatThaiDateShort } from '../utils/format';

interface SlipTableProps {
  entries: SlipEntry[];
  sortField: SortField;
  sortDirection: SortDirection;
  onSortChange: (field: SortField) => void;
  viewMode: 'auto' | 'table' | 'cards';
  onEdit: (entry: SlipEntry) => void;
  onDelete: (entry: SlipEntry) => void;
  onPreviewImage: (entry: SlipEntry) => void;
}

export function SlipTable({
  entries,
  sortField,
  sortDirection,
  onSortChange,
  viewMode,
  onEdit,
  onDelete,
  onPreviewImage,
}: SlipTableProps) {
  const captionId = useId();

  const totalIncome = entries
    .filter((e) => e.type === 'income')
    .reduce((acc, e) => acc + e.amount, 0);
  const totalExpense = entries
    .filter((e) => e.type === 'expense')
    .reduce((acc, e) => acc + e.amount, 0);
  const netBalance = totalIncome - totalExpense;

  const getAriaSort = (field: SortField): 'ascending' | 'descending' | 'none' => {
    if (sortField !== field) return 'none';
    return sortDirection === 'asc' ? 'ascending' : 'descending';
  };

  if (entries.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-state-title">ยังไม่มีรายการที่ตรงกับเงื่อนไข</p>
        <p className="empty-state-desc">
          กดปุ่ม <strong>ส่งสลิป</strong> ด้านล่างเพื่อสแกนสลิปโอนเงินอัตโนมัติ หรือเพิ่มรายการด้วยตนเอง
        </p>
      </div>
    );
  }

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className={`table-wrapper table-wrapper--${viewMode}`}
    >
      <table className="slip-table">
        <caption id={captionId} className="sr-only">
          ตารางรายการรายรับและรายจ่ายจากสลิป จำนวน {entries.length} รายการ
        </caption>
        <thead>
          <tr>
            <th scope="col" className="col-seq">
              ลำดับ
            </th>
            <th scope="col" className="col-date" aria-sort={getAriaSort('dateTime')}>
              <button
                type="button"
                className="sort-btn"
                onClick={() => onSortChange('dateTime')}
              >
                <span>วันที่</span>
                {sortField === 'dateTime' ? (
                  <ArrowDownUp size={13} aria-hidden="true" />
                ) : (
                  <ArrowUpDown size={13} aria-hidden="true" />
                )}
              </button>
            </th>
            <th scope="col" className="col-time">
              เวลา
            </th>
            <th
              scope="col"
              className="col-recipient"
              aria-sort={getAriaSort('recipient')}
            >
              <button
                type="button"
                className="sort-btn"
                onClick={() => onSortChange('recipient')}
              >
                <span>รายการ</span>
                {sortField === 'recipient' ? (
                  <ArrowDownUp size={13} aria-hidden="true" />
                ) : (
                  <ArrowUpDown size={13} aria-hidden="true" />
                )}
              </button>
            </th>
            <th
              scope="col"
              className="col-amount"
              aria-sort={getAriaSort('amount')}
            >
              <button
                type="button"
                className="sort-btn sort-btn--right"
                onClick={() => onSortChange('amount')}
              >
                <span>จำนวนเงิน (บาท)</span>
                {sortField === 'amount' ? (
                  <ArrowDownUp size={13} aria-hidden="true" />
                ) : (
                  <ArrowUpDown size={13} aria-hidden="true" />
                )}
              </button>
            </th>
            <th scope="col" className="col-actions">
              จัดการ
            </th>
          </tr>
        </thead>

        <tbody>
          {entries.map((entry, idx) => {
            const isIncome = entry.type === 'income';
            return (
              <tr key={entry.id} className="slip-row">
                <th scope="row" className="col-seq" data-label="ลำดับ">
                  <span className="seq-badge">{idx + 1}</span>
                </th>
                <td className="col-date" data-label="วันที่">
                  <span className="mono-cell">{formatThaiDateShort(entry.date)}</span>
                </td>
                <td className="col-time" data-label="เวลา">
                  <span className="mono-cell">{entry.time}</span>
                </td>
                <td className="col-recipient" data-label="รายการ">
                  <div className="recipient-cell">
                    <div className="recipient-top">
                      <span className="recipient-name">{entry.recipient}</span>
                      <span
                        className={`type-pill ${
                          isIncome ? 'type-pill--income' : 'type-pill--expense'
                        }`}
                      >
                        {isIncome ? 'รายรับ' : 'รายจ่าย'}
                      </span>
                      {entry.bankName ? (
                        <span className="bank-pill">{entry.bankName}</span>
                      ) : null}
                    </div>
                    {entry.memo ? (
                      <div className="recipient-meta">
                        <span className="memo-text">{entry.memo}</span>
                      </div>
                    ) : null}
                  </div>
                </td>
                <td className="col-amount" data-label="จำนวนเงิน (บาท)">
                  <span
                    className={`amount-val ${
                      isIncome ? 'amount-val--income' : 'amount-val--expense'
                    }`}
                  >
                    {isIncome ? '+' : '-'}
                    {formatBaht(entry.amount)}
                  </span>
                </td>
                <td className="col-actions" data-label="จัดการ">
                  <div className="row-actions">
                    {entry.hasImage ? (
                      <button
                        type="button"
                        className="icon-button row-action-btn"
                        aria-label={`ดูรูปสลิปของ ${entry.recipient}`}
                        onClick={() => onPreviewImage(entry)}
                      >
                        <ImageIcon size={16} aria-hidden="true" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="icon-button row-action-btn"
                      aria-label={`แก้ไขรายการ ${entry.recipient}`}
                      onClick={() => onEdit(entry)}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-button row-action-btn row-action-btn--danger"
                      aria-label={`ลบรายการ ${entry.recipient}`}
                      onClick={() => onDelete(entry)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>

        <tfoot>
          <tr className="summary-foot-row">
            <td colSpan={4} className="summary-foot-label">
              สรุปตามตัวกรอง ({entries.length} รายการ) • รายรับ{' '}
              <strong className="text-income">+{formatBaht(totalIncome)}</strong> •
              รายจ่าย{' '}
              <strong className="text-expense">-{formatBaht(totalExpense)}</strong>
            </td>
            <td className="col-amount summary-foot-net">
              <span
                className={
                  netBalance >= 0
                    ? 'amount-val amount-val--income'
                    : 'amount-val amount-val--expense'
                }
              >
                {netBalance >= 0 ? '+' : '-'}
                {formatBaht(Math.abs(netBalance))}
              </span>
            </td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
