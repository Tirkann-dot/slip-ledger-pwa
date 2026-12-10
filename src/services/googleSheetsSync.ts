import type { SlipEntry } from '../types/slip';
import {
  formatThaiDateNumeric,
  formatThaiMonth,
  formatThaiWeekRange,
  getWeekStartIso,
} from '../utils/format';

export interface SyncPingResult {
  ok: boolean;
  sheetName?: string;
  message?: string;
  error?: string;
}

export interface SyncPushResult {
  ok: boolean;
  count?: number;
  updatedAt?: string;
  error?: string;
}

export interface SyncPullResult {
  ok: boolean;
  entries?: SlipEntry[];
  updatedAt?: string;
  error?: string;
}

/**
 * Validates and normalizes a Google Apps Script Web App URL.
 * Automatically strips multi-account `/u/1/` segments that break browser CORS redirects.
 */
export function normalizeWebhookUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) {
    throw new Error('กรุณากรอก Google Apps Script Web App URL');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(
      'รูปแบบ URL ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https://script.google.com/macros/s/.../exec)'
    );
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('URL ต้องเป็น https:// เท่านั้น');
  }

  if (parsed.hostname === 'docs.google.com') {
    throw new Error(
      'นี่คือลิงก์ของไฟล์ Google Sheets ไม่ใช่ลิงก์ Web App กรุณาไปที่ ส่วนขยาย → Apps Script → Deploy เป็นเว็บแอป แล้วนำลิงก์ที่ลงท้ายด้วย /exec มาวางแทน'
    );
  }

  if (parsed.pathname.endsWith('/edit') || parsed.pathname.includes('/home/projects/')) {
    throw new Error(
      'นี่คือลิงก์หน้าแก้ไขโค้ด Apps Script กรุณากดปุ่ม "ทำให้ใช้งานได้ (Deploy) → รายการใหม่ → เว็บแอป" แล้วคัดลอกลิงก์ที่ลงท้ายด้วย /exec'
    );
  }

  if (parsed.pathname.endsWith('/dev')) {
    throw new Error(
      'ลิงก์ที่ลงท้ายด้วย /dev เป็นลิงก์ทดสอบภายใน ไม่รองรับการซิงค์จากแอป กรุณาใช้ลิงก์ Web App ที่ลงท้ายด้วย /exec'
    );
  }

  // Strip Chrome multi-account path `/macros/u/1/s/` -> `/macros/s/` to avoid CORS failure
  if (parsed.hostname === 'script.google.com') {
    parsed.pathname = parsed.pathname.replace(/\/macros\/u\/\d+\/s\//, '/macros/s/');
  }

  return parsed.toString();
}

export function buildPingTestUrl(webhookUrl: string, syncToken: string): string | null {
  try {
    const baseUrl = normalizeWebhookUrl(webhookUrl);
    const url = new URL(baseUrl);
    url.searchParams.set('action', 'ping');
    if (syncToken.trim()) {
      url.searchParams.set('token', syncToken.trim());
    }
    return url.toString();
  } catch {
    return null;
  }
}

