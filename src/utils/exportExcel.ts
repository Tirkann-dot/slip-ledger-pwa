import * as XLSX from 'xlsx';
import type { SlipEntry } from '../types/slip';
import {
  formatThaiDateNumeric,
  formatThaiMonth,
  formatThaiWeekRange,
  getTodayIsoDate,
  getWeekStartIso,
} from './format';

export interface ExportExcelOptions {
  entries: SlipEntry[];
  scopeLabel?: string;
}

function formatSummarySheet(
  sheet: XLSX.WorkSheet,
  rowCount: number,
  currencyCols: string[],
  widths: number[]
) {
  for (let r = 2; r <= rowCount + 1; r++) {
    for (const col of currencyCols) {
      const ref = `${col}${r}`;
      if (sheet[ref] && typeof sheet[ref].v === 'number') {
        sheet[ref].z = '#,##0.00';
      }
    }
  }
  sheet['!cols'] = widths.map((wch) => ({ wch }));
}

export function exportLedgerToExcel({
  entries,
  scopeLabel = 'ทั้งหมด',
}: ExportExcelOptions): string {
  const wb = XLSX.utils.book_new();

  // Sheet 1: รายการรายรับรายจ่าย (Exact 5 requested columns: ลำดับ, วันที่, เวลา, รายการ, จำนวนเงิน (บาท))
  const totalIncome = entries
    .filter((e) => e.type === 'income')
    .reduce((sum, e) => sum + e.amount, 0);
  const totalExpense = entries
    .filter((e) => e.type === 'expense')
    .reduce((sum, e) => sum + e.amount, 0);
  const netBalance = totalIncome - totalExpense;

  const mainRows = entries.map((entry, idx) => {
    const signedAmount = entry.type === 'income' ? entry.amount : -entry.amount;
    return {
      ลำดับ: idx + 1,
      วันที่: formatThaiDateNumeric(entry.date),
      เวลา: entry.time,
      รายการ: entry.recipient,
      'จำนวนเงิน (บาท)': signedAmount,
      ประเภท: entry.type === 'income' ? 'รายรับ' : 'รายจ่าย',
      ธนาคาร: entry.bankName ?? '-',
      หมายเหตุ: entry.memo ?? '',
    };
  });

  const mainSheet = XLSX.utils.json_to_sheet(mainRows);
  const summaryStartRow = mainRows.length + 3;

  XLSX.utils.sheet_add_aoa(
    mainSheet,
    [
      ['', '', '', 'รวมรายรับ (บาท)', totalIncome],
      ['', '', '', 'รวมรายจ่าย (บาท)', -totalExpense],
      ['', '', '', 'คงเหลือสุทธิ (บาท)', netBalance],
    ],
    { origin: `A${summaryStartRow}` }
  );

  const lastRowIdx = summaryStartRow + 2;
  for (let r = 2; r <= lastRowIdx; r++) {
    const cellRef = `E${r}`;
    if (mainSheet[cellRef] && typeof mainSheet[cellRef].v === 'number') {
      mainSheet[cellRef].z = '#,##0.00';
    }
  }

  mainSheet['!cols'] = [
    { wch: 8 },  // ลำดับ
    { wch: 13 }, // วันที่
    { wch: 9 },  // เวลา
    { wch: 32 }, // รายการ
    { wch: 18 }, // จำนวนเงิน (บาท)
    { wch: 11 }, // ประเภท
    { wch: 13 }, // ธนาคาร
    { wch: 24 }, // หมายเหตุ
  ];

  XLSX.utils.book_append_sheet(wb, mainSheet, 'รายการรายรับรายจ่าย');

  // Sheet 2: สรุปรายวัน
  const dayMap = new Map<string, { count: number; income: number; expense: number }>();
  const weekMap = new Map<string, { count: number; income: number; expense: number }>();
  const monthMap = new Map<string, { count: number; income: number; expense: number }>();

  for (const e of entries) {
    const dayKey = e.date;
    const weekKey = getWeekStartIso(e.date);
    const monthKey = e.date.slice(0, 7);

    for (const [map, key] of [
      [dayMap, dayKey],
      [weekMap, weekKey],
      [monthMap, monthKey],
    ] as const) {
      const cur = map.get(key) ?? { count: 0, income: 0, expense: 0 };
      cur.count += 1;
      if (e.type === 'income') cur.income += e.amount;
      else cur.expense += e.amount;
      map.set(key, cur);
    }
  }

  const dailyRows = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, stats]) => ({
      วันที่: formatThaiDateNumeric(date),
      จำนวนรายการ: stats.count,
      'รายรับรวม (บาท)': stats.income,
      'รายจ่ายรวม (บาท)': stats.expense,
      'คงเหลือสุทธิ (บาท)': stats.income - stats.expense,
    }));
  const dailySheet = XLSX.utils.json_to_sheet(dailyRows);
  formatSummarySheet(dailySheet, dailyRows.length, ['C', 'D', 'E'], [15, 14, 18, 18, 20]);
  XLSX.utils.book_append_sheet(wb, dailySheet, 'สรุปรายวัน');

  // Sheet 3: สรุปรายสัปดาห์
  const weeklyRows = Array.from(weekMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, stats]) => ({
      ช่วงสัปดาห์: formatThaiWeekRange(weekStart, true),
      จำนวนรายการ: stats.count,
      'รายรับรวม (บาท)': stats.income,
      'รายจ่ายรวม (บาท)': stats.expense,
      'คงเหลือสุทธิ (บาท)': stats.income - stats.expense,
    }));
  const weeklySheet = XLSX.utils.json_to_sheet(weeklyRows);
  formatSummarySheet(weeklySheet, weeklyRows.length, ['C', 'D', 'E'], [28, 14, 18, 18, 20]);
  XLSX.utils.book_append_sheet(wb, weeklySheet, 'สรุปรายสัปดาห์');

  // Sheet 4: สรุปรายเดือน
  const monthlyRows = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([ym, stats]) => ({
      เดือน: formatThaiMonth(ym, true),
      จำนวนรายการ: stats.count,
      'รายรับรวม (บาท)': stats.income,
      'รายจ่ายรวม (บาท)': stats.expense,
      'คงเหลือสุทธิ (บาท)': stats.income - stats.expense,
    }));
  const monthlySheet = XLSX.utils.json_to_sheet(monthlyRows);
  formatSummarySheet(monthlySheet, monthlyRows.length, ['C', 'D', 'E'], [20, 14, 18, 18, 20]);
  XLSX.utils.book_append_sheet(wb, monthlySheet, 'สรุปรายเดือน');

  const safeScope = scopeLabel.replace(/[^\p{L}\p{N}_-]+/gu, '-');
  const filename = `slip-ledger-${getTodayIsoDate()}-${safeScope}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}
