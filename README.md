# สลิปบัญชี (SlipLedger PWA)

แอปมือถือเว็บแอป (PWA) ใช้งานได้ทุกแพลตฟอร์ม (**iOS, Android, Windows, macOS**) สำหรับบันทึกรายรับ-รายจ่ายจากการส่งรูปสลิปโอนเงิน อ่านข้อมูลอัตโนมัติด้วย **Gemini AI Vision**, **ซิงค์อัตโนมัติขึ้น Cloud (Google Sheets)**, ส่งออกไฟล์ **Excel (.xlsx)** และดู **กราฟสรุปรายวัน รายสัปดาห์ และรายเดือน**

## วิธีนำขึ้นเว็บ HTTPS ฟรี (เพื่อให้เปิดได้ทุกแพลตฟอร์ม & ติดตั้งเป็นแอป PWA)

### วิธีที่ 1: Netlify Drop (เร็วที่สุด 10 วินาที — ไม่ต้องใช้ Git)
1. รัน `npm run build` จะได้โฟลเดอร์ `dist/`
2. เปิด [https://app.netlify.com/drop](https://app.netlify.com/drop)
3. ลากโฟลเดอร์ `dist/` ไปวาง → ได้ลิงก์ `https://....netlify.app` ทันที!
4. นำลิงก์ไปเปิดบน **iPhone (Safari), Android (Chrome), Windows, หรือ Mac** แล้วกด **ติดตั้งแอป / Add to Home Screen**

### วิธีที่ 2: Vercel (ฟรี + อัปเดตอัตโนมัติ)
- มีไฟล์ `vercel.json` ตั้งค่าไว้พร้อมแล้ว
- อัปโหลดโปรเจกต์ขึ้น GitHub แล้ว Import เข้า [https://vercel.com/new](https://vercel.com/new) กด Deploy ได้ทันที หรือรัน `npx vercel --prod`

### วิธีที่ 3: GitHub Pages (ฟรี 100%)
- มี Workflow อัตโนมัติอยู่ที่ `.github/workflows/deploy-pages.yml`
- Push โค้ดขึ้น GitHub (branch `main`) → ไปที่ **Settings → Pages → Source: GitHub Actions** → ระบบจะ Build และเผยแพร่ HTTPS ให้อัตโนมัติ

## วิธีรันทดสอบบนเครื่อง

```bash
npm install
npm run dev
```
