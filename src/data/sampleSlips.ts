import type { SlipEntry } from '../types/slip';

export const SAMPLE_SLIPS: SlipEntry[] = [
  {
    id: 'sample-1',
    date: '2026-09-25',
    time: '09:05',
    recipient: 'บจก. เทคไทย โซลูชัน (เงินเดือน)',
    amount: 38500.0,
    type: 'income',
    bankName: 'SCB',
    memo: 'เงินเดือนประจำเดือน ก.ย.',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-09-25T09:06:00.000Z',
  },
  {
    id: 'sample-2',
    date: '2026-09-27',
    time: '12:40',
    recipient: 'โลตัส โก เฟรช สาขาลาดพร้าว',
    amount: 1420.5,
    type: 'expense',
    bankName: 'KBank',
    memo: 'ของใช้เข้าบ้าน',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-09-27T12:42:00.000Z',
  },
  {
    id: 'sample-3',
    date: '2026-10-05',
    time: '18:15',
    recipient: 'ปตท. สเตชั่น วิภาวดี',
    amount: 1200.0,
    type: 'expense',
    bankName: 'KBank',
    memo: 'เติมน้ำมัน',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-10-05T18:17:00.000Z',
  },
  {
    id: 'sample-4',
    date: '2026-10-25',
    time: '09:02',
    recipient: 'บจก. เทคไทย โซลูชัน (เงินเดือน)',
    amount: 38500.0,
    type: 'income',
    bankName: 'SCB',
    memo: 'เงินเดือนประจำเดือน ต.ค.',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-10-25T09:05:00.000Z',
  },
  {
    id: 'sample-5',
    date: '2026-10-28',
    time: '19:30',
    recipient: 'การไฟฟ้านครหลวง (MEA)',
    amount: 2185.75,
    type: 'expense',
    bankName: 'Krungthai',
    memo: 'ค่าไฟฟ้า ต.ค.',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-10-28T19:32:00.000Z',
  },
  {
    id: 'sample-6',
    date: '2026-11-12',
    time: '13:10',
    recipient: 'Starbucks เซ็นทรัลเวิลด์',
    amount: 265.0,
    type: 'expense',
    bankName: 'KBank',
    memo: 'เครื่องดื่มประชุมงาน',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-11-12T13:12:00.000Z',
  },
  {
    id: 'sample-7',
    date: '2026-11-20',
    time: '11:22',
    recipient: 'คุณอรทัย สุขใจ (งานออกแบบ)',
    amount: 8500.0,
    type: 'income',
    bankName: 'PromptPay',
    memo: 'รายได้เสริมฟรีแลนซ์',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-11-20T11:25:00.000Z',
  },
  {
    id: 'sample-8',
    date: '2026-11-25',
    time: '09:00',
    recipient: 'บจก. เทคไทย โซลูชัน (เงินเดือน)',
    amount: 38500.0,
    type: 'income',
    bankName: 'SCB',
    memo: 'เงินเดือนประจำเดือน พ.ย.',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-11-25T09:01:00.000Z',
  },
  {
    id: 'sample-9',
    date: '2026-12-03',
    time: '16:45',
    recipient: 'ShopeePay Thailand',
    amount: 1590.0,
    type: 'expense',
    bankName: 'TrueMoney',
    memo: 'อุปกรณ์สำนักงาน',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-12-03T16:46:00.000Z',
  },
  {
    id: 'sample-10',
    date: '2026-12-07',
    time: '08:40',
    recipient: 'Cafe Amazon สาขารัชดา',
    amount: 85.0,
    type: 'expense',
    bankName: 'SCB',
    memo: 'กาแฟเช้า',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-12-07T08:42:00.000Z',
  },
  {
    id: 'sample-11',
    date: '2026-12-08',
    time: '10:18',
    recipient: 'ร้านข้าวมันไก่เจ๊นีย์',
    amount: 130.0,
    type: 'expense',
    bankName: 'KBank',
    memo: 'อาหารกลางวัน',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-12-08T10:19:00.000Z',
  },
  {
    id: 'sample-12',
    date: '2026-12-09',
    time: '17:50',
    recipient: 'บจก. แกร็บแท็กซี่ (ประเทศไทย)',
    amount: 245.0,
    type: 'expense',
    bankName: 'KBank',
    memo: 'ค่าเดินทางกลับบ้าน',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-12-09T17:52:00.000Z',
  },
  {
    id: 'sample-13',
    date: '2026-12-10',
    time: '14:20',
    recipient: 'คุณธนกร วัฒนากูล (โอนค่าสินค้า)',
    amount: 4200.0,
    type: 'income',
    bankName: 'SCB',
    memo: 'ยอดขายรอบ ธ.ค.',
    source: 'demo',
    confidence: 'high',
    createdAt: '2026-12-10T14:21:00.000Z',
  },
];

/**
 * Generates a realistic synthetic Thai payment slip PNG File via Canvas for instant testing.
 */
export async function createDemoSlipFile(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new File([new Uint8Array([1, 2, 3])], 'slip-sample-new.png', {
      type: 'image/png',
    });
  }

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 560, 760);

  ctx.fillStyle = '#059669';
  ctx.fillRect(0, 0, 560, 150);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('โอนเงินสำเร็จ', 44, 72);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#d1fae5';
  ctx.fillText('10 ธ.ค. 69  18:45 น.', 44, 114);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(32, 180, 496, 470);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 180, 496, 470);

  ctx.fillStyle = '#64748b';
  ctx.font = '18px sans-serif';
  ctx.fillText('จากบัญชี', 60, 232);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('บัญชีออมทรัพย์ KBank xxx-x-x1234-x', 60, 268);

  ctx.fillStyle = '#64748b';
  ctx.font = '18px sans-serif';
  ctx.fillText('รายการ / ผู้รับเงิน', 60, 344);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('ร้านกาแฟอินทนิล สาขารัชดา', 60, 384);

  ctx.fillStyle = '#64748b';
  ctx.font = '18px sans-serif';
  ctx.fillText('จำนวนเงิน', 60, 468);
  ctx.fillStyle = '#0f766e';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('115.00 บาท', 60, 524);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px sans-serif';
  ctx.fillText('สลิปจำลองสำหรับทดสอบระบบ สลิปบัญชี PWA', 60, 710);

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b ?? new Blob()), 'image/png')
  );
  return new File([blob], 'slip-sample-new.png', { type: 'image/png' });
}
