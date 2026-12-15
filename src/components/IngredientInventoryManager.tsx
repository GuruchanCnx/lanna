import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  Edit2,
  Minus,
  Package,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { db } from '../lib/firebaseMock';
import { Language } from '../lib/translations';
import { Category, IngredientCategory, IngredientItem } from '../lib/types';
import {
  isIngredientAlarmEnabled,
  playIngredientRefillAlarm,
  setIngredientAlarmEnabled,
} from '../lib/audioNotification';
import { triggerHaptic } from '../lib/haptics';

interface IngredientInventoryManagerProps {
  lang: Language;
}

const INGREDIENT_CATEGORY_LABELS: Record<
  IngredientCategory,
  { th: string; en: string }
> = {
  beans_milk: { th: 'ถั่วเหลือง & นมสด', en: 'Soybeans & Dairy' },
  flour_oil: { th: 'แป้ง & น้ำมันทอด', en: 'Flour & Frying Oil' },
  sweetener_herb: { th: 'สมุนไพร & สารให้ความหวาน', en: 'Herbs & Sweeteners' },
  toppings: { th: 'ท็อปปิ้ง & เครื่องเคียง', en: 'Toppings & Mix-Ins' },
  packaging: { th: 'บรรจุภัณฑ์', en: 'Packaging & Cups' },
};

