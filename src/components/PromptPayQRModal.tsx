import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Download,
  RefreshCw,
  Clock,
  ShieldCheck,
  Upload,
  Smartphone,
} from 'lucide-react';
import { Language } from '../lib/translations';
import { PromptPaySettings } from '../lib/storeSettings';
import { buildPromptPayPayload, generatePromptPayQrDataUrl } from '../lib/promptpayQr';
import { triggerHaptic } from '../lib/haptics';

interface PromptPayQRModalProps {
  isOpen: boolean;
  onClose: () => void;
  total: number;
  countdown: number;
  onResetCountdown: () => void;
  promptpay: PromptPaySettings;
  lang: Language;
  receipt: string;
  receiptUploading: boolean;
  onReceiptUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const PromptPayQRModal: React.FC<PromptPayQRModalProps> = ({
  isOpen,
  onClose,
  total,
  countdown,
  onResetCountdown,
  promptpay,
  lang,
  receipt,
  receiptUploading,
  onReceiptUpload,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedId, setCopiedId] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const emvPayload = useMemo(
    () => buildPromptPayPayload(promptpay.accountNumber, total),
    [promptpay.accountNumber, total]
  );

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    generatePromptPayQrDataUrl(emvPayload, 512)
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('PromptPay QR generation error:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, emvPayload]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const formattedTotal = total.toFixed(2);
  const minutes = Math.floor(countdown / 60);
  const seconds = String(countdown % 60).padStart(2, '0');

  const handleCopyPromptPayId = async () => {
    try {
      await navigator.clipboard.writeText(promptpay.accountNumber);
      triggerHaptic('light');
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownloadQrCard = async () => {
    if (!qrDataUrl || downloading) return;
    setDownloading(true);
    triggerHaptic('medium');

    try {
      const qrImg = new Image();
      qrImg.src = qrDataUrl;
      await new Promise<void>((resolve, reject) => {
        qrImg.onload = () => resolve();
        qrImg.onerror = () => reject(new Error('Failed to load QR image'));
      });

      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 820;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // White card background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // PromptPay navy header bar
      ctx.fillStyle = '#0F2B5B';
      ctx.fillRect(0, 0, canvas.width, 108);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Thai QR Payment · PromptPay', canvas.width / 2, 52);

      ctx.font = '600 18px sans-serif';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText('Wanchai (วันชัย) Soy Milk & Pa Thong Ko', canvas.width / 2, 84);

      // QR Matrix
      ctx.drawImage(qrImg, 120, 148, 400, 400);

      // Exact Amount
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText(`THB ${formattedTotal}`, canvas.width / 2, 608);

      // Recipient info
      ctx.fillStyle = '#475569';
      ctx.font = '600 20px sans-serif';
      ctx.fillText(promptpay.accountName, canvas.width / 2, 662);
      ctx.fillText(`PromptPay ID: ${promptpay.accountNumber}`, canvas.width / 2, 698);
      ctx.fillStyle = '#64748B';
      ctx.font = '500 17px sans-serif';
      ctx.fillText(promptpay.bankName, canvas.width / 2, 734);

      const cardUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = cardUrl;
      link.download = `wanchai-promptpay-${Math.round(total)}thb.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('QR download error:', err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="promptpay-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3
              id="promptpay-modal-title"
              className="font-black text-base tracking-tight flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="truncate">
                {lang === 'th' ? 'สแกนจ่าย PromptPay QR' : 'Dynamic PromptPay QR'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-300 mt-0.5 truncate">
              {lang === 'th'
                ? 'ล็อกยอดโอนอัตโนมัติสำหรับแอปธนาคารทุกธนาคาร'
                : 'Exact total encoded for instant Thai mobile banking transfer'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'th' ? 'ปิดหน้าต่าง QR' : 'Close QR modal'}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Exact Amount & Countdown Strip */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                {lang === 'th' ? 'ยอดชำระสุทธิ' : 'Exact Transfer Amount'}
              </span>
              <span className="text-3xl font-black text-rose-500 tabular-nums tracking-tight">
                ฿{formattedTotal}
              </span>
            </div>

            {countdown > 0 ? (
              <div className="text-right">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                  {lang === 'th' ? 'อายุคิวอาร์โค้ด' : 'QR Valid For'}
                </span>
                <span className="inline-flex items-center gap-1.5 text-sm font-black text-slate-800 dark:text-slate-100 tabular-nums mt-0.5">
                  <Clock className="w-4 h-4 text-rose-500" />
                  <span>
                    {minutes}:{seconds}
                  </span>
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onResetCountdown();
                }}
                className="px-3 py-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25 text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{lang === 'th' ? 'สร้าง QR ใหม่' : 'Refresh QR'}</span>
              </button>
            )}
          </div>

          {/* Scannable QR Container */}
          <div className="bg-slate-50 dark:bg-slate-950 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 flex flex-col items-center">
            <div className="w-full max-w-[236px] bg-white rounded-2xl p-3 border border-slate-200 shadow-sm text-center">
              <div className="bg-[#0F2B5B] text-white py-1.5 px-3 rounded-xl text-[11px] font-black tracking-wide mb-2.5">
                THAI QR PAYMENT · PROMPTPAY
              </div>
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`PromptPay QR code for ฿${formattedTotal}`}
                  className="w-48 h-48 mx-auto block"
                />
              ) : (
                <div className="w-48 h-48 mx-auto flex items-center justify-center bg-slate-100 rounded-xl text-xs font-semibold text-slate-500">
                  {lang === 'th' ? 'กำลังสร้าง QR...' : 'Generating QR...'}
                </div>
              )}
              <div className="mt-2 pt-2 border-t border-slate-100 text-xs font-black text-slate-800 tabular-nums">
                ฿{formattedTotal} THB
              </div>
            </div>

            {/* Action buttons for mobile banking transfer */}
            <div className="grid grid-cols-2 gap-2.5 w-full mt-3.5">
              <button
                type="button"
                onClick={handleDownloadQrCard}
                disabled={!qrDataUrl || downloading}
                className="py-2.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-rose-400 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>{lang === 'th' ? 'บันทึกรูป QR' : 'Save QR Image'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyPromptPayId}
                className="py-2.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-sky-400 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
              >
                {copiedId ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {lang === 'th' ? 'คัดลอกเลขแล้ว' : 'Copied ID'}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    <span>{lang === 'th' ? 'คัดลอกพร้อมเพย์' : 'Copy ID'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Recipient Details */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-semibold">
                {lang === 'th' ? 'ผู้รับเงิน' : 'Recipient'}
              </span>
              <span className="font-extrabold text-slate-900 dark:text-white text-right truncate">
                {promptpay.accountName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-semibold">
                {lang === 'th' ? 'หมายเลขพร้อมเพย์' : 'PromptPay ID'}
              </span>
              <span className="font-mono font-black text-rose-500 tabular-nums">
                {promptpay.accountNumber}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-semibold">
                {lang === 'th' ? 'ธนาคาร' : 'Bank'}
              </span>
              <span className="font-medium text-slate-700 dark:text-slate-300 text-right truncate">
                {promptpay.bankName}
              </span>
            </div>
          </div>

          {/* Supported Mobile Banking Guide + Direct Slip Upload */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <Smartphone className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span>
                {lang === 'th'
                  ? 'รองรับ K PLUS · SCB EASY · Krungthai NEXT · Bangkok Bank · TrueMoney'
                  : 'Works with K PLUS · SCB EASY · Krungthai NEXT · Bangkok Bank'}
              </span>
            </div>

            <div className="relative">
              <input
                type="file"
                accept="image/*"
                onChange={onReceiptUpload}
                className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
              />
              <div className="p-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-rose-500 rounded-xl flex items-center justify-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors">
                {receiptUploading ? (
                  <>
                    <RefreshCw className="w-4 h-4 text-rose-500 animate-spin" />
                    <span>{lang === 'th' ? 'กำลังอัปโหลดสลิป...' : 'Uploading slip...'}</span>
                  </>
                ) : receipt ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {lang === 'th' ? 'แนบสลิปโอนเงินแล้ว ✓' : 'Transfer Slip Attached'}
                    </span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-rose-500" />
                    <span>
                      {lang === 'th'
                        ? 'อัปโหลดสลิปโอนเงินที่นี่ได้เลย'
                        : 'Attach Payment Slip Here'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            className="w-full py-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black text-xs hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
          >
            {receipt
              ? lang === 'th'
                ? 'กลับไปยืนยันสั่งซื้อ'
                : 'Return to Confirm Order'
              : lang === 'th'
              ? 'เสร็จสิ้น · กลับไปหน้าชำระเงิน'
              : 'Done · Return to Checkout'}
          </button>
        </div>
      </div>
    </div>
  );
};
