import { GoogleGenAI } from '@google/genai';
import type { GeminiModelId, TransactionType } from '../types/slip';
import {
  getCurrentTimeHHMM,
  getTodayIsoDate,
  normalizeDateInput,
  normalizeTimeInput,
} from '../utils/format';

export interface SlipExtractionResult {
  date: string;
  time: string;
  recipient: string;
  sender?: string;
  amount: number;
  type: TransactionType;
  bankName?: string;
  memo?: string;
  confidence: 'high' | 'medium' | 'low';
  source: 'gemini' | 'demo';
}

const SLIP_JSON_SCHEMA = {
  type: 'object',
  properties: {
    date: {
      type: 'string',
      description:
        'Transaction date in Gregorian YYYY-MM-DD format. Convert Thai Buddhist Era years (e.g. 2569 or 69) to Gregorian (e.g. 2026) by subtracting 543.',
    },
    time: {
      type: 'string',
      description: 'Transaction time in 24-hour HH:mm format, e.g. 14:35.',
    },
    recipient: {
      type: 'string',
      description:
        'Transaction item label: name of recipient, merchant, biller, or counterparty shown on the Thai payment slip (รายการ).',
    },
    sender: {
      type: 'string',
      description: 'Name of the payer/sender on the slip if visible.',
    },
    amount: {
      type: 'number',
      description: 'Transaction amount in Thai Baht as a positive number (e.g. 185.5).',
    },
    type: {
      type: 'string',
      enum: ['expense', 'income'],
      description:
        'Whether this slip represents an expense (โอนเงินออก/ชำระเงิน/จ่ายบิล) or income (รับเงินโอนเข้า). Default to expense for standard outgoing transfer/payment slips.',
    },
    bankName: {
      type: 'string',
      description:
        'Short Thai bank or wallet name such as KBank, SCB, Krungthai, BBL, Krungsri, GSB, ttb, TrueMoney, PromptPay.',
    },
    memo: {
      type: 'string',
      description: 'Short memo or note printed on the slip, if any.',
    },
    confidence: {
      type: 'string',
      enum: ['high', 'medium', 'low'],
      description: 'Confidence level of the extracted slip fields.',
    },
  },
  required: ['date', 'time', 'recipient', 'amount', 'type', 'confidence'],
};

const SLIP_SYSTEM_INSTRUCTION = `You are a specialist OCR and accounting extractor for Thai mobile banking e-slips (K PLUS / KBank, SCB EASY, Krungthai NEXT, Bangkok Bank, KMA Krungsri, MyMo GSB, ttb touch, TrueMoney Wallet, PromptPay, Shop receipts).
Extract fields accurately in Thai or English exactly as shown on the slip.
- Always convert Thai Buddhist Era years (พ.ศ. 25xx or 2-digit Thai year like 68, 69) to Gregorian YYYY-MM-DD (subtract 543).
- Keep amount strictly positive (number, no commas or currency symbol).
- For outgoing transfers, QR payments, or bill payments, set type = "expense". Only set type = "income" if the slip clearly shows incoming money / deposit / refund.`;

interface RawSlipPayload {
  date?: string;
  time?: string;
  recipient?: string;
  sender?: string;
  amount?: number | string;
  type?: string;
  bankName?: string;
  memo?: string;
  confidence?: string;
}

/**
 * Extracts Thai bank slip details using the official Google GenAI Interactions API.
 */
