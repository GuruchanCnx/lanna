import React, { useState, useEffect } from 'react';
import { 
  X, QrCode, Share2, Save, RotateCcw, Check, Sparkles, Phone, 
  Facebook, Instagram, MessageCircle, ShieldCheck,
  Volume2, VolumeX, Bell, ChefHat, CloudSun
} from 'lucide-react';
import { Language } from '../lib/translations';
import { 
  StoreSettings,
  WeatherPromoCondition,
  WEEKDAYS_META,
  formatDaysOfWeekLabel,
  getStoreSettings,
  saveStoreSettings,
  resetStoreSettings,
  DEFAULT_STORE_SETTINGS
} from '../lib/storeSettings';
import { 
  isSoundNotificationEnabled, setSoundNotificationEnabled, playOrderReadyChime 
} from '../lib/audioNotification';
import {
  getResolvedFcmVapidKey,
  saveOptionalFcmVapidKey,
  isFcmPushEnabled,
} from '../lib/fcmPush';

interface StoreSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  initialSubTab?: 'promptpay' | 'social' | 'audio' | 'special' | 'weather';
}

function sanitizeHttpUrl(url: string, fallback: string): string {
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? trimmed : fallback;
  } catch {
    return fallback;
  }
}

export const StoreSettingsModal: React.FC<StoreSettingsModalProps> = ({
  isOpen,
  onClose,
  lang,
  initialSubTab = 'promptpay',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'promptpay' | 'social' | 'audio' | 'special' | 'weather'>(initialSubTab);
  const [settings, setSettings] = useState<StoreSettings>(getStoreSettings());
  const [soundEnabled, setSoundEnabled] = useState(isSoundNotificationEnabled());
  const [soundPlayed, setSoundPlayed] = useState(false);
  const [vapidKeyInput, setVapidKeyInput] = useState(() => getResolvedFcmVapidKey());
  const [successSaved, setSuccessSaved] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveSubTab(initialSubTab);
    setSettings(getStoreSettings());
    setSoundEnabled(isSoundNotificationEnabled());
    setVapidKeyInput(getResolvedFcmVapidKey());
    setSuccessSaved(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose, initialSubTab]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: StoreSettings = {
      ...settings,
      social: {
        ...settings.social,
        facebookUrl: sanitizeHttpUrl(settings.social.facebookUrl, DEFAULT_STORE_SETTINGS.social.facebookUrl),
        instagramUrl: sanitizeHttpUrl(settings.social.instagramUrl, DEFAULT_STORE_SETTINGS.social.instagramUrl),
        lineUrl: sanitizeHttpUrl(settings.social.lineUrl, DEFAULT_STORE_SETTINGS.social.lineUrl),
        tiktokUrl: sanitizeHttpUrl(settings.social.tiktokUrl, DEFAULT_STORE_SETTINGS.social.tiktokUrl),
      },
    };
    setSettings(cleaned);
    saveStoreSettings(cleaned);
    saveOptionalFcmVapidKey(vapidKeyInput);
    setSuccessSaved(true);
    setTimeout(() => {
      setSuccessSaved(false);
      onClose();
    }, 1200);
  };

  const handleReset = () => {
    const res = resetStoreSettings();
    setSettings(res);
    setSuccessSaved(true);
    setTimeout(() => {
      setSuccessSaved(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div 
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-800 space-y-5 transition-all max-h-[90vh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center shadow-inner">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-lg text-slate-800 dark:text-white flex items-center gap-1.5">
                <span>{lang === 'th' ? 'ตั้งค่าพร้อมเพย์และโซเชียลมีเดีย' : 'PromptPay & Social Media Settings'}</span>
                <Sparkles className="w-4 h-4 text-rose-500" />
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'th' 
                  ? 'ปรับแต่งหมายเลขบัญชีรับเงิน QR Code และช่องทางติดต่อโซเชียล' 
                  : 'Customize payment details, PromptPay QR, and official social media'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap bg-slate-100 dark:bg-slate-950 p-1.5 rounded-2xl border border-slate-200/50 dark:border-slate-800/50 gap-1">
          <button
            type="button"
            onClick={() => setActiveSubTab('promptpay')}
            className={`flex-1 min-w-[110px] flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl font-black text-xs transition-all cursor-pointer ${
              activeSubTab === 'promptpay'
                ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-rose-500" />
            <span>{lang === 'th' ? 'PromptPay QR' : 'PromptPay'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('social')}
            className={`flex-1 min-w-[110px] flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl font-black text-xs transition-all cursor-pointer ${
              activeSubTab === 'social'
                ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <Share2 className="w-4 h-4 text-rose-500" />
            <span>{lang === 'th' ? 'โซเชียล' : 'Social'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('audio')}
            className={`flex-1 min-w-[110px] flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl font-black text-xs transition-all cursor-pointer ${
              activeSubTab === 'audio'
                ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <Bell className="w-4 h-4 text-rose-500" />
            <span>{lang === 'th' ? 'เสียงเตือน' : 'Alerts'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('special')}
            className={`flex-1 min-w-[110px] flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl font-black text-xs transition-all cursor-pointer ${
              activeSubTab === 'special'
                ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <ChefHat className="w-4 h-4 text-amber-500" />
            <span>{lang === 'th' ? 'เมนูพิเศษเชฟ' : 'Daily Special'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('weather')}
            className={`flex-1 min-w-[110px] flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl font-black text-xs transition-all cursor-pointer ${
              activeSubTab === 'weather'
                ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <CloudSun className="w-4 h-4 text-sky-500" />
            <span>{lang === 'th' ? 'โปรอากาศ' : 'Weather Promo'}</span>
          </button>
        </div>

        {/* Success Alert */}
        {successSaved && (
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-2xl text-xs font-bold flex items-center gap-2 animate-fade-in">
            <Check className="w-4 h-4" />
            <span>{lang === 'th' ? 'บันทึกการตั้งค่าร้านค้าเรียบร้อยแล้ว!' : 'Settings updated successfully!'}</span>
          </div>
        )}

        {/* Settings Form */}
        <form onSubmit={handleSave} className="space-y-4">
          {activeSubTab === 'promptpay' && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-4 bg-rose-500/5 dark:bg-rose-950/20 rounded-2xl border border-rose-500/10 flex items-center gap-3">
                <div className="p-2.5 bg-rose-500 text-white rounded-xl">
                  <QrCode className="w-5 h-5" />
                </div>
                <div className="text-xs">
                  <div className="font-extrabold text-slate-800 dark:text-white">
                    {lang === 'th' ? 'ระบบชำระเงินสแกนจ่ายไทยแลนด์' : 'Thailand PromptPay System'}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    {lang === 'th' 
                      ? 'ข้อมูลนี้จะแสดงในหน้าชำระเงินของตะกร้าสินค้าสำหรับลูกค้าทุกคน' 
                      : 'These payment details will be displayed to all customers at checkout'}
                  </div>
                </div>
              </div>

              {/* PromptPay Number */}
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                  {lang === 'th' ? 'หมายเลขพร้อมเพย์ (เบอร์โทรศัพท์ หรือ เลขประจำตัวผู้เสียภาษี)' : 'PromptPay Account / Phone / Tax ID'}
                </label>
                <input
                  type="text"
                  required
                  value={settings.promptpay.accountNumber}
                  onChange={(e) => setSettings(prev => ({
                    ...prev,
                    promptpay: { ...prev.promptpay, accountNumber: e.target.value }
                  }))}
                  placeholder="089-556-7890"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono font-bold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-rose-500/20"
                />
              </div>

              {/* Account Name */}
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                  {lang === 'th' ? 'ชื่อบัญชีผู้รับเงิน (Account Name)' : 'Account Recipient Name'}
                </label>
                <input
                  type="text"
                  required
                  value={settings.promptpay.accountName}
                  onChange={(e) => setSettings(prev => ({
                    ...prev,
                    promptpay: { ...prev.promptpay, accountName: e.target.value }
                  }))}
                  placeholder="น้ำเต้าหู้วันชัย วัวลาย ซอย 2 (Wanchai Soy Milk)"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-rose-500/20"
                />
              </div>

              {/* Bank Name */}
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                  {lang === 'th' ? 'ธนาคารผู้ให้บริการ (Bank Name)' : 'Bank Name'}
                </label>
                <input
                  type="text"
                  required
                  value={settings.promptpay.bankName}
                  onChange={(e) => setSettings(prev => ({
                    ...prev,
                    promptpay: { ...prev.promptpay, bankName: e.target.value }
                  }))}
                  placeholder="ธนาคารกสิกรไทย (Kasikornbank)"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-rose-500/20"
                />
              </div>

              {/* PromptPay Note */}
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                  {lang === 'th' ? 'คำแนะนำการชำระเงินสำหรับลูกค้า' : 'Instructions for Customers'}
                </label>
                <textarea
                  rows={2}
                  value={settings.promptpay.promptPayNote || ''}
                  onChange={(e) => setSettings(prev => ({
                    ...prev,
                    promptpay: { ...prev.promptpay, promptPayNote: e.target.value }
                  }))}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white outline-none resize-none"
                />
              </div>

              {/* Average Store Fulfillment Duration */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                    {lang === 'th' ? 'เวลาเฉลี่ยในการเตรียมออเดอร์ (นาที)' : 'Average Store Fulfillment Time (Minutes)'}
                  </label>
                  <span className="text-xs font-mono font-bold text-rose-500">
                    {settings.fulfillment.averageWaitMinutes} {lang === 'th' ? 'นาที' : 'min'}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={5}
                    max={45}
                    step={1}
                    value={settings.fulfillment.averageWaitMinutes}
                    onChange={(e) => setSettings(prev => ({
                      ...prev,
                      fulfillment: { averageWaitMinutes: Number(e.target.value) }
                    }))}
                    className="flex-1 accent-rose-500 cursor-pointer"
                  />
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={settings.fulfillment.averageWaitMinutes}
                    onChange={(e) => setSettings(prev => ({
                      ...prev,
                      fulfillment: { averageWaitMinutes: Math.max(1, Number(e.target.value) || 15) }
                    }))}
                    className="w-20 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono font-bold text-center text-slate-800 dark:text-white outline-none"
                  />
                </div>
                <p className="text-[10px] text-slate-400">
                  {lang === 'th'
                    ? 'ใช้คำนวณเวลานับถอยหลัง "Estimated Wait Time" แบบเรียลไทม์ในตัวติดตามออเดอร์'
                    : 'Used by the live Estimated Wait Time countdown calculator in OrderStatusTracker'}
                </p>
              </div>
            </div>
          )}

          {activeSubTab === 'social' && (
            <div className="space-y-4 animate-fade-in">
              {/* Facebook */}
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Facebook className="w-3.5 h-3.5 text-blue-600" />
                  <span>Facebook Page URL</span>
                </label>
                <input
                  type="url"
                  value={settings.social.facebookUrl}
                  onChange={(e) => setSettings(prev => ({
                    ...prev,
                    social: { ...prev.social, facebookUrl: e.target.value }
                  }))}
                  placeholder="https://facebook.com/wanchaisoymilk"
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white outline-none"
                />
              </div>

              {/* Instagram */}
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Instagram className="w-3.5 h-3.5 text-pink-600" />
                  <span>Instagram Profile URL & Handle</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="url"
                    value={settings.social.instagramUrl}
                    onChange={(e) => setSettings(prev => ({
                      ...prev,
                      social: { ...prev.social, instagramUrl: e.target.value }
                    }))}
                    placeholder="https://instagram.com/wanchaisoymilk"
                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white outline-none"
                  />
                  <input
                    type="text"
                    value={settings.social.instagramHandle}
                    onChange={(e) => setSettings(prev => ({
                      ...prev,
                      social: { ...prev.social, instagramHandle: e.target.value }
                    }))}
                    placeholder="@wanchaisoymilk"
                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white outline-none"
                  />
                </div>
              </div>

              {/* LINE Official */}
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                  <span>LINE Official Account ID & Link</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={settings.social.lineId}
                    onChange={(e) => setSettings(prev => ({
                      ...prev,
                      social: { ...prev.social, lineId: e.target.value }
                    }))}
                    placeholder="@wanchaisoymilk"
                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white outline-none"
                  />
                  <input
                    type="url"
                    value={settings.social.lineUrl}
                    onChange={(e) => setSettings(prev => ({
                      ...prev,
                      social: { ...prev.social, lineUrl: e.target.value }
                    }))}
                    placeholder="https://line.me/ti/p/@wanchaisoymilk"
                    className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white outline-none"
                  />
                </div>
              </div>

              {/* TikTok */}
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5 text-slate-800 dark:text-white" />
                  <span>TikTok Profile URL</span>
                </label>
                <input
                  type="url"
                  value={settings.social.tiktokUrl}
                  onChange={(e) => setSettings(prev => ({
                    ...prev,
                    social: { ...prev.social, tiktokUrl: e.target.value }
                  }))}
                  placeholder="https://tiktok.com/@wanchaisoymilk"
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white outline-none"
                />
              </div>

              {/* Phone */}
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-rose-500" />
                  <span>{lang === 'th' ? 'เบอร์โทรศัพท์สายด่วนหน้าร้าน' : 'Customer Hotline Number'}</span>
                </label>
                <input
                  type="text"
                  value={settings.social.phoneNumber}
                  onChange={(e) => setSettings(prev => ({
                    ...prev,
                    social: { ...prev.social, phoneNumber: e.target.value }
                  }))}
                  placeholder="089-556-7890"
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white outline-none"
                />
              </div>
            </div>
          )}

          {/* TAB 3: AUDIO NOTIFICATIONS */}
          {activeSubTab === 'audio' && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
                      <Bell className="w-5 h-5 animate-pulse" />
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-slate-800 dark:text-white">
                        {lang === 'th' ? 'เสียงแจ้งเตือนออเดอร์พร้อมรับ (Web Audio API)' : 'Order Ready Audio Chime (Web Audio API)'}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {lang === 'th' 
                          ? 'เล่นเสียงกระดิ่งใสละมุนเมื่อสถานะเปลี่ยนเป็น "พร้อมรับสินค้า" เพื่อไม่ให้พลาดออเดอร์' 
                          : 'Plays a subtle, pleasant 3-tone chime when your order is marked ready for pickup.'}
                      </p>
                    </div>
                  </div>

                  {/* Toggle Switch */}
                  <button
                    type="button"
                    onClick={() => {
                      const next = !soundEnabled;
                      setSoundEnabled(next);
                      setSoundNotificationEnabled(next);
                      if (next) {
                        playOrderReadyChime();
                      }
                    }}
                    className={`w-12 h-7 rounded-full transition-colors relative cursor-pointer p-0.5 ${
                      soundEnabled ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-full bg-white shadow-md transition-transform flex items-center justify-center text-[10px] ${
                      soundEnabled ? 'translate-x-5 text-rose-500' : 'translate-x-0 text-slate-400'
                    }`}>
                      {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    </div>
                  </button>
                </div>

                {/* Sound Chime Preview & Test button */}
                <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {lang === 'th' ? 'ทดสอบเสียงกระดิ่งร้านวันชัย' : 'Preview Chime Sound'}
                    </span>
                    <p className="text-[10px] text-slate-400">
                      {lang === 'th' ? 'โน้ตเพลง 3 โทน ฮาร์โมนิก C5-E5-G5 เสียงนุ่มเป็นมิตร ไม่แสบหู' : 'Synthesized 3-tone C5-E5-G5 harmonic bell melody'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playOrderReadyChime();
                      setSoundPlayed(true);
                      setTimeout(() => setSoundPlayed(false), 2500);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-black text-xs transition-all active:scale-95 shadow-sm shadow-rose-500/20 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{soundPlayed ? (lang === 'th' ? 'กำลังเล่นเสียง...' : 'Playing...') : (lang === 'th' ? 'กดฟังเสียง' : 'Play Test Chime')}</span>
                  </button>
                </div>

                {/* Lock-Screen Web Push Info + Optional VAPID Key */}
                <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-800 dark:text-white">
                      {lang === 'th'
                        ? 'แจ้งเตือนหน้าจอล็อกมือถือ (ทำงานอัตโนมัติ)'
                        : 'Mobile Lock-Screen Push Alerts (Auto-Configured)'}
                    </span>
                    <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400">
                      {isFcmPushEnabled()
                        ? lang === 'th' ? 'เปิดใช้งานแล้ว' : 'Active'
                        : lang === 'th' ? 'พร้อมใช้งานทันที' : 'Plug & Play Ready'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {lang === 'th'
                      ? 'ระบบแจ้งเตือนหน้าจอล็อกผ่าน Service Worker ใช้งานได้ทันทีโดยไม่ต้องกรอกคีย์ (ช่องคีย์ VAPID ด้านล่างเสริมไว้เฉพาะกรณีเชื่อมเซิร์ฟเวอร์ยิง Push ภายนอกในอนาคต)'
                      : 'Lock-screen order alerts work out of the box via Service Worker without any key. Only paste a Firebase Cloud Messaging Web Push VAPID key below if connecting an external push server later.'}
                  </p>
                  <input
                    type="text"
                    value={vapidKeyInput}
                    onChange={(e) => setVapidKeyInput(e.target.value)}
                    placeholder={lang === 'th' ? 'ไม่จำเป็นต้องกรอก (Optional Web Push VAPID Key)' : 'Optional — Web Push VAPID Public Key'}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono text-slate-800 dark:text-white outline-none focus:border-rose-400"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CHEF'S DAILY SPECIAL */}
          {activeSubTab === 'special' && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-4 rounded-2xl bg-amber-500/8 border border-amber-500/20 flex items-center justify-between gap-3">
                <div>
                  <h4 className="font-black text-sm text-slate-900 dark:text-white">
                    {lang === 'th' ? 'แบนเนอร์เมนูพิเศษประจำวัน' : "Chef's Daily Special Banner"}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'th'
                      ? 'แสดงที่ด้านบนสุดของหน้าเมนูอาหาร (แก้ไขได้ทั้งที่นี่และปุ่ม "แก้ไข" บนหน้าเมนู)'
                      : 'Shown at the top of the Menu page (editable here or directly on the Menu banner).'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        chefSpecial: {
                          ...prev.chefSpecial,
                          scheduleMode: prev.chefSpecial.scheduleMode === 'weekly' ? 'manual' : 'weekly',
                        },
                      }))
                    }
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    {settings.chefSpecial.scheduleMode === 'weekly'
                      ? lang === 'th' ? 'สลับรายวันอัตโนมัติ' : 'Auto Weekly'
                      : lang === 'th' ? 'ปักหมุดเมนูเดียว' : 'Manual Pin'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        chefSpecial: { ...prev.chefSpecial, isVisible: !prev.chefSpecial.isVisible },
                      }))
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer whitespace-nowrap ${
                      settings.chefSpecial.isVisible
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {settings.chefSpecial.isVisible
                      ? lang === 'th' ? 'กำลังแสดง' : 'Visible'
                      : lang === 'th' ? 'ซ่อนอยู่' : 'Hidden'}
                  </button>
                </div>
              </div>

              {settings.chefSpecial.items[settings.chefSpecial.activeIndex] && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {settings.chefSpecial.items.map((slot, idx) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            chefSpecial: { ...prev.chefSpecial, activeIndex: idx },
                          }))
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer ${
                          settings.chefSpecial.activeIndex === idx
                            ? 'bg-rose-500 text-white border-rose-500'
                            : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        #{idx + 1} {lang === 'th' ? slot.titleTh.slice(0, 16) : slot.titleEn.slice(0, 16)} ({formatDaysOfWeekLabel(slot.daysOfWeek, lang)})
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAYS_META.map((dayInfo) => {
                      const activeDays = settings.chefSpecial.items[settings.chefSpecial.activeIndex].daysOfWeek || [];
                      const checked = activeDays.includes(dayInfo.day);
                      return (
                        <button
                          key={dayInfo.day}
                          type="button"
                          onClick={() =>
                            setSettings((prev) => ({
                              ...prev,
                              chefSpecial: {
                                ...prev.chefSpecial,
                                items: prev.chefSpecial.items.map((it, i) => {
                                  const days = it.daysOfWeek || [];
                                  if (i === prev.chefSpecial.activeIndex) {
                                    return {
                                      ...it,
                                      daysOfWeek: checked
                                        ? days.filter((d) => d !== dayInfo.day)
                                        : [...days, dayInfo.day],
                                    };
                                  }
                                  if (!checked && days.includes(dayInfo.day)) {
                                    return { ...it, daysOfWeek: days.filter((d) => d !== dayInfo.day) };
                                  }
                                  return it;
                                }),
                              },
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer ${
                            checked
                              ? 'bg-rose-500 text-white border-rose-500'
                              : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          {lang === 'th' ? dayInfo.shortTh : dayInfo.shortEn}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                        {lang === 'th' ? 'ชื่อเมนูพิเศษ (ไทย)' : 'Special Title (Thai)'}
                      </label>
                      <input
                        type="text"
                        value={settings.chefSpecial.items[settings.chefSpecial.activeIndex].titleTh}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSettings((prev) => ({
                            ...prev,
                            chefSpecial: {
                              ...prev.chefSpecial,
                              items: prev.chefSpecial.items.map((it, i) =>
                                i === prev.chefSpecial.activeIndex ? { ...it, titleTh: val } : it
                              ),
                            },
                          }));
                        }}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                        {lang === 'th' ? 'ราคา (บาท)' : 'Price (THB)'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={settings.chefSpecial.items[settings.chefSpecial.activeIndex].price}
                        onChange={(e) => {
                          const val = Math.max(1, Number(e.target.value) || 25);
                          setSettings((prev) => ({
                            ...prev,
                            chefSpecial: {
                              ...prev.chefSpecial,
                              items: prev.chefSpecial.items.map((it, i) =>
                                i === prev.chefSpecial.activeIndex ? { ...it, price: val } : it
                              ),
                            },
                          }));
                        }}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono font-bold text-slate-800 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                      {lang === 'th' ? 'คำอธิบาย (ไทย)' : 'Description (Thai)'}
                    </label>
                    <textarea
                      rows={2}
                      value={settings.chefSpecial.items[settings.chefSpecial.activeIndex].descTh}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSettings((prev) => ({
                          ...prev,
                          chefSpecial: {
                            ...prev.chefSpecial,
                            items: prev.chefSpecial.items.map((it, i) =>
                              i === prev.chefSpecial.activeIndex ? { ...it, descTh: val } : it
                            ),
                          },
                        }));
                      }}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white resize-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: WEATHER PROMO CONFIGURATION */}
          {activeSubTab === 'weather' && (
            <div className="space-y-4 animate-fade-in">
              <div className="p-4 rounded-2xl bg-sky-500/8 border border-sky-500/20 flex items-center justify-between gap-3">
                <div>
                  <h4 className="font-black text-sm text-slate-900 dark:text-white">
                    {lang === 'th' ? 'โปรโมชั่นจับคู่สภาพอากาศเชียงใหม่' : 'Chiang Mai Weather Promo Engine'}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'th'
                      ? 'ดึงสภาพอากาศจริงที่ถนนวัวลาย ซอย 2 อัตโนมัติ หรือปักหมุดสภาพอากาศที่ต้องการโปรโมต'
                      : 'Reads live Wua Lai Soi 2 weather automatically, or lets you pin a seasonal condition.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      weatherPromo: {
                        ...prev.weatherPromo,
                        enabled: !prev.weatherPromo.enabled,
                      },
                    }))
                  }
                  className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer whitespace-nowrap ${
                    settings.weatherPromo.enabled
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {settings.weatherPromo.enabled
                    ? lang === 'th' ? 'เปิดแสดงอยู่' : 'Enabled'
                    : lang === 'th' ? 'ปิดใช้งาน' : 'Disabled'}
                </button>
              </div>

              {/* Condition Override Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                  {lang === 'th' ? 'โหมดสภาพอากาศ (อัตโนมัติ / ทดสอบโปรโมชั่น)' : 'Weather Condition Mode'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {(
                    [
                      { id: 'auto', th: 'อัตโนมัติ (สด)', en: 'Auto Live' },
                      { id: 'cool', th: 'ลมเย็น (<23°C)', en: 'Cool (<23°C)' },
                      { id: 'sunny', th: 'แดดร้อน (≥29°C)', en: 'Sunny (≥29°C)' },
                      { id: 'rainy', th: 'ฝนตก', en: 'Rainy' },
                      { id: 'mild', th: 'อากาศสบาย', en: 'Mild' },
                    ] as { id: WeatherPromoCondition; th: string; en: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          weatherPromo: { ...prev.weatherPromo, overrideCondition: opt.id },
                        }))
                      }
                      className={`px-2.5 py-2 rounded-xl text-[11px] font-black border cursor-pointer transition-all ${
                        settings.weatherPromo.overrideCondition === opt.id
                          ? 'bg-sky-500 text-white border-sky-500 shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {lang === 'th' ? opt.th : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Weather Discount Baht */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                    {lang === 'th' ? 'ส่วนลดโปรสภาพอากาศ (บาท)' : 'Weather Promo Discount (THB)'}
                  </label>
                  <span className="text-xs font-mono font-black text-sky-600 dark:text-sky-400 tabular-nums">
                    -฿{settings.weatherPromo.discountBaht}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={1}
                  value={settings.weatherPromo.discountBaht}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      weatherPromo: {
                        ...prev.weatherPromo,
                        discountBaht: Math.max(0, Number(e.target.value) || 0),
                      },
                    }))
                  }
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>

              {/* Custom Promo Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                    {lang === 'th' ? 'ข้อความโปรเสริม (ไทย - ไม่บังคับ)' : 'Custom Promo Subtext (Thai)'}
                  </label>
                  <input
                    type="text"
                    value={settings.weatherPromo.customNoteTh || ''}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        weatherPromo: { ...prev.weatherPromo, customNoteTh: e.target.value },
                      }))
                    }
                    placeholder={lang === 'th' ? 'เว้นว่างเพื่อใช้ข้อความอัตโนมัติตามอากาศ' : 'Leave blank for dynamic copy'}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                    {lang === 'th' ? 'ข้อความโปรเสริม (อังกฤษ - ไม่บังคับ)' : 'Custom Promo Subtext (English)'}
                  </label>
                  <input
                    type="text"
                    value={settings.weatherPromo.customNoteEn || ''}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        weatherPromo: { ...prev.weatherPromo, customNoteEn: e.target.value },
                      }))
                    }
                    placeholder="Leave blank for automatic weather copy"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex items-center gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleReset}
              className="py-3 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl font-bold text-xs transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{lang === 'th' ? 'คืนค่าเริ่มต้น' : 'Reset Default'}</span>
            </button>

            <button
              type="submit"
              className="flex-1 py-3 bg-rose-500 hover:bg-rose-600 text-white rounded-2xl font-black text-xs transition-all active:scale-95 shadow-lg shadow-rose-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{lang === 'th' ? 'บันทึกการตั้งค่าร้านค้า' : 'Save Store Settings'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
