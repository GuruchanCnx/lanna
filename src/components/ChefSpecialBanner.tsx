import React, { useEffect, useState } from 'react';
import {
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Language } from '../lib/translations';
import {
  ChefSpecialConfig,
  ChefSpecialItem,
  DEFAULT_CHEF_SPECIALS,
  WEEKDAYS_META,
  formatDaysOfWeekLabel,
  getStoreSettings,
  getTodaysScheduledSpecialIndex,
  saveStoreSettings,
} from '../lib/storeSettings';
import { triggerHaptic } from '../lib/haptics';
import { Product } from '../lib/types';
import soymilkImg from '../assets/images/soymilk_glass_1792924697614.jpg';
import patongkoImg from '../assets/images/patongko_crispy_1792924696894.jpg';

interface ChefSpecialBannerProps {
  lang: Language;
  isSimple?: boolean;
  canEdit: boolean;
  onOrderSpecial: (product: Product) => void;
}

export const ChefSpecialBanner: React.FC<ChefSpecialBannerProps> = ({
  lang,
  isSimple = false,
  canEdit,
  onOrderSpecial,
}) => {
  const [config, setConfig] = useState<ChefSpecialConfig>(() => getStoreSettings().chefSpecial);
  const [browseIndex, setBrowseIndex] = useState<number | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<ChefSpecialConfig>(() => getStoreSettings().chefSpecial);
  const [justOrderedId, setJustOrderedId] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const latest = getStoreSettings().chefSpecial;
      setConfig(latest);
      if (!isEditing) {
        setDraft(latest);
      }
    };
    window.addEventListener('store-settings-updated', sync);
    return () => window.removeEventListener('store-settings-updated', sync);
  }, [isEditing]);

  useEffect(() => {
    if (!isEditing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsEditing(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isEditing]);

  const items = config.items.length > 0 ? config.items : DEFAULT_CHEF_SPECIALS;
  const scheduledTodayIndex = getTodaysScheduledSpecialIndex(config);
  const activeIndex =
    browseIndex !== null
      ? Math.max(0, Math.min(items.length - 1, browseIndex))
      : scheduledTodayIndex;
  const activeSpecial = items[activeIndex];
  const todayDayNum = new Date().getDay();
  const isViewingTodayScheduled =
    config.scheduleMode === 'weekly' &&
    Boolean(activeSpecial.daysOfWeek?.includes(todayDayNum));

  // If banner is hidden by owner, show compact restore bar ONLY to admin
  if (!config.isVisible) {
    if (!canEdit) return null;
    return (
      <div className="liquid-glass-card rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 border border-dashed border-slate-300 dark:border-slate-700">
        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
          {lang === 'th'
            ? 'แบนเนอร์เมนูพิเศษประจำวันถูกซ่อนไว้ชั่วคราว'
            : "Chef's Daily Special banner is currently hidden from customers"}
        </span>
        <button
          type="button"
          onClick={() => {
            const current = getStoreSettings();
            const updated: ChefSpecialConfig = {
              ...current.chefSpecial,
              isVisible: true,
              updatedAt: new Date().toISOString(),
            };
            saveStoreSettings({ ...current, chefSpecial: updated });
          }}
          className="px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{lang === 'th' ? 'แสดงแบนเนอร์' : 'Show Banner'}</span>
        </button>
      </div>
    );
  }

  const persistChefSpecial = (next: ChefSpecialConfig) => {
    const current = getStoreSettings();
    saveStoreSettings({
      ...current,
      chefSpecial: {
        ...next,
        updatedAt: new Date().toISOString(),
      },
    });
  };

  const handleStepSpecial = (delta: number) => {
    if (items.length <= 1) return;
    triggerHaptic('light');
    const nextIndex = (activeIndex + delta + items.length) % items.length;
    if (config.scheduleMode === 'weekly') {
      setBrowseIndex(nextIndex);
    } else {
      persistChefSpecial({
        ...config,
        activeIndex: nextIndex,
      });
    }
  };

  const handleQuickOrder = () => {
    triggerHaptic('medium');
    const product: Product = {
      id: activeSpecial.id,
      nameTh: activeSpecial.titleTh,
      nameEn: activeSpecial.titleEn,
      price: Math.max(1, Number(activeSpecial.price) || 25),
      category: activeSpecial.tag === 'soymilk' ? 'soymilk' : 'snacks',
      stock: 50,
      image: activeSpecial.tag === 'soymilk' ? soymilkImg : patongkoImg,
      descriptionTh: activeSpecial.descTh,
      descriptionEn: activeSpecial.descEn,
      isBeverage: activeSpecial.tag === 'soymilk',
      badge: 'new',
    };
    onOrderSpecial(product);
    setJustOrderedId(activeSpecial.id);
    window.setTimeout(() => setJustOrderedId(null), 1600);
  };

  const handleOpenEditor = () => {
    triggerHaptic('light');
    setDraft(JSON.parse(JSON.stringify(config)) as ChefSpecialConfig);
    setIsEditing(true);
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic('success');
    const cleanedItems = draft.items.filter((it) => it.titleTh.trim() || it.titleEn.trim());
    const finalItems = cleanedItems.length > 0 ? cleanedItems : DEFAULT_CHEF_SPECIALS;
    const safeIdx = Math.max(0, Math.min(finalItems.length - 1, draft.activeIndex));
    persistChefSpecial({
      ...draft,
      activeIndex: safeIdx,
      items: finalItems,
    });
    setIsEditing(false);
  };

  const updateDraftItem = (idx: number, patch: Partial<ChefSpecialItem>) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const handleAddSpecialSlot = () => {
    triggerHaptic('light');
    const newItem: ChefSpecialItem = {
      id: `special-${Date.now()}`,
      badgeTh: 'เมนูพิเศษประจำวัน · Limited Edition',
      badgeEn: "Chef's Daily Special · Limited Edition",
      titleTh: 'น้ำเต้าหู้รสมันม่วงญี่ปุ่น & ไข่มุก',
      titleEn: 'Purple Sweet Potato Soy Milk & Boba',
      descTh: 'คั้นสดร้อนๆ ผสมมันม่วงบดเนื้อเนียน หอมละมุนเฉพาะวันนี้เท่านั้น',
      descEn: 'Freshly brewed warm soy milk blended with creamy Japanese purple yam.',
      flavorNotesTh: 'คั้นสดประจำวัน · จำนวนจำกัด',
      flavorNotesEn: 'Daily Small Batch · Limited Cups',
      price: 25,
      tag: 'soymilk',
      availableUntilTh: 'จำกัด 25 แก้ววันนี้',
      availableUntilEn: 'Limited 25 cups today',
      daysOfWeek: [],
    };
    setDraft((prev) => ({
      ...prev,
      activeIndex: prev.items.length,
      items: [...prev.items, newItem],
    }));
  };

  const handleToggleDraftDay = (slotIdx: number, dayNum: number) => {
    triggerHaptic('light');
    setDraft((prev) => {
      const targetDays = prev.items[slotIdx]?.daysOfWeek || [];
      const isSelected = targetDays.includes(dayNum);
      return {
        ...prev,
        items: prev.items.map((it, i) => {
          const existing = it.daysOfWeek || [];
          if (i === slotIdx) {
            return {
              ...it,
              daysOfWeek: isSelected
                ? existing.filter((d) => d !== dayNum)
                : [...existing, dayNum],
            };
          }
          if (!isSelected && existing.includes(dayNum)) {
            return {
              ...it,
              daysOfWeek: existing.filter((d) => d !== dayNum),
            };
          }
          return it;
        }),
      };
    });
  };

  const handleRemoveSpecialSlot = (idx: number) => {
    if (draft.items.length <= 1) return;
    triggerHaptic('light');
    setDraft((prev) => {
      const nextItems = prev.items.filter((_, i) => i !== idx);
      return {
        ...prev,
        activeIndex: Math.min(prev.activeIndex, nextItems.length - 1),
        items: nextItems,
      };
    });
  };

  const heroThumb = activeSpecial.tag === 'soymilk' ? soymilkImg : patongkoImg;

  return (
    <>
      <section
        aria-label={lang === 'th' ? 'เมนูพิเศษจากเชฟประจำวัน' : "Chef's Daily Special"}
        className="relative overflow-hidden rounded-3xl border border-amber-300/60 dark:border-amber-700/40 bg-gradient-to-br from-amber-50 via-white to-rose-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-rose-950/30 p-4 sm:p-5 shadow-md"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Left: Dish photo + Editorial Story */}
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
            <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden shrink-0 shadow-md border border-white/80 dark:border-slate-700">
              <img
                src={heroThumb}
                alt={lang === 'th' ? activeSpecial.titleTh : activeSpecial.titleEn}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="min-w-0 space-y-1">
              {/* Unboxed plain metadata row */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-black text-amber-700 dark:text-amber-400">
                <span className="inline-flex items-center gap-1">
                  <ChefHat className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'th' ? activeSpecial.badgeTh : activeSpecial.badgeEn}</span>
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span className="text-rose-600 dark:text-rose-400">
                  {lang === 'th' ? activeSpecial.availableUntilTh : activeSpecial.availableUntilEn}
                </span>
                {config.scheduleMode === 'weekly' && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {isViewingTodayScheduled
                        ? lang === 'th'
                          ? `เมนูแนะนำวันนี้ (${formatDaysOfWeekLabel(activeSpecial.daysOfWeek, lang)})`
                          : `Today's Flavor (${formatDaysOfWeekLabel(activeSpecial.daysOfWeek, lang)})`
                        : formatDaysOfWeekLabel(activeSpecial.daysOfWeek, lang)}
                    </span>
                  </>
                )}
              </div>

              <h3 className={`font-black text-slate-900 dark:text-white tracking-tight leading-snug ${isSimple ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'}`}>
                {lang === 'th' ? activeSpecial.titleTh : activeSpecial.titleEn}
              </h3>

              <p className={`text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 ${isSimple ? 'text-sm' : 'text-xs'}`}>
                {lang === 'th' ? activeSpecial.descTh : activeSpecial.descEn}
              </p>

              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {lang === 'th' ? activeSpecial.flavorNotesTh : activeSpecial.flavorNotesEn}
              </p>
            </div>
          </div>

          {/* Right: Price + Rotate + Quick Order + Admin Edit */}
          <div className="flex flex-wrap md:flex-col md:items-end justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2">
              {browseIndex !== null && browseIndex !== scheduledTodayIndex && config.scheduleMode === 'weekly' && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setBrowseIndex(null);
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-black cursor-pointer whitespace-nowrap"
                >
                  {lang === 'th' ? 'กลับเมนูวันนี้' : "Today's"}
                </button>
              )}

              {items.length > 1 && (
                <div className="flex items-center gap-1 bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 rounded-xl p-0.5">
                  <button
                    type="button"
                    onClick={() => handleStepSpecial(-1)}
                    aria-label={lang === 'th' ? 'เมนูก่อนหน้า' : 'Previous special'}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-[11px] font-mono font-black text-slate-600 dark:text-slate-300 px-1 tabular-nums">
                    {activeIndex + 1}/{items.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleStepSpecial(1)}
                    aria-label={lang === 'th' ? 'เมนูพิเศษถัดไป' : 'Next special'}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {canEdit && (
                <button
                  type="button"
                  onClick={handleOpenEditor}
                  className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black text-[11px] flex items-center gap-1 hover:opacity-90 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{lang === 'th' ? 'แก้ไข' : 'Edit'}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleQuickOrder}
              className={`min-h-[42px] px-4 py-2 rounded-2xl font-black text-xs flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer whitespace-nowrap tabular-nums shadow-md ${
                justOrderedId === activeSpecial.id
                  ? 'bg-emerald-500 text-white shadow-emerald-500/20'
                  : 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/20'
              } ${isSimple ? 'min-h-[48px] text-sm px-5' : ''}`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                {justOrderedId === activeSpecial.id
                  ? lang === 'th'
                    ? '✓ เพิ่มลงตะกร้าแล้ว'
                    : '✓ Added to Cart'
                  : lang === 'th'
                  ? `สั่งเมนูพิเศษ ฿${activeSpecial.price}`
                  : `Order Special ฿${activeSpecial.price}`}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Inline Chef's Daily Special Editor Modal */}
      {isEditing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setIsEditing(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <ChefHat className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-base text-slate-900 dark:text-white">
                    {lang === 'th'
                      ? 'จัดการเมนูพิเศษประจำวัน (Chef’s Daily Special)'
                      : "Edit Chef's Daily Special Banner"}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'th'
                      ? 'ปรับชื่อเมนู คำอธิบาย ราคา หรือเพิ่มรายการหมุนเวียนประจำวันได้ทันที'
                      : 'Customize rotating soy milk flavors or seasonal pa thong ko fillings.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                aria-label="Close"
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditor} className="space-y-4">
              {/* Visibility + Add Special Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, isVisible: !prev.isVisible }))
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
                    draft.isVisible
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {draft.isVisible ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {draft.isVisible
                      ? lang === 'th'
                        ? 'แสดงบนหน้าเมนู'
                        : 'Visible on Menu'
                      : lang === 'th'
                      ? 'ซ่อนแบนเนอร์'
                      : 'Hidden on Menu'}
                  </span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        scheduleMode: prev.scheduleMode === 'weekly' ? 'manual' : 'weekly',
                      }))
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                      draft.scheduleMode === 'weekly'
                        ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {draft.scheduleMode === 'weekly'
                      ? lang === 'th'
                        ? '📅 สลับรายวันอัตโนมัติ'
                        : '📅 Weekly Schedule'
                      : lang === 'th'
                      ? '📌 ปักหมุดเมนูเดียว'
                      : '📌 Manual Pin'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        isVisible: true,
                        scheduleMode: 'weekly',
                        activeIndex: 0,
                        updatedAt: new Date().toISOString(),
                        items: DEFAULT_CHEF_SPECIALS,
                      })
                    }
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{lang === 'th' ? 'ค่าเริ่มต้น' : 'Reset'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddSpecialSlot}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'th' ? 'เพิ่มเมนูพิเศษ' : 'Add Rotating Slot'}</span>
                  </button>
                </div>
              </div>

              {/* Slot Switcher Pills inside Editor */}
              <div className="flex flex-wrap gap-2">
                {draft.items.map((slot, idx) => (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, activeIndex: idx }))}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer transition-all ${
                      draft.activeIndex === idx
                        ? 'bg-rose-500 text-white border-rose-500'
                        : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    #{idx + 1} {(lang === 'th' ? slot.titleTh : slot.titleEn).slice(0, 20)}
                    {slot.daysOfWeek && slot.daysOfWeek.length > 0
                      ? ` (${formatDaysOfWeekLabel(slot.daysOfWeek, lang)})`
                      : ''}
                  </button>
                ))}
              </div>

              {/* Active Slot Fields */}
              {draft.items[draft.activeIndex] && (
                <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-rose-500">
                      {lang === 'th'
                        ? `กำลังแก้ไขรายการ #${draft.activeIndex + 1}`
                        : `Editing Slot #${draft.activeIndex + 1}`}
                    </span>
                    {draft.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSpecialSlot(draft.activeIndex)}
                        className="text-xs font-bold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{lang === 'th' ? 'ลบรายการนี้' : 'Delete Slot'}</span>
                      </button>
                    )}
                  </div>

                  {/* Recurring Weekday Selector */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                      {lang === 'th'
                        ? 'วันที่แสดงหมุนเวียนประจำสัปดาห์'
                        : 'Recurring Days of Week'}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {WEEKDAYS_META.map((dayInfo) => {
                        const checked = Boolean(
                          draft.items[draft.activeIndex].daysOfWeek?.includes(dayInfo.day)
                        );
                        return (
                          <button
                            key={dayInfo.day}
                            type="button"
                            onClick={() => handleToggleDraftDay(draft.activeIndex, dayInfo.day)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black border cursor-pointer ${
                              checked
                                ? 'bg-rose-500 text-white border-rose-500'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            {lang === 'th' ? dayInfo.shortTh : dayInfo.shortEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {lang === 'th' ? 'ประเภทเมนู' : 'Special Type'}
                      </label>
                      <select
                        value={draft.items[draft.activeIndex].tag}
                        onChange={(e) =>
                          updateDraftItem(draft.activeIndex, {
                            tag: e.target.value as 'soymilk' | 'patongko',
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-800 dark:text-white"
                      >
                        <option value="soymilk">
                          {lang === 'th' ? '🥛 น้ำเต้าหู้รสพิเศษ' : '🥛 Limited Soy Milk Flavor'}
                        </option>
                        <option value="patongko">
                          {lang === 'th' ? '🥢 ปาท่องโก๋ไส้พิเศษ' : '🥢 Seasonal Pa Thong Ko Filling'}
                        </option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {lang === 'th' ? 'ราคา (บาท)' : 'Price (THB)'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={draft.items[draft.activeIndex].price}
                        onChange={(e) =>
                          updateDraftItem(draft.activeIndex, {
                            price: Math.max(1, Number(e.target.value) || 25),
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold text-slate-800 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {lang === 'th' ? 'ชื่อเมนู (ไทย)' : 'Title (Thai)'}
                      </label>
                      <input
                        type="text"
                        required
                        value={draft.items[draft.activeIndex].titleTh}
                        onChange={(e) =>
                          updateDraftItem(draft.activeIndex, { titleTh: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {lang === 'th' ? 'ชื่อเมนู (อังกฤษ)' : 'Title (English)'}
                      </label>
                      <input
                        type="text"
                        required
                        value={draft.items[draft.activeIndex].titleEn}
                        onChange={(e) =>
                          updateDraftItem(draft.activeIndex, { titleEn: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {lang === 'th' ? 'คำอธิบายรสชาติ (ไทย)' : 'Description (Thai)'}
                      </label>
                      <textarea
                        rows={2}
                        value={draft.items[draft.activeIndex].descTh}
                        onChange={(e) =>
                          updateDraftItem(draft.activeIndex, { descTh: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white resize-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {lang === 'th' ? 'คำอธิบายรสชาติ (อังกฤษ)' : 'Description (English)'}
                      </label>
                      <textarea
                        rows={2}
                        value={draft.items[draft.activeIndex].descEn}
                        onChange={(e) =>
                          updateDraftItem(draft.activeIndex, { descEn: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white resize-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {lang === 'th' ? 'จำนวนจำกัด / หมายเหตุ (ไทย)' : 'Availability Note (Thai)'}
                      </label>
                      <input
                        type="text"
                        value={draft.items[draft.activeIndex].availableUntilTh}
                        onChange={(e) =>
                          updateDraftItem(draft.activeIndex, { availableUntilTh: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {lang === 'th' ? 'จำนวนจำกัด / หมายเหตุ (อังกฤษ)' : 'Availability Note (English)'}
                      </label>
                      <input
                        type="text"
                        value={draft.items[draft.activeIndex].availableUntilEn}
                        onChange={(e) =>
                          updateDraftItem(draft.activeIndex, { availableUntilEn: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer"
                >
                  {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black flex items-center gap-1.5 shadow-md shadow-rose-500/20 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{lang === 'th' ? 'บันทึกเมนูพิเศษ' : 'Save Daily Special'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