export async function extractSlipWithGemini(options: {
  apiKey: string;
  model: GeminiModelId;
  base64Data: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  defaultType: 'auto' | TransactionType;
}): Promise<SlipExtractionResult> {
  const client = new GoogleGenAI({ apiKey: options.apiKey.trim() });

  const typeHint =
    options.defaultType === 'auto'
      ? 'Determine automatically whether this slip is income or expense.'
      : `The user indicated this upload is primarily "${options.defaultType}", unless the slip clearly states otherwise.`;

  const interaction = await client.interactions.create({
    model: options.model,
    store: false,
    system_instruction: SLIP_SYSTEM_INSTRUCTION,
    input: [
      {
        type: 'text',
        text: `อ่านข้อมูลจากสลิปโอนเงิน/ใบเสร็จนี้ให้ครบถ้วนและส่งกลับเป็น JSON ตาม schema ที่กำหนด ${typeHint}`,
      },
      {
        type: 'image',
        data: options.base64Data,
        mime_type: options.mimeType,
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: SLIP_JSON_SCHEMA,
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('Gemini ไม่ได้ส่งข้อความข้อมูลกลับมา กรุณาลองใหม่');
  }

  let parsed: RawSlipPayload;
  try {
    parsed = JSON.parse(rawText) as RawSlipPayload;
  } catch {
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    parsed = JSON.parse(cleaned) as RawSlipPayload;
  }

  const numericAmount = Math.abs(
    typeof parsed.amount === 'number'
      ? parsed.amount
      : Number(String(parsed.amount ?? '0').replace(/,/g, '')) || 0
  );

  const resolvedType: TransactionType =
    options.defaultType !== 'auto'
      ? options.defaultType
      : parsed.type === 'income'
        ? 'income'
        : 'expense';

  return {
    date: normalizeDateInput(parsed.date ?? ''),
    time: normalizeTimeInput(parsed.time ?? ''),
    recipient: (parsed.recipient ?? '').trim() || 'ไม่ระบุผู้รับเงิน',
    sender: parsed.sender?.trim() || undefined,
    amount: Math.round(numericAmount * 100) / 100,
    type: resolvedType,
    bankName: parsed.bankName?.trim() || undefined,
    memo: parsed.memo?.trim() || undefined,
    confidence:
      parsed.confidence === 'high' || parsed.confidence === 'low'
        ? parsed.confidence
        : 'medium',
    source: 'gemini',
  };
}

const DEMO_MERCHANTS: Array<{
  recipient: string;
  amount: number;
  bankName: string;
  type: TransactionType;
  memo: string;
}> = [
  { recipient: '7-Eleven สาขาสยามสแควร์', amount: 145.0, bankName: 'KBank', type: 'expense', memo: 'อาหารและเครื่องดื่ม' },
  { recipient: 'Cafe Amazon', amount: 75.0, bankName: 'SCB', type: 'expense', memo: 'กาแฟเย็น' },
  { recipient: 'บจก. แกร็บแท็กซี่ (ประเทศไทย)', amount: 238.0, bankName: 'KBank', type: 'expense', memo: 'ค่าเดินทาง' },
  { recipient: 'นาย สมชาย ใจดี (โอนชำระค่าสินค้า)', amount: 3500.0, bankName: 'Krungthai', type: 'income', memo: 'รับเงินลูกค้า' },
  { recipient: 'การไฟฟ้านครหลวง (MEA)', amount: 1842.5, bankName: 'SCB', type: 'expense', memo: 'ค่าไฟฟ้าประจำเดือน' },
  { recipient: 'MK Restaurants', amount: 690.0, bankName: 'BBL', type: 'expense', memo: 'อาหารกลางวัน' },
];

/**
 * Demo slip parser used when no Gemini API key is configured yet.
 */
export async function extractSlipDemoMode(options: {
  seedHex: string;
  fileName: string;
  defaultType: 'auto' | TransactionType;
}): Promise<SlipExtractionResult> {
  await new Promise((resolve) => setTimeout(resolve, 420));

  if (options.fileName === 'slip-sample-new.png') {
    return {
      date: getTodayIsoDate(),
      time: '18:45',
      recipient: 'ร้านกาแฟอินทนิล สาขารัชดา',
      amount: 115.0,
      type: options.defaultType === 'auto' ? 'expense' : options.defaultType,
      bankName: 'KBank',
      memo: 'เครื่องดื่ม (สลิปทดสอบ)',
      confidence: 'high',
      source: 'demo',
    };
  }

  const seed = parseInt(options.seedHex.slice(0, 8), 16) || 1;
  const preset = DEMO_MERCHANTS[seed % DEMO_MERCHANTS.length];

  return {
    date: getTodayIsoDate(),
    time: getCurrentTimeHHMM(),
    recipient: preset.recipient,
    amount: preset.amount,
    type: options.defaultType === 'auto' ? preset.type : options.defaultType,
    bankName: preset.bankName,
    memo: `${preset.memo} (โหมดทดสอบ — แก้ไขได้)`,
    confidence: 'medium',
    source: 'demo',
  };
}
