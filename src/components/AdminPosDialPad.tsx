import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  CheckCircle2,
  Coffee,
  Delete,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Banknote,
  QrCode,
  ChefHat,
  AlertTriangle,
} from 'lucide-react';
import { CartItem, Order, Product } from '../lib/types';
import { Language } from '../lib/translations';
import { db } from '../lib/firebaseMock';
import { triggerHaptic } from '../lib/haptics';
import {
  TOPPING_CHOICES,
  DEFAULT_MIX_TOPPING_PRICE,
  calculateToppingsSurcharge,
  formatSelectedToppings,
  getCartItemUnitPrice,
} from '../lib/toppings';
import { isKdsBellEnabled, playKitchenOrderBell } from '../lib/audioNotification';

interface AdminPosDialPadProps {
  products: Product[];
  lang: Language;
  onOrderCreated: () => Promise<void> | void;
  onOpenKds?: () => void;
}

type KeypadMode = 'tender' | 'qty';

const POS_CATEGORIES: { id: string; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'all', labelTh: 'ทั้งหมด', labelEn: 'All', icon: '✨' },
  { id: 'snacks', labelTh: 'ปาท่องโก๋/ขนม', labelEn: 'Snacks', icon: '🥢' },
  { id: 'soymilk', labelTh: 'น้ำเต้าหู้', labelEn: 'Soymilk', icon: '🥛' },
  { id: 'milk', labelTh: 'นมสด', labelEn: 'Fresh Milk', icon: '🍶' },
  { id: 'drinks', labelTh: 'ชา/กาแฟ', labelEn: 'Drinks', icon: '🧋' },
  { id: 'ginger', labelTh: 'น้ำขิง', labelEn: 'Ginger', icon: '🫚' },
  { id: 'toast', labelTh: 'ปังปิ้ง', labelEn: 'Toast', icon: '🍞' },
  { id: 'sauces', labelTh: 'สังขยา/ซอส', labelEn: 'Sauces', icon: '🍯' },
];