export const IngredientInventoryManager: React.FC<IngredientInventoryManagerProps> = ({
  lang,
}) => {
  const [ingredients, setIngredients] = useState<IngredientItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'refill' | 'healthy'>('all');
  const [alarmEnabled, setAlarmEnabled] = useState<boolean>(() => isIngredientAlarmEnabled());
  const [alarmAcknowledgedSig, setAlarmAcknowledgedSig] = useState<string>('');
  const [alarmPlayingPulse, setAlarmPlayingPulse] = useState(false);
  const [toastMsg, setToastMsg] = useState<string>('');

  // Form state (Add / Edit Ingredient)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameTh, setNameTh] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [category, setCategory] = useState<IngredientCategory>('beans_milk');
  const [quantity, setQuantity] = useState<number>(20);
  const [unitTh, setUnitTh] = useState('กก.');
  const [unitEn, setUnitEn] = useState('kg');
  const [minThreshold, setMinThreshold] = useState<number>(8);
  const [targetCapacity, setTargetCapacity] = useState<number>(40);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const lastPlayedSigRef = useRef<string>('');

  const fetchIngredients = useCallback(async () => {
    const data = (await db.collection('ingredients').get()) as IngredientItem[];
    setIngredients(data);
  }, []);

  useEffect(() => {
    fetchIngredients();
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ collection?: string }>).detail;
      if (!detail || detail.collection === 'ingredients') {
        fetchIngredients();
      }
    };
    window.addEventListener('fs-data-updated', onUpdated);
    return () => window.removeEventListener('fs-data-updated', onUpdated);
  }, [fetchIngredients]);

  const lowIngredients = useMemo(
    () => ingredients.filter((ing) => ing.quantity <= ing.minThreshold),
    [ingredients]
  );

  const lowAlertSignature = useMemo(
    () =>
      lowIngredients
        .map((i) => `${i.id}:${i.quantity}`)
        .sort()
        .join('|'),
    [lowIngredients]
  );

  // Trigger refill alarm sound automatically when low-stock state changes while alarm is ON
  useEffect(() => {
    if (!alarmEnabled || lowIngredients.length === 0) return;
    if (lowAlertSignature === alarmAcknowledgedSig) return;
    if (lowAlertSignature === lastPlayedSigRef.current) return;

    lastPlayedSigRef.current = lowAlertSignature;
    const played = playIngredientRefillAlarm();
    if (played) {
      setAlarmPlayingPulse(true);
      const t = window.setTimeout(() => setAlarmPlayingPulse(false), 1200);
      return () => window.clearTimeout(t);
    }
  }, [alarmEnabled, lowIngredients.length, lowAlertSignature, alarmAcknowledgedSig]);

  const stats = useMemo(() => {
    const total = ingredients.length;
    const out = ingredients.filter((i) => i.quantity <= 0).length;
    const refill = ingredients.filter((i) => i.quantity > 0 && i.quantity <= i.minThreshold).length;
    const healthy = Math.max(0, total - out - refill);
    return { total, out, refill, healthy, needsRefillTotal: out + refill };
  }, [ingredients]);

  const filteredIngredients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ingredients.filter((ing) => {
      const matchesSearch =
        !q ||
        ing.nameTh.toLowerCase().includes(q) ||
        ing.nameEn.toLowerCase().includes(q);
      const isLow = ing.quantity <= ing.minThreshold;
      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'refill'
          ? isLow
          : !isLow;
      return matchesSearch && matchesStatus;
    });
  }, [ingredients, search, statusFilter]);

  const showNotice = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2800);
  };

  const resetForm = () => {
    setEditingId(null);
    setNameTh('');
    setNameEn('');
    setCategory('beans_milk');
    setQuantity(20);
    setUnitTh('กก.');
    setUnitEn('kg');
    setMinThreshold(8);
    setTargetCapacity(40);
  };

  const handleEditStart = (item: IngredientItem) => {
    triggerHaptic('light');
    setEditingId(item.id);
    setNameTh(item.nameTh);
    setNameEn(item.nameEn);
    setCategory(item.category);
    setQuantity(item.quantity);
    setUnitTh(item.unitTh);
    setUnitEn(item.unitEn);
    setMinThreshold(item.minThreshold);
    setTargetCapacity(item.targetCapacity);
  };

  const handleAdjustQuantity = async (item: IngredientItem, delta: number) => {
    triggerHaptic('light');
    const updated = await db.restockIngredient(item.id, delta, 'delta');
    await fetchIngredients();
    if (updated && updated.quantity <= updated.minThreshold && alarmEnabled) {
      playIngredientRefillAlarm(true);
      setAlarmPlayingPulse(true);
      window.setTimeout(() => setAlarmPlayingPulse(false), 1200);
    }
  };

  const handleRefillToTarget = async (item: IngredientItem) => {
    triggerHaptic('success');
    await db.restockIngredient(item.id, item.targetCapacity, 'set');
    await fetchIngredients();
    showNotice(
      lang === 'th'
        ? `เติมวัตถุดิบ "${item.nameTh}" เต็มความจุ (${item.targetCapacity} ${item.unitTh}) แล้ว`
        : `Refilled "${item.nameEn}" to ${item.targetCapacity} ${item.unitEn}`
    );
  };

  const handleRefillAllLow = async () => {
    const count = await db.refillAllLowIngredients();
    await fetchIngredients();
    if (count > 0) {
      triggerHaptic('success');
      showNotice(
        lang === 'th'
          ? `เติมวัตถุดิบที่ต้องรีฟิลทั้งหมด ${count} รายการเรียบร้อย`
          : `Refilled ${count} low ingredients to target capacity`
      );
    }
  };

  const handleToggleAlarm = () => {
    const next = !alarmEnabled;
    setAlarmEnabled(next);
    setIngredientAlarmEnabled(next);
    triggerHaptic('light');
    if (next) {
      playIngredientRefillAlarm(true);
    }
  };

  const handleTestAlarm = () => {
    triggerHaptic('warning');
    playIngredientRefillAlarm(true);
    setAlarmPlayingPulse(true);
    window.setTimeout(() => setAlarmPlayingPulse(false), 1200);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameTh.trim() || !nameEn.trim()) return;

    const linkedCategories: Category[] =
      category === 'beans_milk'
        ? ['soymilk', 'milk', 'beverages']
        : category === 'flour_oil'
        ? ['snacks', 'donuts', 'toast']
        : category === 'sweetener_herb'
        ? ['ginger', 'sauces', 'soymilk']
        : category === 'toppings'
        ? ['toppings', 'soymilk']
        : ['soymilk', 'snacks', 'fruit'];

    const payload = {
      nameTh: nameTh.trim(),
      nameEn: nameEn.trim(),
      category,
      quantity: Math.max(0, Number(quantity) || 0),
      unitTh: unitTh.trim() || 'กก.',
      unitEn: unitEn.trim() || 'kg',
      minThreshold: Math.max(0, Number(minThreshold) || 0),
      targetCapacity: Math.max(1, Number(targetCapacity) || 10),
      linkedCategories,
      updatedAt: new Date().toISOString(),
    };

    if (editingId) {
      await db.collection('ingredients').doc(editingId).set(payload);
      showNotice(
        lang === 'th' ? 'อัปเดตข้อมูลวัตถุดิบแล้ว' : 'Ingredient updated!'
      );
    } else {
      await db.collection('ingredients').add(payload);
      showNotice(
        lang === 'th' ? 'เพิ่มวัตถุดิบใหม่เรียบร้อย' : 'New ingredient added!'
      );
    }

    triggerHaptic('success');
    resetForm();
    await fetchIngredients();
  };

  const handleConfirmDelete = async () => {
    if (!deletingId) return;
    await db.collection('ingredients').doc(deletingId).delete();
    setDeletingId(null);
    triggerHaptic('medium');
    await fetchIngredients();
    showNotice(lang === 'th' ? 'ลบรายการวัตถุดิบแล้ว' : 'Ingredient deleted');
  };

  return (
    <div className="space-y-5">
      {toastMsg && (
        <div className="p-3 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-black flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Refill Alert & Sound Alarm Control Banner */}
      <div
        className={`rounded-3xl p-4 sm:p-5 border transition-colors ${
          lowIngredients.length > 0
            ? 'bg-rose-500/8 border-rose-500/30'
            : 'bg-emerald-500/8 border-emerald-500/25'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                lowIngredients.length > 0
                  ? 'bg-rose-500 text-white shadow-md shadow-rose-500/25'
                  : 'bg-emerald-500 text-white'
              } ${alarmPlayingPulse ? 'scale-110 transition-transform' : ''}`}
            >
              {lowIngredients.length > 0 ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <CheckCircle2 className="w-5 h-5" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                  {lowIngredients.length > 0
                    ? lang === 'th'
                      ? `แจ้งเตือนวัตถุดิบต้องเติมสต็อก (${lowIngredients.length} รายการ)`
                      : `Ingredient Refill Alert (${lowIngredients.length} Below Threshold)`
                    : lang === 'th'
                    ? 'คลังวัตถุดิบพร้อมปรุงทุกรายการ'
                    : 'All Kitchen Ingredients Well Stocked'}
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {lowIngredients.length > 0
                  ? lowIngredients
                      .map(
                        (i) =>
                          `${lang === 'th' ? i.nameTh : i.nameEn} (${i.quantity}/${i.minThreshold} ${lang === 'th' ? i.unitTh : i.unitEn})`
                      )
                      .join(' · ')
                  : lang === 'th'
                  ? 'เมื่อวัตถุดิบลดต่ำกว่าเกณฑ์ขั้นต่ำ ระบบจะส่งเสียงเตือนอัตโนมัติ'
                  : 'Automatic audible alarm triggers whenever an ingredient drops to or below its minimum threshold.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleAlarm}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border cursor-pointer transition-all whitespace-nowrap ${
                alarmEnabled
                  ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 border-rose-300 dark:border-rose-700'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
              }`}
            >
              {alarmEnabled ? (
                <Bell className="w-3.5 h-3.5" />
              ) : (
                <BellOff className="w-3.5 h-3.5" />
              )}
              <span>
                {alarmEnabled
                  ? lang === 'th'
                    ? 'เสียงเตือน: เปิด'
                    : 'Alarm: ON'
                  : lang === 'th'
                  ? 'เสียงเตือน: ปิด'
                  : 'Alarm: OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleTestAlarm}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black flex items-center gap-1.5 hover:border-rose-400 cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5 text-rose-500" />
              <span>{lang === 'th' ? 'ทดสอบเสียงเตือน' : 'Test Alarm'}</span>
            </button>

            {lowIngredients.length > 0 && lowAlertSignature !== alarmAcknowledgedSig && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setAlarmAcknowledgedSig(lowAlertSignature);
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-black cursor-pointer whitespace-nowrap"
              >
                {lang === 'th' ? 'รับทราบแจ้งเตือน' : 'Acknowledge'}
              </button>
            )}

            {lowIngredients.length > 0 && (
              <button
                type="button"
                onClick={handleRefillAllLow}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {lang === 'th' ? 'เติมเต็มทุกรายการที่ใกล้หมด' : 'Refill All Low'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="liquid-glass-card rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <Package className="w-3.5 h-3.5" />
            <span>{lang === 'th' ? 'วัตถุดิบทั้งหมด' : 'Total Ingredients'}</span>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {stats.total}
          </div>
        </div>

        <div className="liquid-glass-card rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{lang === 'th' ? 'ระดับปกติ' : 'Healthy Level'}</span>
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {stats.healthy}
          </div>
        </div>

        <div className="liquid-glass-card rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{lang === 'th' ? 'ถึงจุดต้องเติม' : 'Refill Needed'}</span>
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            {stats.refill}
          </div>
        </div>

        <div className="liquid-glass-card rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>{lang === 'th' ? 'หมดคลัง (0)' : 'Depleted (0)'}</span>
          </div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {stats.out}
          </div>
        </div>
      </div>

      {/* Main Split: List + Add/Edit Form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 liquid-glass-card rounded-3xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'th'
                  ? 'ค้นหาวัตถุดิบ (เช่น ถั่วเหลือง, น้ำมัน, ไข่มุก)...'
                  : 'Search ingredients (soybeans, oil, boba)...'
              }
              className="flex-1 px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />

            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/70 dark:border-slate-800">
              {(
                [
                  { id: 'all', th: 'ทั้งหมด', en: 'All' },
                  { id: 'refill', th: `ต้องเติม (${stats.needsRefillTotal})`, en: `Refill (${stats.needsRefillTotal})` },
                  { id: 'healthy', th: 'ปกติ', en: 'Healthy' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer whitespace-nowrap transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {lang === 'th' ? tab.th : tab.en}
                </button>
              ))}
            </div>
          </div>

          {filteredIngredients.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              {lang === 'th'
                ? 'ไม่พบรายการวัตถุดิบที่ตรงกับการค้นหา'
                : 'No ingredients match your current filter.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredIngredients.map((item) => {
                const isDepleted = item.quantity <= 0;
                const isLow = item.quantity <= item.minThreshold;
                const ratio = Math.min(
                  100,
                  Math.max(0, Math.round((item.quantity / Math.max(1, item.targetCapacity)) * 100))
                );
                const unitLabel = lang === 'th' ? item.unitTh : item.unitEn;

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl border transition-all space-y-3 ${
                      isDepleted
                        ? 'border-rose-500/40 bg-rose-500/6'
                        : isLow
                        ? 'border-amber-500/40 bg-amber-500/6'
                        : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-black text-sm text-slate-900 dark:text-white truncate">
                            {lang === 'th' ? item.nameTh : item.nameEn}
                          </h4>
                          <span
                            className={`text-[11px] font-black inline-flex items-center gap-1 ${
                              isDepleted
                                ? 'text-rose-600 dark:text-rose-400'
                                : isLow
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {isDepleted ? (
                              <>
                                <ShieldAlert className="w-3.5 h-3.5" />
                                <span>{lang === 'th' ? 'หมดคลัง' : 'Out'}</span>
                              </>
                            ) : isLow ? (
                              <>
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>{lang === 'th' ? 'ต้องเติมทันที' : 'Refill Needed'}</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{lang === 'th' ? 'พร้อมใช้' : 'Healthy'}</span>
                              </>
                            )}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5 flex flex-wrap items-center gap-1.5 tabular-nums">
                          <span>
                            {lang === 'th'
                              ? INGREDIENT_CATEGORY_LABELS[item.category].th
                              : INGREDIENT_CATEGORY_LABELS[item.category].en}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {lang === 'th'
                              ? `แจ้งเตือนเมื่อ ≤ ${item.minThreshold} ${unitLabel}`
                              : `Alert at ≤ ${item.minThreshold} ${unitLabel}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {lang === 'th'
                              ? `ความจุเต็ม ${item.targetCapacity} ${unitLabel}`
                              : `Target ${item.targetCapacity} ${unitLabel}`}
                          </span>
                        </div>
                      </div>

                      <div className="text-left sm:text-right tabular-nums shrink-0">
                        <span
                          className={`text-xl font-black font-mono ${
                            isDepleted
                              ? 'text-rose-600 dark:text-rose-400'
                              : isLow
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {item.quantity}
                        </span>{' '}
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                          {unitLabel}
                        </span>
                      </div>
                    </div>

                    {/* Fill level progress bar */}
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isDepleted
                            ? 'bg-rose-500'
                            : isLow
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${ratio}%` }}
                      />
                    </div>

                    {/* Quick quantity adjustment + refill controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1">
                        <button
                          type="button"
                          onClick={() => handleAdjustQuantity(item, -1)}
                          disabled={item.quantity <= 0}
                          className="px-2 py-1 rounded-lg text-xs font-black text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer flex items-center"
                          title="-1"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustQuantity(item, 1)}
                          className="px-2 py-1 rounded-lg text-[11px] font-black text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer tabular-nums"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustQuantity(item, 5)}
                          className="px-2 py-1 rounded-lg text-[11px] font-black text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer tabular-nums"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustQuantity(item, 10)}
                          className="px-2 py-1 rounded-lg text-[11px] font-black text-rose-500 hover:bg-rose-500/10 cursor-pointer tabular-nums"
                        >
                          +10
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {item.quantity < item.targetCapacity && (
                          <button
                            type="button"
                            onClick={() => handleRefillToTarget(item)}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer transition-all active:scale-95 whitespace-nowrap ${
                              isLow
                                ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-xs'
                                : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                            }`}
                          >
                            {lang === 'th'
                              ? `เติมเต็ม (${item.targetCapacity} ${unitLabel})`
                              : `Refill (${item.targetCapacity} ${unitLabel})`}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleEditStart(item)}
                          className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-500 cursor-pointer"
                          title={lang === 'th' ? 'แก้ไข' : 'Edit'}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(item.id)}
                          className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-600 cursor-pointer"
                          title={lang === 'th' ? 'ลบ' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Add / Edit Ingredient Form */}
        <div className="liquid-glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-rose-500" />
              <span>
                {editingId
                  ? lang === 'th'
                    ? 'แก้ไขข้อมูลวัตถุดิบ'
                    : 'Edit Ingredient'
                  : lang === 'th'
                  ? 'เพิ่มวัตถุดิบใหม่'
                  : 'Add Ingredient'}
              </span>
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <form onSubmit={handleSubmitForm} className="space-y-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {lang === 'th' ? 'ชื่อวัตถุดิบ (ไทย)' : 'Ingredient Name (TH)'}
              </label>
              <input
                type="text"
                required
                value={nameTh}
                onChange={(e) => setNameTh(e.target.value)}
                placeholder="เช่น น้ำตาลทรายแดงออร์แกนิก"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {lang === 'th' ? 'ชื่อวัตถุดิบ (อังกฤษ)' : 'Ingredient Name (EN)'}
              </label>
              <input
                type="text"
                required
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="e.g. Organic Brown Sugar"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {lang === 'th' ? 'หมวดวัตถุดิบ' : 'Category'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as IngredientCategory)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
              >
                {Object.entries(INGREDIENT_CATEGORY_LABELS).map(([k, labels]) => (
                  <option key={k} value={k}>
                    {lang === 'th' ? labels.th : labels.en}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'th' ? 'หน่วย (ไทย)' : 'Unit (TH)'}
                </label>
                <input
                  type="text"
                  required
                  value={unitTh}
                  onChange={(e) => setUnitTh(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'th' ? 'หน่วย (อังกฤษ)' : 'Unit (EN)'}
                </label>
                <input
                  type="text"
                  required
                  value={unitEn}
                  onChange={(e) => setUnitEn(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'th' ? 'คงเหลือ' : 'Current Qty'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold text-slate-800 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                  {lang === 'th' ? 'จุดเตือนเติม' : 'Alert Min'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  required
                  value={minThreshold}
                  onChange={(e) => setMinThreshold(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold text-slate-800 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                  {lang === 'th' ? 'เป้าหมายเต็ม' : 'Target Full'}
                </label>
                <input
                  type="number"
                  step="1"
                  min={1}
                  required
                  value={targetCapacity}
                  onChange={(e) => setTargetCapacity(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold text-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black cursor-pointer shadow-sm"
              >
                {editingId
                  ? lang === 'th'
                    ? 'บันทึกการแก้ไข'
                    : 'Save Changes'
                  : lang === 'th'
                  ? 'เพิ่มวัตถุดิบ'
                  : 'Add Ingredient'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer"
                >
                  {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deletingId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setDeletingId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-center space-y-4"
          >
            <div className="inline-flex p-3 bg-rose-500/10 text-rose-500 rounded-full">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-black text-base text-slate-900 dark:text-white">
                {lang === 'th' ? 'ยืนยันการลบวัตถุดิบ?' : 'Delete Ingredient?'}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {lang === 'th'
                  ? 'ข้อมูลวัตถุดิบนี้จะถูกลบออกจากคลังและแจ้งเตือนสต็อก'
                  : 'This ingredient will be permanently removed from inventory alerts.'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black cursor-pointer"
              >
                {lang === 'th' ? 'ลบรายการ' : 'Delete'}
              </button>
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                {lang === 'th' ? 'ยกเลิก' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
