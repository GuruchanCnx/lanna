import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChefHat,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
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

const buildSpecialSlotId = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

interface ChefSpecialScheduleAdminProps {
  lang: Language;
}

export const ChefSpecialScheduleAdmin: React.FC<ChefSpecialScheduleAdminProps> = ({
  lang,
}) => {
  const [config, setConfig] = useState<ChefSpecialConfig>(() => getStoreSettings().chefSpecial);
  const [selectedIdx, setSelectedIdx] = useState<number>(() =>
    getTodaysScheduledSpecialIndex(getStoreSettings().chefSpecial)
  );
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    const sync = () => {
      setConfig(getStoreSettings().chefSpecial);
    };
    window.addEventListener('store-settings-updated', sync);
    return () => window.removeEventListener('store-settings-updated', sync);
  }, []);

  const todayDayNum = new Date().getDay();
  const safeIdx = Math.max(0, Math.min(config.items.length - 1, selectedIdx));
  const selectedItem = config.items[safeIdx];

  const handlePersist = (nextConfig: ChefSpecialConfig) => {
    const current = getStoreSettings();
    const updated: ChefSpecialConfig = {
      ...nextConfig,
      updatedAt: new Date().toISOString(),
    };
    setConfig(updated);
    saveStoreSettings({ ...current, chefSpecial: updated });
    triggerHaptic('success');
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2400);
  };

  const updateSlot = (idx: number, patch: Partial<ChefSpecialItem>) => {
    setConfig((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const toggleDayForSlot = (slotIdx: number, dayNum: number) => {
    triggerHaptic('light');
    setConfig((prev) => {
      const target = prev.items[slotIdx];
      const currentDays = target.daysOfWeek || [];
      const isAlreadyAssigned = currentDays.includes(dayNum);

      const nextItems = prev.items.map((item, i) => {
        const existingDays = item.daysOfWeek || [];
        if (i === slotIdx) {
          return {
            ...item,
            daysOfWeek: isAlreadyAssigned
              ? existingDays.filter((d) => d !== dayNum)
              : [...existingDays, dayNum],
          };
        }
        // When assigning dayNum to slotIdx, reassign cleanly from any other slot so each weekday stays unambiguous
        if (!isAlreadyAssigned && existingDays.includes(dayNum)) {
          return {
            ...item,
            daysOfWeek: existingDays.filter((d) => d !== dayNum),
          };
        }
        return item;
      });

      return { ...prev, items: nextItems };
    });
  };

  const handleSelectWeekdayCard = (dayNum: number) => {
    triggerHaptic('light');
    const existingSlotIdx = config.items.findIndex(
      (it) => Array.isArray(it.daysOfWeek) && it.daysOfWeek.includes(dayNum)
    );
    if (existingSlotIdx !== -1) {
      setSelectedIdx(existingSlotIdx);
      return;
    }

    // Create a dedicated customizable flavor slot for this day if none is assigned yet
    const dayMeta = WEEKDAYS_META.find((d) => d.day === dayNum);
    const newItem: ChefSpecialItem = {
      id: buildSpecialSlotId(`special-day-${dayNum}`),
      badgeTh: `เมนูพิเศษ${dayMeta?.fullTh || ''} · Recurring Special`,
      badgeEn: `Chef's ${dayMeta?.fullEn || 'Daily'} Special`,
      titleTh: `น้ำเต้าหู้สูตรพิเศษประจำ${dayMeta?.fullTh || 'วัน'}`,
      titleEn: `${dayMeta?.fullEn || 'Daily'} Signature Soy Milk`,
      descTh: 'น้ำเต้าหู้คั้นสดรสพิเศษหมุนเวียนประจำสัปดาห์ ชงสดใหม่ทุกเช้าและเย็น',
      descEn: 'Freshly pressed recurring weekly soy milk flavor crafted for today.',
      flavorNotesTh: 'คั้นสด 100% · สูตรหมุนเวียนประจำสัปดาห์',
      flavorNotesEn: '100% Freshly Pressed · Weekly Rotation',
      price: 25,
      tag: 'soymilk',
      availableUntilTh: `เฉพาะ${dayMeta?.fullTh || 'วันนี้'}`,
      availableUntilEn: `Every ${dayMeta?.fullEn || 'day'}`,
      daysOfWeek: [dayNum],
    };
    setConfig((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    setSelectedIdx(config.items.length);
  };

  const handleAddFlavor = () => {
    triggerHaptic('light');
    const newItem: ChefSpecialItem = {
      id: buildSpecialSlotId('special'),
      badgeTh: 'เมนูพิเศษประจำวัน · Limited Edition',
      badgeEn: "Chef's Daily Special · Limited Edition",
      titleTh: 'น้ำเต้าหู้รสพิเศษประจำสัปดาห์',
      titleEn: 'Seasonal Craft Soy Milk Flavor',
      descTh: 'น้ำเต้าหู้คั้นสดออร์แกนิกผสมวัตถุดิบคัดพิเศษจากเชียงใหม่',
      descEn: 'Freshly brewed organic soy milk infused with seasonal Chiang Mai ingredients.',
      flavorNotesTh: 'คั้นสดประจำวัน · จำนวนจำกัด',
      flavorNotesEn: 'Fresh Daily Batch · Limited Cups',
      price: 25,
      tag: 'soymilk',
      availableUntilTh: 'จำกัด 30 แก้ว',
      availableUntilEn: 'Limited 30 cups',
      daysOfWeek: [],
    };
    setConfig((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    setSelectedIdx(config.items.length);
  };

  const handleRemoveSlot = (idx: number) => {
    if (config.items.length <= 1) return;
    triggerHaptic('light');
    setConfig((prev) => {
      const nextItems = prev.items.filter((_, i) => i !== idx);
      return {
        ...prev,
        activeIndex: Math.min(prev.activeIndex, nextItems.length - 1),
        items: nextItems,
      };
    });
    setSelectedIdx((prev) => Math.max(0, Math.min(config.items.length - 2, prev)));
  };

  const handleResetDefaults = () => {
    const resetConfig: ChefSpecialConfig = {
      isVisible: true,
      scheduleMode: 'weekly',
      activeIndex: 0,
      updatedAt: new Date().toISOString(),
      items: DEFAULT_CHEF_SPECIALS,
    };
    setSelectedIdx(getTodaysScheduledSpecialIndex(resetConfig));
    handlePersist(resetConfig);
  };

  return (
    <div className="space-y-6">
      {savedToast && (
        <div className="p-3 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-black flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            {lang === 'th'
              ? 'บันทึกตารางเมนูพิเศษประจำสัปดาห์เรียบร้อยแล้ว! อัปเดตบนหน้าเมนูทันที'
              : "Weekly Chef's Daily Special schedule saved and live on Menu!"}
          </span>
        </div>
      )}

      {/* Header Controls */}
      <div className="liquid-glass-card rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-base text-slate-900 dark:text-white">
              {lang === 'th'
                ? 'ตารางหมุนเวียนเมนูพิเศษประจำสัปดาห์ (Chef’s Daily Special)'
                : "Chef's Daily Special Recurring Weekly Schedule"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'th'
                ? 'ตั้งค่ารสชาติน้ำเต้าหู้หรือปาท่องโก๋พิเศษให้สลับแสดงอัตโนมัติตามวันจันทร์–อาทิตย์'
                : 'Schedule rotating soy milk flavors or seasonal pa thong ko fillings for each day of the week.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Schedule Mode Switch */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() =>
                setConfig((prev) => ({ ...prev, scheduleMode: 'weekly' }))
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-colors whitespace-nowrap ${
                config.scheduleMode === 'weekly'
                  ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {lang === 'th' ? 'สลับอัตโนมัติรายวัน' : 'Auto Weekly Rotation'}
            </button>
            <button
              type="button"
              onClick={() =>
                setConfig((prev) => ({ ...prev, scheduleMode: 'manual' }))
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-colors whitespace-nowrap ${
                config.scheduleMode === 'manual'
                  ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {lang === 'th' ? 'ปักหมุดเมนูเดียว' : 'Manual Pin'}
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setConfig((prev) => ({ ...prev, isVisible: !prev.isVisible }))
            }
            className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
              config.isVisible
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {config.isVisible ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>
              {config.isVisible
                ? lang === 'th'
                  ? 'แสดงบนหน้าเมนู'
                  : 'Visible'
                : lang === 'th'
                ? 'ซ่อนอยู่'
                : 'Hidden'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{lang === 'th' ? 'รีเซ็ต 7 วัน' : 'Reset 7 Days'}</span>
          </button>
        </div>
      </div>

      {/* 7-Day Weekly Planner Grid (Mon - Sun) */}
      <div className="liquid-glass-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-black text-xs text-slate-700 dark:text-slate-200">
            {lang === 'th'
              ? 'ปฏิทินรสชาติประจำสัปดาห์ (คลิกวันเพื่อแก้ไขหรือปรับแต่งเมนู)'
              : 'Weekly Flavor Calendar (Click any day to inspect or customize)'}
          </h4>
          <span className="text-[11px] font-bold text-slate-400">
            {config.scheduleMode === 'weekly'
              ? lang === 'th'
                ? 'เปิดใช้งานสลับอัตโนมัติ'
                : 'Auto-rotating daily'
              : lang === 'th'
              ? 'โหมดปักหมุดเมนูหลัก'
              : 'Manual pin active'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {WEEKDAYS_META.map((dayInfo) => {
            const assignedIdx = config.items.findIndex(
              (it) => Array.isArray(it.daysOfWeek) && it.daysOfWeek.includes(dayInfo.day)
            );
            const assigned = assignedIdx !== -1 ? config.items[assignedIdx] : null;
            const isToday = dayInfo.day === todayDayNum;
            const isSelected = assignedIdx !== -1 && assignedIdx === safeIdx;

            return (
              <button
                key={dayInfo.day}
                type="button"
                onClick={() => handleSelectWeekdayCard(dayInfo.day)}
                className={`text-left p-3 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between min-h-[104px] ${
                  isSelected
                    ? 'border-rose-500 bg-rose-500/8 shadow-sm'
                    : isToday
                    ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/20'
                    : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:border-rose-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    {lang === 'th' ? dayInfo.fullTh : dayInfo.shortEn}
                  </span>
                  {isToday && (
                    <span className="text-[10px] font-black text-amber-600 dark:text-amber-400">
                      {lang === 'th' ? 'วันนี้' : 'Today'}
                    </span>
                  )}
                </div>

                {assigned ? (
                  <div className="space-y-1 mt-2">
                    <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 line-clamp-2 leading-snug">
                      {lang === 'th' ? assigned.titleTh : assigned.titleEn}
                    </p>
                    <p className="text-[10px] font-mono font-black text-rose-500 tabular-nums">
                      ฿{assigned.price} · {assigned.tag === 'soymilk' ? 'Soy Milk' : 'Pa Thong Ko'}
                    </p>
                  </div>
                ) : (
                  <div className="mt-2 text-[11px] font-semibold text-slate-400">
                    {lang === 'th' ? '+ กำหนดเมนู' : '+ Assign flavor'}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Flavor Library + Day-of-Week Customizer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left: List of Rotating Flavor Slots */}
        <div className="liquid-glass-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
              <ChefHat className="w-4 h-4 text-amber-500" />
              <span>{lang === 'th' ? 'รายการรสชาติพิเศษ' : 'Flavor Library'}</span>
            </h4>
            <button
              type="button"
              onClick={handleAddFlavor}
              className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'th' ? 'เพิ่มรสชาติ' : 'Add Flavor'}</span>
            </button>
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {config.items.map((slot, idx) => {
              const isSel = idx === safeIdx;
              const daysLabel = formatDaysOfWeekLabel(slot.daysOfWeek, lang);
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setSelectedIdx(idx);
                  }}
                  className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer space-y-1 ${
                    isSel
                      ? 'border-rose-500 bg-rose-500/8'
                      : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-xs text-slate-900 dark:text-white truncate">
                      #{idx + 1} {lang === 'th' ? slot.titleTh : slot.titleEn}
                    </span>
                    <span className="text-[11px] font-mono font-black text-rose-500 tabular-nums shrink-0">
                      ฿{slot.price}
                    </span>
                  </div>
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    {daysLabel}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Edit Selected Flavor + Recurring Days Picker */}
        {selectedItem && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handlePersist(config);
            }}
            className="lg:col-span-2 liquid-glass-card rounded-3xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-rose-500" />
                <h4 className="font-black text-sm text-slate-900 dark:text-white">
                  {lang === 'th'
                    ? `ตั้งค่าเมนูพิเศษ #${safeIdx + 1}`
                    : `Customize Special Flavor #${safeIdx + 1}`}
                </h4>
              </div>

              <div className="flex items-center gap-2">
                {config.scheduleMode === 'manual' && (
                  <button
                    type="button"
                    onClick={() =>
                      handlePersist({ ...config, activeIndex: safeIdx })
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                      config.activeIndex === safeIdx
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {config.activeIndex === safeIdx
                      ? lang === 'th'
                        ? '✓ กำลังปักหมุดอยู่'
                        : '✓ Pinned Active'
                      : lang === 'th'
                      ? 'ปักหมุดแสดงเมนูนี้'
                      : 'Pin as Active'}
                  </button>
                )}

                {config.items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSlot(safeIdx)}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'th' ? 'ลบ' : 'Delete'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Recurring Weekday Assignment */}
            <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
              <label className="text-xs font-black text-slate-800 dark:text-white block">
                {lang === 'th'
                  ? 'เลือกวันที่แสดงหมุนเวียนประจำสัปดาห์ (Recurring Days)'
                  : 'Recurring Days of Week'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS_META.map((dayInfo) => {
                  const checked = Boolean(selectedItem.daysOfWeek?.includes(dayInfo.day));
                  return (
                    <button
                      key={dayInfo.day}
                      type="button"
                      onClick={() => toggleDayForSlot(safeIdx, dayInfo.day)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer transition-all ${
                        checked
                          ? 'bg-rose-500 text-white border-rose-500 shadow-xs'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-rose-300'
                      }`}
                    >
                      {lang === 'th' ? dayInfo.fullTh : dayInfo.shortEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'th' ? 'ประเภทเมนู' : 'Menu Category Tag'}
                </label>
                <select
                  value={selectedItem.tag}
                  onChange={(e) =>
                    updateSlot(safeIdx, {
                      tag: e.target.value as 'soymilk' | 'patongko',
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-800 dark:text-white"
                >
                  <option value="soymilk">
                    {lang === 'th' ? '🥛 น้ำเต้าหู้รสพิเศษ' : '🥛 Rotating Soy Milk Flavor'}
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
                  value={selectedItem.price}
                  onChange={(e) =>
                    updateSlot(safeIdx, {
                      price: Math.max(1, Number(e.target.value) || 25),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold text-slate-800 dark:text-white"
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
                  value={selectedItem.titleTh}
                  onChange={(e) => updateSlot(safeIdx, { titleTh: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'th' ? 'ชื่อเมนู (อังกฤษ)' : 'Title (English)'}
                </label>
                <input
                  type="text"
                  required
                  value={selectedItem.titleEn}
                  onChange={(e) => updateSlot(safeIdx, { titleEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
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
                  value={selectedItem.descTh}
                  onChange={(e) => updateSlot(safeIdx, { descTh: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white resize-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'th' ? 'คำอธิบายรสชาติ (อังกฤษ)' : 'Description (English)'}
                </label>
                <textarea
                  rows={2}
                  value={selectedItem.descEn}
                  onChange={(e) => updateSlot(safeIdx, { descEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white resize-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'th' ? 'จุดเด่น / รสสัมผัส (ไทย)' : 'Flavor Notes (Thai)'}
                </label>
                <input
                  type="text"
                  value={selectedItem.flavorNotesTh}
                  onChange={(e) =>
                    updateSlot(safeIdx, { flavorNotesTh: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'th' ? 'จุดเด่น / รสสัมผัส (อังกฤษ)' : 'Flavor Notes (English)'}
                </label>
                <input
                  type="text"
                  value={selectedItem.flavorNotesEn}
                  onChange={(e) =>
                    updateSlot(safeIdx, { flavorNotesEn: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'th' ? 'หมายเหตุจำนวนจำกัด (ไทย)' : 'Availability Note (Thai)'}
                </label>
                <input
                  type="text"
                  value={selectedItem.availableUntilTh}
                  onChange={(e) =>
                    updateSlot(safeIdx, { availableUntilTh: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'th' ? 'หมายเหตุจำนวนจำกัด (อังกฤษ)' : 'Availability Note (English)'}
                </label>
                <input
                  type="text"
                  value={selectedItem.availableUntilEn}
                  onChange={(e) =>
                    updateSlot(safeIdx, { availableUntilEn: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black flex items-center gap-2 shadow-md shadow-rose-500/20 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>
                  {lang === 'th'
                    ? 'บันทึกตารางเมนูพิเศษ'
                    : 'Save Weekly Special Schedule'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
