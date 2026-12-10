/**
 * สลิปบัญชี (SlipLedger PWA) — Google Sheets Auto-Sync Backend
 * วิธีติดตั้ง:
 * 1. เปิด Google Sheets ใหม่ -> เมนู ส่วนขยาย (Extensions) -> Apps Script
 * 2. ลบโค้ดเดิมทั้งหมด แล้ววางโค้ดนี้แทน จากนั้นกด บันทึก (Ctrl+S)
 * 3. กดปุ่ม ทำให้ใช้งานได้ (Deploy) -> รายการใหม่ (New deployment)
 * 4. เลือกประเภท: เว็บแอป (Web app)
 *    - ดำเนินการในฐานะ: ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง: ทุกคน (Anyone)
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
