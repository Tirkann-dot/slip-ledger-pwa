import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'slip-ledger:install-dismissed:v1';

export function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);
    if (standalone) return;

    const ua = navigator.userAgent;
    const isIos =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    setIsIosSafari(isIos && isSafari);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIosSafari) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  return (
    <aside className="install-banner" aria-label="ติดตั้งแอปลงอุปกรณ์">
      <div className="install-banner-left">
        <Smartphone size={18} aria-hidden="true" />
        <div className="install-banner-text">
          <strong>ติดตั้ง "สลิปบัญชี" เป็นแอปบนอุปกรณ์นี้</strong>
          {isIosSafari && !deferredPrompt ? (
            <p>
              แตะปุ่ม <Share size={13} aria-hidden="true" /> แชร์ ด้านล่าง แล้วเลือก{' '}
              <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong>
            </p>
          ) : (
            <p>ใช้งานเต็มจอแบบแอปมือถือ เปิดเร็ว รองรับออฟไลน์ และใช้ได้ทั้งมือถือ/คอมพิวเตอร์</p>
          )}
        </div>
      </div>

      <div className="install-banner-actions">
        {deferredPrompt ? (
          <button
            type="button"
            className="btn btn--sm btn--primary"
            onClick={() => void handleInstall()}
          >
            <Download size={15} aria-hidden="true" />
            ติดตั้งแอป
          </button>
        ) : null}
        <button
          type="button"
          className="icon-button"
          aria-label="ปิดแถบแนะนำติดตั้งแอป"
          onClick={handleDismiss}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