async function fetchAppsScriptJson<T>(
  url: string,
  init: RequestInit
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      mode: 'cors',
      credentials: 'omit',
      redirect: 'follow',
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (/failed to fetch|networkerror|load failed/i.test(rawMsg)) {
      throw new Error(
        'ไม่สามารถเชื่อมต่อ Google Apps Script ได้ (Failed to fetch / CORS ถูกบล็อก) — กรุณาตรวจสอบ 3 ข้อ: ' +
          '1) ตอน Deploy ตั้งค่า "ผู้ที่มีสิทธิ์เข้าถึง (Who has access)" เป็น "ทุกคน (Anyone)" แล้วหรือยัง ' +
          '2) กดบันทึกโค้ด (Ctrl+S) ก่อนสร้าง New deployment แล้วหรือยัง ' +
          '3) ลองกดปุ่ม "เปิดลิงก์ทดสอบในแท็บใหม่" ด้านล่างเพื่อดูข้อความจริงจาก Google'
      );
    }
    throw err;
  }

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Google Apps Script ตอบกลับผิดพลาด`);
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    if (/<html/i.test(text) && /accounts\.google\.com|ServiceLogin/i.test(text)) {
      throw new Error(
        'Google ขอให้ล็อกอิน — กรุณาแก้สิทธิ์การ Deploy เป็น "ผู้ที่มีสิทธิ์เข้าถึง: ทุกคน (Anyone)" แล้วสร้าง New deployment'
      );
    }
    throw new Error(
      'คำตอบจาก Google Apps Script ไม่ใช่ JSON — กรุณาตรวจสอบว่าวางโค้ด Code.gs ครบถ้วน กดบันทึก แล้ว Deploy เวอร์ชันใหม่แล้ว'
    );
  }
}

export async function testGoogleSheetsConnection(
  webhookUrl: string,
  syncToken: string
): Promise<SyncPingResult> {
  const baseUrl = normalizeWebhookUrl(webhookUrl);
  const url = new URL(baseUrl);
  url.searchParams.set('action', 'ping');
  if (syncToken.trim()) {
    url.searchParams.set('token', syncToken.trim());
  }

  const data = await fetchAppsScriptJson<SyncPingResult>(url.toString(), {
    method: 'GET',
  });
  if (!data.ok) {
    throw new Error(data.error || 'เชื่อมต่อไม่สำเร็จ กรุณาตรวจสอบ Token หรือสิทธิ์การเผยแพร่');
  }
  return data;
}

export async function pullEntriesFromGoogleSheets(
  webhookUrl: string,
  syncToken: string
): Promise<SyncPullResult> {
  const baseUrl = normalizeWebhookUrl(webhookUrl);
  const url = new URL(baseUrl);
  url.searchParams.set('action', 'pull');
  if (syncToken.trim()) {
    url.searchParams.set('token', syncToken.trim());
  }

  const data = await fetchAppsScriptJson<SyncPullResult>(url.toString(), {
    method: 'GET',
  });
  if (!data.ok) {
    throw new Error(data.error || 'ไม่สามารถอ่านข้อมูลจาก Google Sheets ได้');
  }
  return {
    ok: true,
    entries: Array.isArray(data.entries) ? data.entries : [],
    updatedAt: data.updatedAt,
  };
}

/**
 * Pushes entries and precomputed daily/weekly/monthly summary rows to Google Sheets
 * using text/plain Content-Type to avoid CORS preflight rejection on Google Apps Script.
 */
export async function pushEntriesToGoogleSheets(
  webhookUrl: string,
  syncToken: string,
  entries: SlipEntry[]
): Promise<SyncPushResult> {
  const baseUrl = normalizeWebhookUrl(webhookUrl);

  const sorted = [...entries].sort((a, b) =>
    `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`)
  );

  const dayMap = new Map<string, { count: number; income: number; expense: number }>();
  const weekMap = new Map<string, { count: number; income: number; expense: number }>();
  const monthMap = new Map<string, { count: number; income: number; expense: number }>();

  for (const e of sorted) {
    const keys = [
      [dayMap, e.date],
      [weekMap, getWeekStartIso(e.date)],
      [monthMap, e.date.slice(0, 7)],
    ] as const;
    for (const [map, key] of keys) {
      const cur = map.get(key) ?? { count: 0, income: 0, expense: 0 };
      cur.count += 1;
      if (e.type === 'income') cur.income += e.amount;
      else cur.expense += e.amount;
      map.set(key, cur);
    }
  }

  const payload = {
    action: 'sync',
    token: syncToken.trim(),
    entries: sorted,
    rows: sorted.map((e, idx) => [
      idx + 1,
      formatThaiDateNumeric(e.date),
      e.time,
      e.recipient,
      e.type === 'income' ? e.amount : -e.amount,
      e.type === 'income' ? 'รายรับ' : 'รายจ่าย',
      e.bankName ?? '-',
      e.memo ?? '',
    ]),
    dailyRows: Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([d, s]) => [
        formatThaiDateNumeric(d),
        s.count,
        s.income,
        s.expense,
        s.income - s.expense,
      ]),
    weeklyRows: Array.from(weekMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([w, s]) => [
        formatThaiWeekRange(w, true),
        s.count,
        s.income,
        s.expense,
        s.income - s.expense,
      ]),
    monthlyRows: Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([m, s]) => [
        formatThaiMonth(m, true),
        s.count,
        s.income,
        s.expense,
        s.income - s.expense,
      ]),
  };

  const data = await fetchAppsScriptJson<SyncPushResult>(baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (!data.ok) {
    throw new Error(data.error || 'บันทึกขึ้น Google Sheets ไม่สำเร็จ');
  }
  return data;
}

export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * สลิปบัญชี (SlipLedger PWA) — Google Sheets Auto-Sync Backend
 * วิธีติดตั้ง:
 * 1. เปิด Google Sheets ใหม่ -> เมนู ส่วนขยาย (Extensions) -> Apps Script
 * 2. ลบโค้ดเดิมทั้งหมด แล้ววางโค้ดนี้แทน จากนั้นกด บันทึก (Ctrl+S)
 * 3. กดปุ่ม ทำให้ใช้งานได้ (Deploy) -> รายการใหม่ (New deployment)
 * 4. เลือกประเภท: เว็บแอป (Web app)
 *    - ดำเนินการในฐานะ: ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง: ทุกคน (Anyone)  <-- สำคัญมาก! ต้องเลือก "ทุกคน"
 * 5. คัดลอก URL เว็บแอป (ลงท้ายด้วย /exec) ไปวางในหน้า ตั้งค่า ของแอปสลิปบัญชี
 */

// (ไม่บังคับ) กำหนดรหัสลับให้ตรงกับช่อง "รหัสลับซิงค์" ในแอป เพื่อป้องกันผู้อื่นเขียนข้อมูล
const SYNC_TOKEN = '';

const SHEET_MAIN = 'รายการรายรับรายจ่าย';
const SHEET_DAILY = 'สรุปรายวัน';
const SHEET_WEEKLY = 'สรุปรายสัปดาห์';
const SHEET_MONTHLY = 'สรุปรายเดือน';
const SHEET_META = '_sync_data';

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function checkToken(incomingToken) {
  if (!SYNC_TOKEN) return true;
  return String(incomingToken || '').trim() === SYNC_TOKEN;
}

function getOrCreateSheet(ss, name, hidden) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (hidden && !sheet.isSheetHidden()) {
    sheet.hideSheet();
  }
  return sheet;
}

function writeStyledTable(sheet, headers, rows, currencyCols) {
  sheet.clear();
  sheet.getRange(1, 1, 1, headers.length)
    .setValues([headers])
    .setBackground('#0f766e')
    .setFontColor('#ffffff')
    .setFontWeight('bold');
  sheet.setFrozenRows(1);

  if (rows && rows.length > 0) {
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
    for (let i = 0; i < currencyCols.length; i++) {
      sheet.getRange(2, currencyCols[i], rows.length, 1).setNumberFormat('#,##0.00');
    }
  }
  sheet.autoResizeColumns(1, headers.length);
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (!checkToken(params.token)) {
      return jsonResponse({ ok: false, error: 'รหัสลับซิงค์ (Token) ไม่ถูกต้อง' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      return jsonResponse({
        ok: false,
        error: 'ไม่พบไฟล์ Google Sheets กรุณาสร้างสคริปต์จากเมนู ส่วนขยาย -> Apps Script ในไฟล์ Google Sheets โดยตรง',
      });
    }

    const action = params.action || 'ping';

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        sheetName: ss.getName(),
        message: 'เชื่อมต่อ Google Sheets สำเร็จ',
      });
    }

    if (action === 'pull') {
      const metaSheet = ss.getSheetByName(SHEET_META);
      if (!metaSheet) {
        return jsonResponse({ ok: true, entries: [], updatedAt: null });
      }
      const lastRow = metaSheet.getLastRow();
      if (lastRow < 1) {
        return jsonResponse({ ok: true, entries: [], updatedAt: null });
      }
      const updatedAt = String(metaSheet.getRange(1, 2).getValue() || '') || null;
      const chunks = metaSheet.getRange(1, 1, lastRow, 1).getValues().map(function (r) {
        return String(r[0] || '');
      });
      const rawJson = chunks.join('');
      const entries = rawJson ? JSON.parse(rawJson) : [];
      return jsonResponse({ ok: true, entries: entries, updatedAt: updatedAt });
    }

    return jsonResponse({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);

    if (!checkToken(body.token)) {
      return jsonResponse({ ok: false, error: 'รหัสลับซิงค์ (Token) ไม่ถูกต้อง' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      return jsonResponse({
        ok: false,
        error: 'ไม่พบไฟล์ Google Sheets กรุณาสร้างสคริปต์จากเมนู ส่วนขยาย -> Apps Script ในไฟล์ Google Sheets โดยตรง',
      });
    }

    const entries = Array.isArray(body.entries) ? body.entries : [];
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const dailyRows = Array.isArray(body.dailyRows) ? body.dailyRows : [];
    const weeklyRows = Array.isArray(body.weeklyRows) ? body.weeklyRows : [];
    const monthlyRows = Array.isArray(body.monthlyRows) ? body.monthlyRows : [];

    // 1. ตารางหลัก: ลำดับ, วันที่, เวลา, รายการ, จำนวนเงิน (บาท), ประเภท, ธนาคาร, หมายเหตุ
    const mainSheet = getOrCreateSheet(ss, SHEET_MAIN, false);
    writeStyledTable(
      mainSheet,
      ['ลำดับ', 'วันที่', 'เวลา', 'รายการ', 'จำนวนเงิน (บาท)', 'ประเภท', 'ธนาคาร', 'หมายเหตุ'],
      rows,
      [5]
    );

    // เพิ่มแถวสรุปรวมท้ายตารางหลัก
    let totalIncome = 0;
    let totalExpense = 0;
    for (let i = 0; i < entries.length; i++) {
      const amt = Number(entries[i].amount) || 0;
      if (entries[i].type === 'income') totalIncome += amt;
      else totalExpense += amt;
    }
    const summaryRowStart = rows.length + 3;
    mainSheet.getRange(summaryRowStart, 4, 3, 2).setValues([
      ['รวมรายรับ (บาท)', totalIncome],
      ['รวมรายจ่าย (บาท)', -totalExpense],
      ['คงเหลือสุทธิ (บาท)', totalIncome - totalExpense],
    ]);
    mainSheet.getRange(summaryRowStart, 4, 3, 2).setFontWeight('bold');
    mainSheet.getRange(summaryRowStart, 5, 3, 1).setNumberFormat('#,##0.00');

    // 2. สรุปรายวัน / สัปดาห์ / เดือน
    writeStyledTable(
      getOrCreateSheet(ss, SHEET_DAILY, false),
      ['วันที่', 'จำนวนรายการ', 'รายรับรวม (บาท)', 'รายจ่ายรวม (บาท)', 'คงเหลือสุทธิ (บาท)'],
      dailyRows,
      [3, 4, 5]
    );
    writeStyledTable(
      getOrCreateSheet(ss, SHEET_WEEKLY, false),
      ['ช่วงสัปดาห์', 'จำนวนรายการ', 'รายรับรวม (บาท)', 'รายจ่ายรวม (บาท)', 'คงเหลือสุทธิ (บาท)'],
      weeklyRows,
      [3, 4, 5]
    );
    writeStyledTable(
      getOrCreateSheet(ss, SHEET_MONTHLY, false),
      ['เดือน', 'จำนวนรายการ', 'รายรับรวม (บาท)', 'รายจ่ายรวม (บาท)', 'คงเหลือสุทธิ (บาท)'],
      monthlyRows,
      [3, 4, 5]
    );

    // 3. เก็บ JSON ต้นฉบับไว้ในชีตซ่อน _sync_data (แบ่งชิ้นละ 40,000 ตัวอักษรป้องกันเกินลิมิตเซลล์)
    const metaSheet = getOrCreateSheet(ss, SHEET_META, true);
    metaSheet.clear();
    const jsonStr = JSON.stringify(entries);
    const chunkSize = 40000;
    const chunks = [];
    for (let i = 0; i < jsonStr.length; i += chunkSize) {
      chunks.push([jsonStr.slice(i, i + chunkSize)]);
    }
    if (chunks.length === 0) chunks.push(['[]']);
    metaSheet.getRange(1, 1, chunks.length, 1).setValues(chunks);
    const updatedAt = new Date().toISOString();
    metaSheet.getRange(1, 2).setValue(updatedAt);

    return jsonResponse({
      ok: true,
      count: entries.length,
      updatedAt: updatedAt,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}
`;