export const AdminPosDialPad: React.FC<AdminPosDialPadProps> = ({
  products,
  lang,
  onOrderCreated,
  onOpenKds,
}) => {
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [ticket, setTicket] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'promptpay'>('cash');
  const [bringVessel, setBringVessel] = useState(false);

  // Beverage preset strip for quick counter entry
  const [bevTemp, setBevTemp] = useState<'hot' | 'cold'>('hot');
  const [bevToppingsMode, setBevToppingsMode] = useState<'none' | 'with'>('none');
  const [selectedToppings, setSelectedToppings] = useState<string[]>([]);

  // Large Numeric Dial Pad state
  const [keypadMode, setKeypadMode] = useState<KeypadMode>('tender');
  const [tenderInput, setTenderInput] = useState<string>('');
  const [qtyInput, setQtyInput] = useState<string>('1');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastCompletedOrder, setLastCompletedOrder] = useState<{
    order: Order;
    paid: number;
    change: number;
  } | null>(null);

  const visibleProducts = useMemo(() => {
    const filtered =
      selectedCat === 'all'
        ? products
        : products.filter((p) => p.category === selectedCat);
    return filtered;
  }, [products, selectedCat]);

  const isDrinkProduct = (p: Product) =>
    Boolean(p.isBeverage) ||
    ['beverages', 'soymilk', 'milk', 'drinks', 'ginger'].includes(p.category);

  const getProductQtyInTicket = (productId: string) =>
    ticket
      .filter((item) => item.product.id === productId)
      .reduce((sum, item) => sum + item.quantity, 0);

  const beverageCount = useMemo(
    () =>
      ticket.reduce(
        (sum, item) => (isDrinkProduct(item.product) ? sum + item.quantity : sum),
        0
      ),
    [ticket]
  );

  const subtotal = useMemo(
    () =>
      ticket.reduce(
        (sum, item) => sum + getCartItemUnitPrice(item) * item.quantity,
        0
      ),
    [ticket]
  );
  const posPresetToppingsSurcharge = useMemo(
    () =>
      calculateToppingsSurcharge({
        toppings: bevToppingsMode,
        selectedToppings,
      }),
    [bevToppingsMode, selectedToppings]
  );
  const vesselDiscount = bringVessel ? beverageCount * 2 : 0;
  const total = Math.max(0, subtotal - vesselDiscount);

  const cashTendered = Number(tenderInput || '0');
  const changeDue = Math.max(0, cashTendered - total);
  const cashShort = paymentMethod === 'cash' && total > 0 && cashTendered > 0 && cashTendered < total;

  const activeAddQty = Math.max(1, Math.min(99, parseInt(qtyInput || '1', 10) || 1));

  const handleDialDigit = (digit: string) => {
    triggerHaptic('light');
    setErrorMsg(null);
    if (keypadMode === 'tender') {
      setTenderInput((prev) => {
        if (prev === '0' && (digit === '0' || digit === '00')) return '0';
        const next = (prev === '0' ? '' : prev) + digit;
        return next.length > 6 ? prev : next;
      });
    } else {
      setQtyInput((prev) => {
        const base = prev === '1' && digit !== '0' && digit !== '00' ? '' : prev;
        const next = (base === '0' ? '' : base) + digit;
        const parsed = parseInt(next || '1', 10);
        if (Number.isNaN(parsed) || parsed > 99) return prev;
        return String(Math.max(1, parsed));
      });
    }
  };

  const handleDialBackspace = () => {
    triggerHaptic('light');
    if (keypadMode === 'tender') {
      setTenderInput((prev) => prev.slice(0, -1));
    } else {
      setQtyInput((prev) => (prev.length <= 1 ? '1' : prev.slice(0, -1)));
    }
  };

  const handleDialClear = () => {
    triggerHaptic('light');
    if (keypadMode === 'tender') {
      setTenderInput('');
    } else {
      setQtyInput('1');
    }
  };

  const handleQuickAdd = (product: Product) => {
    setErrorMsg(null);
    setLastCompletedOrder(null);
    const inTicket = getProductQtyInTicket(product.id);
    const remaining = Math.max(0, product.stock - inTicket);
    if (remaining <= 0) {
      triggerHaptic('warning');
      setErrorMsg(
        lang === 'th'
          ? `"${product.nameTh}" สินค้าหมดคลังแล้ว`
          : `"${product.nameEn}" is out of stock.`
      );
      return;
    }

    const qtyToAdd = Math.min(activeAddQty, remaining);
    if (qtyToAdd < activeAddQty) {
      setErrorMsg(
        lang === 'th'
          ? `เพิ่มได้ ${qtyToAdd} ชิ้น (ตามสต็อกคงเหลือ)`
          : `Added ${qtyToAdd} units (matched remaining stock).`
      );
    }

    triggerHaptic('medium');
    const isDrink = isDrinkProduct(product);
    const options: CartItem['options'] | undefined = isDrink
      ? {
          temperature: bevTemp,
          toppings: bevToppingsMode,
          ...(bevToppingsMode === 'with' && selectedToppings.length > 0
            ? { selectedToppings: [...selectedToppings].sort() }
            : {}),
        }
      : undefined;

    setTicket((prev) => {
      const idx = prev.findIndex(
        (ci) =>
          ci.product.id === product.id &&
          JSON.stringify(ci.options) === JSON.stringify(options)
      );
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          product,
          quantity: next[idx].quantity + qtyToAdd,
        };
        return next;
      }
      return [
        ...prev,
        {
          product,
          quantity: qtyToAdd,
          vesselDiscount: false,
          options,
        },
      ];
    });

    if (keypadMode === 'qty') {
      setQtyInput('1');
    }
  };

  const handleAdjustTicketQty = (idx: number, delta: number) => {
    triggerHaptic('light');
    setErrorMsg(null);
    setTicket((prev) => {
      const target = prev[idx];
      if (!target) return prev;
      if (delta > 0) {
        const liveProd = products.find((p) => p.id === target.product.id) || target.product;
        const totalForProd = prev
          .filter((i) => i.product.id === target.product.id)
          .reduce((s, i) => s + i.quantity, 0);
        if (totalForProd + delta > liveProd.stock) {
          triggerHaptic('warning');
          setErrorMsg(
            lang === 'th'
              ? `สต็อก "${liveProd.nameTh}" เหลือ ${liveProd.stock} ชิ้น`
              : `Only ${liveProd.stock} left for "${liveProd.nameEn}".`
          );
          return prev;
        }
      }
      return prev
        .map((item, i) =>
          i === idx ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0);
    });
  };

  const handleCheckoutPos = async () => {
    if (ticket.length === 0 || submitting) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const stockResult = await db.deductStockForOrder(
        ticket.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
        }))
      );

      if (!stockResult.ok) {
        triggerHaptic('warning');
        const detail = stockResult.conflicts
          .map((c) =>
            lang === 'th'
              ? `${c.nameTh} (ต้องการ ${c.requested}, เหลือ ${c.available})`
              : `${c.nameEn} (need ${c.requested}, ${c.available} left)`
          )
          .join(', ');
        setErrorMsg(
          lang === 'th'
            ? `สต็อกไม่เพียงพอ: ${detail}`
            : `Insufficient stock: ${detail}`
        );
        return;
      }

      const paidAmount =
        paymentMethod === 'cash' && cashTendered >= total ? cashTendered : total;
      const computedChange = Math.max(0, paidAmount - total);

      const newOrderPayload: Omit<Order, 'id'> = {
        userId: 'walkin-pos',
        userEmail:
          lang === 'th'
            ? 'หน้าร้าน Walk-in (POS)'
            : 'walkin@wanchai.local',
        items: ticket.map((item) => ({
          productId: item.product.id,
          nameTh: item.product.nameTh,
          nameEn: item.product.nameEn,
          price: getCartItemUnitPrice(item),
          quantity: item.quantity,
          vesselDiscount: bringVessel && isDrinkProduct(item.product),
          options: item.options,
        })),
        subtotal,
        discount: vesselDiscount,
        total,
        paymentMethod,
        status: 'pending',
        createdAt: new Date().toISOString(),
        specialInstructions:
          lang === 'th'
            ? 'ออเดอร์หน้าร้าน Walk-in (POS)'
            : 'Walk-in Counter POS Order',
      };

      const created = (await db.collection('orders').add(newOrderPayload)) as Order;
      triggerHaptic('success');
      if (isKdsBellEnabled()) {
        playKitchenOrderBell();
      }
      setLastCompletedOrder({
        order: created,
        paid: paidAmount,
        change: computedChange,
      });
      setTicket([]);
      setTenderInput('');
      setQtyInput('1');
      setBringVessel(false);
      await onOrderCreated();
    } catch (err) {
      console.error(err);
      triggerHaptic('warning');
      setErrorMsg(
        lang === 'th'
          ? 'บันทึกออเดอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
          : 'Could not submit POS order. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="liquid-glass-card rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-500 shrink-0">
            <Calculator className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              {lang === 'th'
                ? 'ระบบขายหน้าร้านปุ่มใหญ่ (Walk-In Counter POS)'
                : 'Walk-In Counter POS & Large Dial Pad'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'th'
                ? 'ปุ่มกดขนาดใหญ่สำหรับลูกค้าหน้าร้าน กดเลือกเมนู รับเงิน ทอนเงิน และส่งเข้าจอครัวทันที'
                : 'Oversized touch buttons for fast street-side & walk-in orders with instant cash change & KDS dispatch.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {ticket.length > 0 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setTicket([]);
                setTenderInput('');
              }}
              className="min-h-[44px] px-4 py-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>{lang === 'th' ? 'ล้างบิล' : 'Clear Bill'}</span>
            </button>
          )}
          {onOpenKds && (
            <button
              type="button"
              onClick={onOpenKds}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black text-xs flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            >
              <ChefHat className="w-4 h-4" />
              <span>{lang === 'th' ? 'ไปหน้าจอครัว (KDS)' : 'Open KDS'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Completed Receipt & Change Banner */}
      {lastCompletedOrder && (
        <div className="liquid-glass-card rounded-3xl p-5 border-2 border-emerald-500/50 bg-emerald-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-md">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h4 className="font-black text-base text-slate-900 dark:text-white">
                {lang === 'th'
                  ? `ส่งออเดอร์ #${lastCompletedOrder.order.id} เข้าครัวแล้ว!`
                  : `Order #${lastCompletedOrder.order.id} Sent to Kitchen!`}
              </h4>
              <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
                {lang === 'th'
                  ? `ยอดสุทธิ ฿${lastCompletedOrder.order.total} · รับเงิน ฿${lastCompletedOrder.paid} · เงินทอน ฿${lastCompletedOrder.change}`
                  : `Total ฿${lastCompletedOrder.order.total} · Paid ฿${lastCompletedOrder.paid} · Change ฿${lastCompletedOrder.change}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLastCompletedOrder(null)}
            className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm cursor-pointer whitespace-nowrap"
          >
            {lang === 'th' ? 'ลูกค้ารายถัดไป' : 'Next Customer'}
          </button>
        </div>
      )}

      {/* Error Alert */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-bold text-sm flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Split Grid: Left = Big Product Pad | Right = Ticket + Large Dial Pad */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (7 cols): Quick Drink Config + Category Tabs + Large Menu Buttons */}
        <div className="xl:col-span-7 space-y-4">
          {/* Quick Drink Preset Strip (Hot/Cold + Toppings) */}
          <div className="liquid-glass-card rounded-3xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Coffee className="w-4 h-4 text-rose-500" />
                <span>
                  {lang === 'th'
                    ? 'ตัวเลือกเครื่องดื่มก่อนกดสั่ง'
                    : 'Drink Preset (Applies on Tap)'}
                </span>
              </span>
              {activeAddQty > 1 && (
                <span className="px-3 py-1 rounded-full bg-amber-500 text-white text-xs font-black tabular-nums">
                  {lang === 'th'
                    ? `โหมดกดครั้งละ ×${activeAddQty} ชิ้น`
                    : `Quick Add ×${activeAddQty}`}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setBevTemp('hot');
                }}
                className={`min-h-[46px] px-3 py-2 rounded-2xl font-black text-sm border transition-all cursor-pointer ${
                  bevTemp === 'hot'
                    ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                🔥 {lang === 'th' ? 'ร้อน' : 'Hot'}
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setBevTemp('cold');
                }}
                className={`min-h-[46px] px-3 py-2 rounded-2xl font-black text-sm border transition-all cursor-pointer ${
                  bevTemp === 'cold'
                    ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                🧊 {lang === 'th' ? 'เย็น' : 'Cold'}
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setBevToppingsMode('none');
                  setSelectedToppings([]);
                }}
                className={`min-h-[46px] px-3 py-2 rounded-2xl font-black text-sm border transition-all cursor-pointer ${
                  bevToppingsMode === 'none'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {lang === 'th' ? 'ไม่ใส่เครื่อง' : 'Plain'}
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setBevToppingsMode('with');
                  setSelectedToppings((prev) => (prev.length > 0 ? prev : ['topping-1']));
                }}
                className={`min-h-[46px] px-3 py-2 rounded-2xl font-black text-sm border transition-all cursor-pointer tabular-nums ${
                  bevToppingsMode === 'with'
                    ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                    : 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300 border-rose-300 dark:border-rose-700'
                }`}
              >
                ✨ {lang === 'th' ? 'ใส่เครื่อง' : 'With Toppings'}{' '}
                <span className={bevToppingsMode === 'with' ? 'text-rose-100' : 'text-rose-500'}>
                  (+฿{bevToppingsMode === 'with' ? posPresetToppingsSurcharge : DEFAULT_MIX_TOPPING_PRICE})
                </span>
              </button>
            </div>

            {bevToppingsMode === 'with' && (
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-rose-600 dark:text-rose-400 tabular-nums">
                    {lang === 'th' ? 'แตะเลือกเครื่องที่ใส่ (+฿5/อย่าง)' : 'Tap toppings (+฿5 each)'}
                    {` · +฿${posPresetToppingsSurcharge}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setSelectedToppings((prev) =>
                        prev.length === TOPPING_CHOICES.length
                          ? []
                          : TOPPING_CHOICES.map((c) => c.id)
                      );
                    }}
                    className="text-xs font-extrabold text-slate-600 dark:text-slate-300 underline cursor-pointer"
                  >
                    {selectedToppings.length === TOPPING_CHOICES.length
                      ? lang === 'th'
                        ? 'ล้างทั้งหมด'
                        : 'Clear'
                      : lang === 'th'
                      ? 'รวมทุกอย่าง'
                      : 'Select All'}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {TOPPING_CHOICES.map((c) => {
                    const picked = selectedToppings.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setSelectedToppings((prev) =>
                            picked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                          );
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-xl font-bold text-xs border flex items-center justify-between gap-1.5 cursor-pointer transition-all ${
                          picked
                            ? 'bg-rose-500 text-white border-rose-500'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <span className="truncate">{lang === 'th' ? c.nameTh : c.nameEn}</span>
                        <span className={`font-mono text-[11px] font-black tabular-nums shrink-0 flex items-center gap-0.5 ${
                          picked ? 'text-white' : 'text-rose-500'
                        }`}>
                          +฿{c.price}
                          {picked && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Category Quick-Filter Pad */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {POS_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setSelectedCat(cat.id);
                }}
                className={`min-h-[48px] px-3 py-2.5 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 border transition-all active:scale-95 cursor-pointer ${
                  selectedCat === cat.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-md'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-rose-300'
                }`}
              >
                <span>{cat.icon}</span>
                <span className="truncate">{lang === 'th' ? cat.labelTh : cat.labelEn}</span>
              </button>
            ))}
          </div>

          {/* Large Chunky Product Tap Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {visibleProducts.map((p) => {
              const inTicket = getProductQtyInTicket(p.id);
              const remaining = Math.max(0, p.stock - inTicket);
              const disabled = remaining <= 0;

              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleQuickAdd(p)}
                  className={`min-h-[104px] p-3.5 rounded-3xl border-2 text-left flex flex-col justify-between gap-2 transition-all active:scale-95 ${
                    disabled
                      ? 'bg-slate-100 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-50 cursor-not-allowed'
                      : inTicket > 0
                      ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-400 dark:border-rose-700 shadow-md cursor-pointer'
                      : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-rose-400 shadow-sm cursor-pointer'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-black text-sm sm:text-base text-slate-900 dark:text-white leading-snug line-clamp-2">
                      {lang === 'th' ? p.nameTh : p.nameEn}
                    </span>
                    {inTicket > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-xs font-black tabular-nums shrink-0">
                        ×{inTicket}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800">
                    <span className="font-mono text-lg font-black text-rose-600 dark:text-rose-400 tabular-nums">
                      ฿{p.price}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                      {disabled
                        ? lang === 'th'
                          ? 'หมด'
                          : 'Out'
                        : lang === 'th'
                        ? `เหลือ ${remaining}`
                        : `${remaining} left`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Active Ticket + Large Numeric Dial Pad */}
        <div className="xl:col-span-5 space-y-4 xl:sticky xl:top-20">
          {/* Active Walk-In Ticket */}
          <div className="liquid-glass-card rounded-3xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-rose-500" />
                <h4 className="font-black text-base text-slate-900 dark:text-white">
                  {lang === 'th' ? 'รายการหน้าร้านปัจจุบัน' : 'Current Walk-In Ticket'}
                </h4>
              </div>
              <span className="text-xs font-black text-rose-500 tabular-nums">
                {ticket.reduce((s, i) => s + i.quantity, 0)}{' '}
                {lang === 'th' ? 'ชิ้น' : 'items'}
              </span>
            </div>

            {ticket.length === 0 ? (
              <div className="py-6 text-center text-xs font-bold text-slate-400 dark:text-slate-500">
                {lang === 'th'
                  ? 'แตะปุ่มเมนูด้านซ้ายเพื่อเพิ่มรายการของลูกค้า'
                  : 'Tap any large menu button on the left to start an order'}
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {ticket.map((item, idx) => {
                  const unitPrice = getCartItemUnitPrice(item);
                  return (
                  <div
                    key={`${item.product.id}-${idx}`}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-black text-sm text-slate-900 dark:text-white truncate">
                        {lang === 'th' ? item.product.nameTh : item.product.nameEn}
                      </p>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        ฿{unitPrice} × {item.quantity} ={' '}
                        <strong className="text-rose-600 dark:text-rose-400">
                          ฿{unitPrice * item.quantity}
                        </strong>
                        {item.options && (
                          <span className="ml-1.5">
                            · {item.options.temperature === 'hot' ? (lang === 'th' ? 'ร้อน' : 'Hot') : (lang === 'th' ? 'เย็น' : 'Cold')}
                            {item.options.toppings === 'with'
                              ? ` + ${
                                  formatSelectedToppings(item.options.selectedToppings, lang, true) ||
                                  (lang === 'th' ? 'ใส่เครื่อง (+฿5)' : 'Toppings (+฿5)')
                                }`
                              : ''}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAdjustTicketQty(idx, -1)}
                        aria-label="Decrease quantity"
                        className="w-11 h-11 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-90 cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="min-w-[28px] text-center font-mono font-black text-base text-slate-900 dark:text-white tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdjustTicketQty(idx, 1)}
                        aria-label="Increase quantity"
                        className="w-11 h-11 rounded-xl bg-rose-500 text-white flex items-center justify-center active:scale-90 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}

            {/* Own Cup Discount + Total Bar */}
            {beverageCount > 0 && (
              <label className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 cursor-pointer select-none">
                <span className="flex items-center gap-2 text-xs font-black text-emerald-800 dark:text-emerald-300">
                  <input
                    type="checkbox"
                    checked={bringVessel}
                    onChange={(e) => {
                      triggerHaptic('light');
                      setBringVessel(e.target.checked);
                    }}
                    className="w-5 h-5 accent-emerald-600 rounded"
                  />
                  <span>
                    {lang === 'th'
                      ? `ลูกค้าพกแก้วมาเอง (ลด -฿${beverageCount * 2})`
                      : `Customer BYO Cup (-฿${beverageCount * 2})`}
                  </span>
                </span>
              </label>
            )}

            {/* Total Display */}
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 grid grid-cols-2 gap-3 items-end">
              <div>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block">
                  {lang === 'th' ? 'ยอดที่ต้องชำระ' : 'Amount Due'}
                </span>
                <span className="font-mono text-3xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
                  ฿{total}
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block">
                  {paymentMethod === 'cash'
                    ? lang === 'th'
                      ? 'เงินทอน'
                      : 'Change Due'
                    : lang === 'th'
                    ? 'โอนพร้อมเพย์'
                    : 'PromptPay'}
                </span>
                <span
                  className={`font-mono text-3xl font-black tabular-nums ${
                    cashShort
                      ? 'text-amber-500'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {paymentMethod === 'cash' ? `฿${changeDue}` : 'QR'}
                </span>
              </div>
            </div>
          </div>

          {/* LARGE NUMERIC DIAL PAD */}
          <div className="liquid-glass-card rounded-3xl p-4 sm:p-5 space-y-3.5">
            {/* Dial Pad Mode Switcher */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setKeypadMode('tender');
                }}
                className={`min-h-[46px] px-3 py-2 rounded-2xl font-black text-xs sm:text-sm border transition-all cursor-pointer ${
                  keypadMode === 'tender'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800'
                }`}
              >
                💵 {lang === 'th' ? 'รับเงินสด (คิดเงินทอน)' : 'Cash Tender'}
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setKeypadMode('qty');
                }}
                className={`min-h-[46px] px-3 py-2 rounded-2xl font-black text-xs sm:text-sm border transition-all cursor-pointer ${
                  keypadMode === 'qty'
                    ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800'
                }`}
              >
                🔢 {lang === 'th' ? 'กดจำนวนชิ้น (×Qty)' : 'Multiply Qty'}
              </button>
            </div>

            {/* Large Dial Readout */}
            <div className="p-3.5 rounded-2xl bg-slate-950 text-white flex items-center justify-between gap-3 border border-slate-800">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                {keypadMode === 'tender'
                  ? lang === 'th'
                    ? 'รับเงินมา'
                    : 'CASH PAID'
                  : lang === 'th'
                  ? 'จำนวนที่เพิ่ม'
                  : 'ADD QTY'}
              </span>
              <span className="font-mono text-3xl font-black tracking-tight tabular-nums text-emerald-400">
                {keypadMode === 'tender' ? `฿${cashTendered}` : `×${activeAddQty}`}
              </span>
            </div>

            {/* 1-Tap Thai Cash Presets */}
            {keypadMode === 'tender' && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setPaymentMethod('cash');
                    setTenderInput(String(total));
                  }}
                  className="min-h-[42px] px-2 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-black text-xs cursor-pointer"
                >
                  {lang === 'th' ? 'พอดี' : 'Exact'}
                </button>
                {[20, 50, 100, 500, 1000].map((bill) => (
                  <button
                    key={bill}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setPaymentMethod('cash');
                      setTenderInput(String(bill));
                    }}
                    className="min-h-[42px] px-2 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white font-mono font-black text-xs tabular-nums cursor-pointer"
                  >
                    ฿{bill}
                  </button>
                ))}
              </div>
            )}

            {/* Giant 3x4 Numeric Dial Grid */}
            <div className="grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleDialDigit(key)}
                  className="min-h-[60px] sm:min-h-[64px] rounded-2xl bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-2xl font-black tabular-nums shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  {key}
                </button>
              ))}
              <button
                type="button"
                onClick={handleDialBackspace}
                aria-label="Backspace"
                className="min-h-[60px] sm:min-h-[64px] rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950/40 border-2 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                <Delete className="w-6 h-6" />
              </button>
            </div>

            {/* Clear + Payment Method Row */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleDialClear}
                className="min-h-[48px] rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-black text-sm cursor-pointer active:scale-95"
              >
                {lang === 'th' ? 'ล้างค่า (C)' : 'Clear (C)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setPaymentMethod('cash');
                }}
                className={`min-h-[48px] rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 border-2 cursor-pointer ${
                  paymentMethod === 'cash'
                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Banknote className="w-4 h-4" />
                <span>{lang === 'th' ? 'เงินสด' : 'Cash'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setPaymentMethod('promptpay');
                }}
                className={`min-h-[48px] rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 border-2 cursor-pointer ${
                  paymentMethod === 'promptpay'
                    ? 'bg-sky-500/15 border-sky-500 text-sky-700 dark:text-sky-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <QrCode className="w-4 h-4" />
                <span>PromptPay</span>
              </button>
            </div>

            {/* Giant Checkout Button */}
            <button
              type="button"
              disabled={ticket.length === 0 || submitting}
              onClick={handleCheckoutPos}
              className={`w-full min-h-[58px] px-5 py-3.5 rounded-2xl font-black text-base flex items-center justify-center gap-2 transition-all active:scale-98 ${
                ticket.length === 0 || submitting
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                  : 'bg-rose-500 hover:bg-rose-600 text-white shadow-xl shadow-rose-500/25 cursor-pointer'
              }`}
            >
              <Sparkles className="w-5 h-5" />
              <span>
                {submitting
                  ? lang === 'th'
                    ? 'กำลังบันทึกออเดอร์...'
                    : 'Processing...'
                  : lang === 'th'
                  ? `รับเงิน ฿${total} & ส่งเข้าครัว (KDS)`
                  : `Charge ฿${total} & Send to Kitchen`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
