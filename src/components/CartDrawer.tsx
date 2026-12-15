import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  X, ShoppingBag, Plus, Minus, Check, ArrowRight, ShieldCheck, 
  Clock, ArrowUpRight, Upload, Sparkles, Coffee, AlertCircle, RefreshCw, CheckCircle,
  MessageSquare, Gift, Flame, QrCode, Maximize2
} from 'lucide-react';
import { translations, Language } from '../lib/translations';
import { CartItem, Order, Product, UserProfile } from '../lib/types';
import { db } from '../lib/firebaseMock';
import { getStoreSettings } from '../lib/storeSettings';
import { triggerHaptic } from '../lib/haptics';
import {
  getSmartCartPairings,
  getKitchenWindowStatus,
  getLoyaltyBasketOpportunity,
} from '../lib/smartAgent';
import { OrderTrackingMap } from './OrderTrackingMap';
import { PromptPayQRModal } from './PromptPayQRModal';
import { buildPromptPayPayload, generatePromptPayQrDataUrl } from '../lib/promptpayQr';
import {
  calculateToppingsSurcharge,
  formatSelectedToppings,
  getCartItemUnitPrice,
} from '../lib/toppings';
import {
  isWeatherPromoClaimed,
  setWeatherPromoClaimed,
} from '../lib/weatherPromo';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  products?: Product[];
  userOrders?: Order[];
  onQuickAddProduct?: (product: Product) => void;
  onUpdateQuantity: (productId: string, options: CartItem['options'], delta: number) => void;
  onClearCart: () => void;
  lang: Language;
  currentUser: UserProfile | null;
  onLoginRequest: () => void;
  isSimple: boolean;
  onOrderSuccess?: (order: Order) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  products = [],
  userOrders = [],
  onQuickAddProduct,
  onUpdateQuantity,
  onClearCart,
  lang,
  currentUser,
  onLoginRequest,
  isSimple,
  onOrderSuccess
}) => {
  const t = translations[lang];
  const [bringVessel, setBringVessel] = useState(false);
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'promptpay' | 'cash'>('promptpay');
  const [step, setStep] = useState<'cart' | 'checkout' | 'tracking'>('cart');
  const [receipt, setFormReceipt] = useState<string>('');
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [countdown, setCountdown] = useState(180); // 3 minutes for PromptPay
  const [trackingStatus, setTrackingStatus] = useState<'pending' | 'preparing' | 'ready' | 'completed'>('pending');
  const [stockError, setStockError] = useState<string | null>(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [inlineQrUrl, setInlineQrUrl] = useState<string>('');
  const [storeSettings, setStoreSettings] = useState(() => getStoreSettings());
  const [weatherPromoActive, setWeatherPromoActive] = useState(() => isWeatherPromoClaimed());
  const timeoutsRef = useRef<number[]>([]);

  const clearScheduledTimeouts = () => {
    timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutsRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearScheduledTimeouts();
    };
  }, []);

  // Reset cart view cleanly when reopened after a finished order
  useEffect(() => {
    if (isOpen && step === 'tracking' && cart.length > 0) {
      setStep('cart');
      setActiveOrder(null);
    }
  }, [isOpen, step, cart.length]);

  // Close drawer on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (step === 'tracking') {
          setStep('cart');
          setActiveOrder(null);
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, step, onClose]);

  const smartPairings = useMemo(
    () => (products.length > 0 ? getSmartCartPairings(cart, products) : []),
    [cart, products]
  );

  const getLiveStock = (product: Product) => {
    const found = products.find((p) => p.id === product.id);
    return found ? found.stock : product.stock;
  };

  const getProductTotalInCart = (productId: string) =>
    cart.filter((i) => i.product.id === productId).reduce((s, i) => s + i.quantity, 0);

  // Calculate totals - count all beverages (soymilk, milk, drinks, ginger, beverages)
  const beverageCount = cart.reduce((sum, item) => {
    return item.product.isBeverage || ['beverages', 'soymilk', 'milk', 'drinks', 'ginger'].includes(item.product.category) 
      ? sum + item.quantity 
      : sum;
  }, 0);

  const subtotal = cart.reduce(
    (sum, item) => sum + getCartItemUnitPrice(item) * item.quantity,
    0
  );
  const vesselDiscount = bringVessel ? beverageCount * 2 : 0;
  const rawWeatherBaht =
    storeSettings.weatherPromo?.enabled && weatherPromoActive && subtotal > 0
      ? Math.max(0, Number(storeSettings.weatherPromo.discountBaht || 0))
      : 0;
  const weatherDiscount = Math.min(Math.max(0, subtotal - vesselDiscount), rawWeatherBaht);
  const total = Math.max(0, subtotal - vesselDiscount - weatherDiscount);

  const kitchenStatus = useMemo(
    () =>
      getKitchenWindowStatus(
        userOrders,
        getStoreSettings().fulfillment?.averageWaitMinutes || 15
      ),
    [userOrders]
  );

  const loyaltyOpportunity = useMemo(
    () =>
      getLoyaltyBasketOpportunity(
        userOrders,
        total,
        products,
        new Set(cart.map((c) => c.product.id))
      ),
    [userOrders, total, products, cart]
  );

  // Keep PromptPay, Weather Promo & fulfillment settings synced
  useEffect(() => {
    const syncSettings = () => setStoreSettings(getStoreSettings());
    const syncWeatherClaim = () => setWeatherPromoActive(isWeatherPromoClaimed());
    window.addEventListener('store-settings-updated', syncSettings);
    window.addEventListener('weather-promo-updated', syncWeatherClaim);
    return () => {
      window.removeEventListener('store-settings-updated', syncSettings);
      window.removeEventListener('weather-promo-updated', syncWeatherClaim);
    };
  }, []);

  // Generate live scannable PromptPay QR code encoding exact order total
  useEffect(() => {
    if (!isOpen || step !== 'checkout' || paymentMethod !== 'promptpay' || total <= 0) {
      return;
    }
    let cancelled = false;
    const payload = buildPromptPayPayload(storeSettings.promptpay.accountNumber, total);
    generatePromptPayQrDataUrl(payload, 280)
      .then((url) => {
        if (!cancelled) setInlineQrUrl(url);
      })
      .catch((err) => {
        console.error('Inline PromptPay QR generation failed:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, step, paymentMethod, total, storeSettings.promptpay.accountNumber]);

  // PromptPay countdown timer
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (isOpen && step === 'checkout' && paymentMethod === 'promptpay' && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isOpen, step, paymentMethod, countdown]);

  const handlePlaceOrder = async () => {
    if (!currentUser) {
      onLoginRequest();
      return;
    }

    if (paymentMethod === 'promptpay' && !receipt) {
      triggerHaptic('warning');
      return;
    }

    setStockError(null);

    const orderData: Omit<Order, 'id'> = {
      userId: currentUser.uid,
      userEmail: currentUser.email,
      items: cart.map((item) => ({
        productId: item.product.id,
        nameTh: item.product.nameTh,
        nameEn: item.product.nameEn,
        price: getCartItemUnitPrice(item),
        quantity: item.quantity,
        vesselDiscount:
          bringVessel &&
          (item.product.isBeverage ||
            ['beverages', 'soymilk', 'milk', 'drinks', 'ginger'].includes(item.product.category)),
        options: item.options,
      })),
      subtotal,
      discount: vesselDiscount + weatherDiscount,
      total,
      paymentMethod,
      paymentSlip: receipt || undefined,
      status: 'pending',
      createdAt: new Date().toISOString(),
      specialInstructions: specialInstructions.trim() || undefined,
    };

    try {
      // Atomic Stock Validation & Deduction before writing order
      const stockResult = await db.deductStockForOrder(
        cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
        }))
      );

      if (!stockResult.ok) {
        triggerHaptic('warning');
        const detail = stockResult.conflicts
          .map((c) =>
            lang === 'th'
              ? `${c.nameTh} (ต้องการ ${c.requested}, คงเหลือ ${c.available})`
              : `${c.nameEn} (requested ${c.requested}, ${c.available} left)`
          )
          .join(', ');
        setStockError(
          lang === 'th'
            ? `ขออภัย สินค้าในคลังไม่เพียงพอ: ${detail}`
            : `Insufficient stock for: ${detail}`
        );
        return;
      }

      const newOrder = await db.collection('orders').add(orderData) as Order;
      triggerHaptic('success');
      onClearCart();
      setBringVessel(false);
      setWeatherPromoClaimed(false);
      setWeatherPromoActive(false);
      setSpecialInstructions('');
      setFormReceipt('');
      setCountdown(180);
      setActiveOrder(newOrder);
      setTrackingStatus('pending');
      setStep('cart');
      onOrderSuccess?.(newOrder);
      
      // Simulate Order Status Updates
      simulateOrderStatusFlow(newOrder.id);
    } catch (err) {
      console.error(err);
      triggerHaptic('warning');
    }
  };

  const simulateOrderStatusFlow = (orderId: string) => {
    clearScheduledTimeouts();
    // Stage 1: Preparing (after 6 seconds)
    const t1 = window.setTimeout(async () => {
      setTrackingStatus('preparing');
      await db.collection('orders').doc(orderId).set({ status: 'preparing' });
    }, 6000);

    // Stage 2: Ready (after 15 seconds)
    const t2 = window.setTimeout(async () => {
      setTrackingStatus('ready');
      await db.collection('orders').doc(orderId).set({ status: 'ready' });
    }, 15000);

    // Stage 3: Completed (after 25 seconds)
    const t3 = window.setTimeout(async () => {
      setTrackingStatus('completed');
      await db.collection('orders').doc(orderId).set({ status: 'completed' });
    }, 25000);

    timeoutsRef.current.push(t1, t2, t3);
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      triggerHaptic('warning');
      setStockError(
        lang === 'th'
          ? 'กรุณาอัปโหลดไฟล์รูปภาพสลิปขนาดไม่เกิน 5 MB'
          : 'Please upload a valid image slip under 5 MB.'
      );
      return;
    }

    setStockError(null);
    setReceiptUploading(true);
    const readerTimer = window.setTimeout(() => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
          setFormReceipt(reader.result);
        }
        setReceiptUploading(false);
      };
      reader.onerror = () => {
        setReceiptUploading(false);
      };
      reader.readAsDataURL(file);
    }, 400);
    timeoutsRef.current.push(readerTimer);
  };

  const handleReset = () => {
    clearScheduledTimeouts();
    onClearCart();
    setStep('cart');
    setBringVessel(false);
    setSpecialInstructions('');
    setFormReceipt('');
    setActiveOrder(null);
    setStockError(null);
    setIsQrModalOpen(false);
    setCountdown(180);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full flex flex-col shadow-2xl border-l border-slate-100 dark:border-slate-800 transition-all duration-300">
        
        {/* Drawer Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-rose-500" />
            <h3 className="font-black text-lg text-slate-800 dark:text-white">
              {step === 'cart' && t.cart}
              {step === 'checkout' && t.checkout}
              {step === 'tracking' && t.orderStatus}
            </h3>
            {cart.length > 0 && step === 'cart' && (
              <span className="bg-rose-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                {cart.reduce((sum, item) => sum + item.quantity, 0)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={step === 'tracking' ? handleReset : onClose}
            aria-label={lang === 'th' ? 'ปิดตะกร้าสินค้า' : 'Close cart'}
            className="p-2 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* CART STEP */}
        {step === 'cart' && (
          <>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cart.length === 0 ? (
                <div className="text-center py-16 space-y-3">
                  <div className="p-4 bg-slate-50 dark:bg-slate-950 text-slate-300 dark:text-slate-700 rounded-full inline-block">
                    <ShoppingBag className="w-8 h-8" />
                  </div>
                  <p className="text-sm font-bold text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                    {t.emptyCart}
                  </p>
                </div>
              ) : (
                <>
                  {/* Cart Items List */}
                  <div className="space-y-3">
                    {cart.map((item, idx) => {
                      const liveStock = getLiveStock(item.product);
                      const totalInCart = getProductTotalInCart(item.product.id);
                      const atStockLimit = totalInCart >= liveStock;

                      return (
                        <div 
                          key={idx} 
                          className={`p-3.5 bg-slate-50 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800/80 rounded-2xl flex gap-3 items-center ${
                            isSimple ? 'border-2 border-slate-200 dark:border-slate-700' : ''
                          }`}
                        >
                          <img
                            src={item.product.image}
                            alt={lang === 'th' ? item.product.nameTh : item.product.nameEn}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const target = e.currentTarget;
                              if (!target.dataset.fallbackApplied) {
                                target.dataset.fallbackApplied = '1';
                                target.src = '/images/patongko-soy.png';
                              }
                            }}
                            className="w-12 h-12 rounded-xl object-cover bg-white"
                          />
                          
                          <div className="flex-1 min-w-0">
                            <h4 className={`font-extrabold text-slate-800 dark:text-white truncate ${isSimple ? 'text-base' : 'text-xs'}`}>
                              {lang === 'th' ? item.product.nameTh : item.product.nameEn}
                            </h4>
                            
                            {/* Options description */}
                            {item.options && (
                              <div className="text-[10px] text-slate-400 dark:text-slate-500 font-bold mt-0.5 leading-snug">
                                {item.options.temperature === 'hot' ? t.hot : t.cold}
                                {item.options.toppings === 'with' && (
                                  <>
                                    {` • ${t.withToppings}`}
                                    {item.options.selectedToppings &&
                                    item.options.selectedToppings.length > 0
                                      ? `: ${formatSelectedToppings(item.options.selectedToppings, lang, true)}`
                                      : ' (+฿5)'}
                                  </>
                                )}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              {(() => {
                                const unitPrice = getCartItemUnitPrice(item);
                                const surcharge = calculateToppingsSurcharge(item.options);
                                return (
                                  <>
                                    <span className={`font-black text-rose-500 tabular-nums ${isSimple ? 'text-sm' : 'text-xs'}`}>
                                      ฿{unitPrice}
                                    </span>
                                    {surcharge > 0 && (
                                      <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                                        (฿{item.product.price}+฿{surcharge})
                                      </span>
                                    )}
                                  </>
                                );
                              })()}
                              <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                                ({lang === 'th' ? `คงเหลือ ${liveStock}` : `${liveStock} left`})
                              </span>
                            </div>
                          </div>

                          {/* Quantity Controls */}
                          <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl p-1">
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                setStockError(null);
                                onUpdateQuantity(item.product.id, item.options, -1);
                              }}
                              className={`p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer ${isSimple ? 'p-2.5' : ''}`}
                            >
                              <Minus className="w-3 h-3 text-slate-500" />
                            </button>
                            <span className={`font-black text-slate-800 dark:text-white min-w-[16px] text-center tabular-nums ${isSimple ? 'text-base' : 'text-xs'}`}>
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={atStockLimit}
                              onClick={() => {
                                if (atStockLimit) {
                                  triggerHaptic('warning');
                                  return;
                                }
                                triggerHaptic('light');
                                setStockError(null);
                                onUpdateQuantity(item.product.id, item.options, 1);
                              }}
                              title={atStockLimit ? (lang === 'th' ? 'ครบจำนวนสต็อกแล้ว' : 'Stock limit reached') : undefined}
                              className={`p-1.5 rounded-lg transition-all ${
                                atStockLimit
                                  ? 'opacity-35 cursor-not-allowed'
                                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                              } ${isSimple ? 'p-2.5' : ''}`}
                            >
                              <Plus className="w-3 h-3 text-slate-500" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Agentic Smart Cart Pairing Suggestions */}
                  {smartPairings.length > 0 && onQuickAddProduct && (
                    <div className="p-3.5 rounded-2xl bg-gradient-to-r from-rose-500/8 via-amber-500/8 to-transparent border border-rose-500/20 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-black text-slate-800 dark:text-white">
                        <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                        <span>
                          {lang === 'th' ? 'ผู้ช่วยอัจฉริยะแนะนำทานคู่กัน' : 'Smart Pairing Suggestions'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2">
                        {smartPairings.map((pairing) => (
                          <div
                            key={pairing.id}
                            className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/60 dark:border-white/10"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <img
                                src={pairing.image}
                                alt={lang === 'th' ? pairing.nameTh : pairing.nameEn}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  const target = e.currentTarget;
                                  if (!target.dataset.fallbackApplied) {
                                    target.dataset.fallbackApplied = '1';
                                    target.src = '/images/patongko-soy.png';
                                  }
                                }}
                                className="w-9 h-9 rounded-lg object-cover flex-shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-slate-800 dark:text-white truncate">
                                  {lang === 'th' ? pairing.nameTh : pairing.nameEn}
                                </p>
                                <p className="text-[10px] font-bold text-rose-500 tabular-nums">
                                  ฿{pairing.price} • {lang === 'th' ? `เหลือ ${pairing.stock}` : `${pairing.stock} left`}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('medium');
                                onQuickAddProduct(pairing);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-black flex items-center gap-1 active:scale-95 transition-all cursor-pointer flex-shrink-0"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{lang === 'th' ? 'เพิ่ม' : 'Add'}</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Vessel Discount Section */}
                  {beverageCount > 0 && (
                    <div className="p-4 bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/10 rounded-2xl space-y-3">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-emerald-500/10 text-emerald-500 rounded-xl">
                          <Coffee className="w-5 h-5 animate-pulse" />
                        </div>
                        <div>
                          <div className="font-extrabold text-xs text-slate-800 dark:text-white flex items-center gap-1.5">
                            <span>{t.bringVesselTitle}</span>
                            <span className="bg-emerald-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full animate-bounce">
                              {t.save2baht}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-tight mt-0.5">
                            {t.bringVesselDesc}
                          </p>
                        </div>
                      </div>

                      <label className="flex items-center gap-3 p-2 bg-white dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 rounded-xl cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={bringVessel}
                          onChange={(e) => {
                            triggerHaptic('light');
                            setBringVessel(e.target.checked);
                          }}
                          className="w-4.5 h-4.5 text-rose-500 border-slate-300 rounded focus:ring-rose-500 focus:ring-2 accent-rose-500"
                        />
                        <span className={`font-bold text-slate-700 dark:text-slate-300 leading-tight ${isSimple ? 'text-sm' : 'text-xs'}`}>
                          {t.bringOwnVesselToggle}
                        </span>
                      </label>
                    </div>
                  )}

                  {/* Special Requests / Allergy Information Input Area */}
                  <div className="p-4 bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/20 rounded-2xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-lg">
                          <MessageSquare className="w-4 h-4" />
                        </div>
                        <label 
                          htmlFor="special-instructions-input"
                          className="font-extrabold text-xs text-slate-800 dark:text-white flex items-center gap-1.5"
                        >
                          <span>{t.specialInstructionsLabel}</span>
                        </label>
                      </div>
                      {specialInstructions && (
                        <button
                          type="button"
                          onClick={() => setSpecialInstructions('')}
                          className="text-[10px] text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                        >
                          {lang === 'th' ? 'ล้างข้อความ' : 'Clear'}
                        </button>
                      )}
                    </div>

                    <textarea
                      id="special-instructions-input"
                      rows={2}
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      placeholder={t.specialInstructionsPlaceholder}
                      className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all resize-none"
                    />

                    {/* Quick suggestion chips */}
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {[
                        t.specialInstructionsChipLessSweet,
                        t.specialInstructionsChipNoSugar,
                        t.specialInstructionsChipSeparateIce,
                        t.specialInstructionsChipNutAllergy
                      ].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            if (!specialInstructions.includes(chip)) {
                              setSpecialInstructions(prev => prev ? `${prev}, ${chip}` : chip);
                            }
                          }}
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border transition-all active:scale-95 cursor-pointer ${
                            specialInstructions.includes(chip)
                              ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-amber-300'
                          }`}
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Agentic Loyalty Basket Milestone Optimizer */}
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/8 via-rose-500/5 to-transparent border border-amber-500/20 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                        <Gift className="w-3.5 h-3.5 text-amber-500" />
                        <span>
                          {lang === 'th'
                            ? `ออเดอร์นี้รับ +${loyaltyOpportunity.cartEarnedPoints} แต้ม`
                            : `Earning +${loyaltyOpportunity.cartEarnedPoints} pts`}
                        </span>
                      </span>
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                        {loyaltyOpportunity.pointsMissingAfterCart > 0
                          ? lang === 'th'
                            ? `อีก ${loyaltyOpportunity.pointsMissingAfterCart} แต้ม → ${loyaltyOpportunity.nextRewardTh}`
                            : `${loyaltyOpportunity.pointsMissingAfterCart} pts to ${loyaltyOpportunity.nextRewardEn}`
                          : lang === 'th'
                          ? `ปลดล็อก ${loyaltyOpportunity.nextRewardTh}!`
                          : `Unlocked ${loyaltyOpportunity.nextRewardEn}!`}
                      </span>
                    </div>

                    {loyaltyOpportunity.suggestedBooster && onQuickAddProduct && (
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-amber-500/15">
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate">
                          {lang === 'th'
                            ? `เพิ่ม "${loyaltyOpportunity.suggestedBooster.nameTh}" (฿${loyaltyOpportunity.suggestedBooster.price}) เพื่อรับสิทธิ์ทันที`
                            : `Add "${loyaltyOpportunity.suggestedBooster.nameEn}" (฿${loyaltyOpportunity.suggestedBooster.price}) to unlock reward`}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('medium');
                            onQuickAddProduct(loyaltyOpportunity.suggestedBooster!);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black flex items-center gap-1 cursor-pointer flex-shrink-0"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{lang === 'th' ? 'เพิ่ม' : 'Add'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Cart Footer */}
            {cart.length > 0 && (
              <div className="p-5 border-t border-slate-100 dark:border-slate-800 space-y-4 bg-slate-50/50 dark:bg-slate-950/20">
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 font-bold">
                    <span>Subtotal</span>
                    <span>฿{subtotal}</span>
                  </div>
                  {bringVessel && beverageCount > 0 && (
                    <div className="flex justify-between text-xs text-emerald-500 font-bold tabular-nums">
                      <span>{t.vesselDiscountApplied} ({beverageCount} {lang === 'th' ? "แก้ว" : "vessels"})</span>
                      <span>-฿{vesselDiscount}</span>
                    </div>
                  )}
                  {storeSettings.weatherPromo?.enabled && (storeSettings.weatherPromo.discountBaht || 0) > 0 && (
                    <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          const next = !weatherPromoActive;
                          setWeatherPromoClaimed(next);
                          setWeatherPromoActive(next);
                        }}
                        className={`text-left cursor-pointer hover:underline ${
                          weatherPromoActive
                            ? 'text-sky-600 dark:text-sky-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {weatherPromoActive
                          ? lang === 'th'
                            ? 'ส่วนลดโปรสภาพอากาศเชียงใหม่ (แตะเพื่อยกเลิก)'
                            : 'Chiang Mai Weather Promo (tap to remove)'
                          : lang === 'th'
                          ? `+ กดใช้โปรสภาพอากาศ (-฿${storeSettings.weatherPromo.discountBaht})`
                          : `+ Apply Weather Promo (-฿${storeSettings.weatherPromo.discountBaht})`}
                      </button>
                      <span className={weatherDiscount > 0 ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400'}>
                        {weatherDiscount > 0 ? `-฿${weatherDiscount}` : '฿0'}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-end border-t border-slate-100 dark:border-slate-800/80 pt-2">
                    <span className={`font-black text-slate-800 dark:text-white ${isSimple ? 'text-lg' : 'text-sm'}`}>{t.cartTotal}</span>
                    <span className={`font-black text-rose-500 tabular-nums ${isSimple ? 'text-2xl' : 'text-xl'}`}>฿{total}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('medium');
                    setStockError(null);
                    setCountdown(180);
                    setStep('checkout');
                  }}
                  className={`w-full py-3.5 bg-rose-500 hover:bg-rose-600 text-white rounded-2xl font-black transition-all flex items-center justify-center gap-2 active:scale-95 shadow-lg shadow-rose-500/10 cursor-pointer ${
                    isSimple ? 'text-lg py-4' : 'text-sm'
                  }`}
                >
                  <span>{t.checkout}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}

        {/* CHECKOUT STEP */}
        {step === 'checkout' && (
          <>
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Live Kitchen Window & Queue Load Forecast */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`p-2 rounded-xl flex-shrink-0 ${kitchenStatus.isOpenNow ? 'bg-emerald-500/12 text-emerald-500' : 'bg-amber-500/12 text-amber-500'}`}>
                    <Flame className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-slate-800 dark:text-white truncate">
                      {lang === 'th' ? kitchenStatus.windowLabelTh : kitchenStatus.windowLabelEn}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      {lang === 'th' ? kitchenStatus.subLabelTh : kitchenStatus.subLabelEn}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-black text-rose-500 tabular-nums whitespace-nowrap">
                  ~{kitchenStatus.estimatedWaitMinutes}m
                </span>
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {t.paymentTitle}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setPaymentMethod('promptpay');
                    }}
                    className={`p-3 rounded-2xl border-2 font-bold text-xs flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      paymentMethod === 'promptpay'
                        ? 'border-rose-500 bg-rose-500/5 text-rose-500'
                        : 'border-slate-150 dark:border-slate-800 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <ShieldCheck className="w-5 h-5" />
                    <span>{t.promptPayLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setPaymentMethod('cash');
                    }}
                    className={`p-3 rounded-2xl border-2 font-bold text-xs flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      paymentMethod === 'cash'
                        ? 'border-rose-500 bg-rose-500/5 text-rose-500'
                        : 'border-slate-150 dark:border-slate-800 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <ShoppingBag className="w-5 h-5" />
                    <span>{t.cashLabel}</span>
                  </button>
                </div>
              </div>

              {/* PromptPay QR Code Details */}
              {paymentMethod === 'promptpay' && (
                <div className="bg-slate-50 dark:bg-slate-950 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 text-center space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-800 pb-2">
                    <span className="text-xs font-black text-slate-700 dark:text-slate-300">PromptPay QR</span>
                    {countdown > 0 ? (
                      <span className="text-xs font-bold text-rose-500 flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5 animate-pulse" />
                        <span>{Math.floor(countdown / 60)}:{(countdown % 60).toString().padStart(2, '0')}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setCountdown(180);
                        }}
                        className="text-[11px] font-black text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>{lang === 'th' ? 'รีเซ็ต QR ใหม่' : 'Reset QR Timer'}</span>
                      </button>
                    )}
                  </div>

                  {/* Dynamic Scannable PromptPay QR Preview */}
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setIsQrModalOpen(true);
                    }}
                    className="group relative w-48 bg-white p-3 rounded-2xl border border-slate-200 hover:border-rose-400 shadow-md mx-auto flex flex-col items-center justify-center transition-all cursor-pointer"
                  >
                    <div className="w-full bg-[#0F2B5B] text-white py-1 rounded-t-lg text-[9px] font-black uppercase tracking-wider mb-2">
                      Thai QR · PromptPay
                    </div>
                    {inlineQrUrl ? (
                      <img
                        src={inlineQrUrl}
                        alt={`PromptPay QR ฿${total.toFixed(2)}`}
                        className="w-36 h-36 object-contain"
                      />
                    ) : (
                      <div className="w-36 h-36 flex items-center justify-center bg-slate-100 rounded-lg text-[11px] font-bold text-slate-400">
                        <QrCode className="w-7 h-7 animate-pulse" />
                      </div>
                    )}
                    <div className="w-full pt-1.5 mt-1.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-black text-slate-800 tabular-nums">
                      <span>฿{total.toFixed(2)}</span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-500 group-hover:underline">
                        <Maximize2 className="w-3 h-3" />
                        <span>{lang === 'th' ? 'ขยาย' : 'Expand'}</span>
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('medium');
                      setIsQrModalOpen(true);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer tabular-nums"
                  >
                    <QrCode className="w-4 h-4 shrink-0" />
                    <span>
                      {lang === 'th'
                        ? `เปิดหน้าต่าง QR โอนด่วน (฿${total.toFixed(2)})`
                        : `Open Dynamic PromptPay QR Modal (฿${total.toFixed(2)})`}
                    </span>
                  </button>

                  <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 text-left text-xs space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] text-slate-400 font-bold uppercase">{lang === 'th' ? 'ชื่อบัญชี' : 'Account Name'}</span>
                      <span className="font-extrabold text-slate-800 dark:text-white text-[11px] truncate">{storeSettings.promptpay.accountName}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] text-slate-400 font-bold uppercase">{lang === 'th' ? 'พร้อมเพย์' : 'PromptPay ID'}</span>
                      <span className="font-mono font-black text-rose-500 text-xs">{storeSettings.promptpay.accountNumber}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] text-slate-400 font-bold uppercase">{lang === 'th' ? 'ธนาคาร' : 'Bank'}</span>
                      <span className="text-[10px] text-slate-600 dark:text-slate-300 font-medium">{storeSettings.promptpay.bankName}</span>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-tight">
                    {storeSettings.promptpay.promptPayNote || t.promptPayInstructions}
                  </p>

                  {/* Slip Upload */}
                  <div className="space-y-2 text-left">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{t.uploadReceipt}</span>
                    </label>

                    <div className="relative">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleReceiptUpload}
                        className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                      />
                      <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:border-rose-500 transition-all">
                        {receiptUploading ? (
                          <>
                            <RefreshCw className="w-4 h-4 text-rose-500 animate-spin" />
                            <span>{lang === 'th' ? "กำลังประมวลผล..." : "Uploading..."}</span>
                          </>
                        ) : receipt ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-500" />
                            <span className="text-emerald-500">{lang === 'th' ? "อัปโหลดสลิปแล้ว" : "Receipt Uploaded!"}</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-4 h-4 text-rose-500" />
                            <span>{lang === 'th' ? "เลือกไฟล์สลิป" : "Choose Slip Image"}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {receipt && (
                      <div className="relative w-20 h-20 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden mx-auto mt-2">
                        <img src={receipt} alt="Payment Slip" className="w-full h-full object-cover" />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Cash Instructions */}
              {paymentMethod === 'cash' && (
                <div className="bg-slate-50 dark:bg-slate-950 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 text-center space-y-4">
                  <div className="inline-flex p-3 bg-rose-500/10 text-rose-500 rounded-full">
                    <ShoppingBag className="w-6 h-6 animate-bounce" />
                  </div>
                  <h4 className="font-extrabold text-sm text-slate-800 dark:text-white">
                    {lang === 'th' ? "รับสินค้าและชำระเงินที่ร้าน" : "Pay Cash at Pick Up"}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
                    {lang === 'th' 
                      ? "กรุณามารับสินค้าตามที่อยู่ร้านวัวลาย ซอย 2 และชำระเงินสดจำนวน ฿" + total + " เมื่อรับสินค้าเรียบร้อย"
                      : "Please pick up your items at Wua Lai Road Soi 2 and pay ฿" + total + " cash at the counter."}
                  </p>
                </div>
              )}

              {/* Special Instructions Summary in Checkout */}
              {specialInstructions.trim() && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-start gap-2.5 text-xs">
                  <MessageSquare className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <span className="font-extrabold text-slate-800 dark:text-white block text-[11px]">
                      {t.specialInstructionsNote}:
                    </span>
                    <p className="text-slate-600 dark:text-slate-300 text-[11px] break-words mt-0.5">
                      "{specialInstructions.trim()}"
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Checkout Footer */}
            <div className="p-5 border-t border-slate-100 dark:border-slate-800 space-y-3 bg-slate-50/50 dark:bg-slate-950/20">
              {stockError && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{stockError}</span>
                </div>
              )}

              <div className="flex justify-between items-end">
                <span className="font-bold text-xs text-slate-500 dark:text-slate-400">{t.cartTotal}</span>
                <span className="font-black text-rose-500 text-xl tabular-nums">฿{total}</span>
              </div>

              {!currentUser ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onLoginRequest();
                  }}
                  className="w-full py-3.5 bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 text-white rounded-2xl font-black text-sm transition-all flex items-center justify-center gap-2 active:scale-95 shadow-md cursor-pointer"
                >
                  <span>{lang === 'th' ? "กรุณาเข้าสู่ระบบก่อนสั่งซื้อ" : "Please Login to Place Order"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setStockError(null);
                      setStep('cart');
                    }}
                    className="flex-1 py-3 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-xs transition-all active:scale-95 cursor-pointer"
                  >
                    {lang === 'th' ? "ย้อนกลับ" : "Back"}
                  </button>

                  <button
                    type="button"
                    onClick={handlePlaceOrder}
                    disabled={paymentMethod === 'promptpay' && !receipt}
                    className="flex-[2] py-3 bg-rose-500 hover:bg-rose-600 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white rounded-2xl font-black text-xs transition-all flex items-center justify-center gap-1.5 active:scale-95 shadow-lg shadow-rose-500/10 disabled:shadow-none cursor-pointer"
                  >
                    <span>{t.placeOrder}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* ORDER TRACKING STEP */}
        {step === 'tracking' && activeOrder && (
          <div className="flex-1 flex flex-col p-5 justify-between overflow-y-auto gap-4">
            <div className="space-y-5 text-center py-3">
              <div className="inline-flex p-4 bg-emerald-500/10 text-emerald-500 rounded-full animate-bounce">
                <CheckCircle className="w-10 h-10" />
              </div>
              <div>
                <h4 className="font-black text-xl text-slate-800 dark:text-white tracking-tight">
                  {t.paymentSuccess}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Order ID: <span className="font-mono font-bold text-slate-700 dark:text-slate-300">#{activeOrder.id}</span>
                </p>
              </div>

              {/* Visual Status Tracker */}
              <div className="relative max-w-xs mx-auto pt-4">
                <div className="absolute left-6 top-10 bottom-6 w-0.5 bg-slate-100 dark:bg-slate-800 z-0">
                  <div 
                    className="w-full bg-emerald-500 transition-all duration-1000" 
                    style={{ 
                      height: 
                        trackingStatus === 'pending' ? '0%' : 
                        trackingStatus === 'preparing' ? '33%' : 
                        trackingStatus === 'ready' ? '66%' : '100%' 
                    }} 
                  />
                </div>

                <div className="space-y-6 relative z-10 text-left pl-1">
                  {/* Status 1: Pending */}
                  <div className="flex items-start gap-4">
                    <div className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                      trackingStatus === 'pending' || trackingStatus === 'preparing' || trackingStatus === 'ready' || trackingStatus === 'completed'
                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                    }`}>
                      1
                    </div>
                    <div>
                      <div className="font-extrabold text-xs text-slate-800 dark:text-white">{t.orderPending}</div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">We are verifying your transaction.</div>
                    </div>
                  </div>

                  {/* Status 2: Preparing */}
                  <div className="flex items-start gap-4">
                    <div className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                      trackingStatus === 'preparing' || trackingStatus === 'ready' || trackingStatus === 'completed'
                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                    }`}>
                      2
                    </div>
                    <div>
                      <div className="font-extrabold text-xs text-slate-800 dark:text-white">{t.orderPreparing}</div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">Our kitchen is preparing your orders fresh.</div>
                    </div>
                  </div>

                  {/* Status 3: Ready */}
                  <div className="flex items-start gap-4">
                    <div className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                      trackingStatus === 'ready' || trackingStatus === 'completed'
                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                    }`}>
                      3
                    </div>
                    <div>
                      <div className="font-extrabold text-xs text-slate-800 dark:text-white">{t.orderReady}</div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">Ready for pickup at Wua Lai Rd Soi 2!</div>
                    </div>
                  </div>

                  {/* Status 4: Completed */}
                  <div className="flex items-start gap-4">
                    <div className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                      trackingStatus === 'completed'
                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                    }`}>
                      4
                    </div>
                    <div>
                      <div className="font-extrabold text-xs text-slate-800 dark:text-white">{t.orderCompleted}</div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">Enjoy your delicious traditional treats!</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Real-time Kitchen & Pickup Map inside CartDrawer Tracking */}
              <div className="text-left">
                <OrderTrackingMap
                  order={{ ...activeOrder, status: trackingStatus }}
                  lang={lang}
                  prepProgressPercent={
                    trackingStatus === 'completed' || trackingStatus === 'ready'
                      ? 100
                      : trackingStatus === 'preparing'
                      ? 55
                      : 15
                  }
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="w-full py-3.5 bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 text-white rounded-2xl font-black text-sm transition-all flex items-center justify-center gap-2 active:scale-95 shadow-md cursor-pointer"
            >
              <span>{lang === 'th' ? "เสร็จสิ้น / สั่งซื้อเพิ่ม" : "Done / Order Again"}</span>
            </button>
          </div>
        )}

      </div>
    </div>

    <PromptPayQRModal
      isOpen={isQrModalOpen}
      onClose={() => setIsQrModalOpen(false)}
      total={total}
      countdown={countdown}
      onResetCountdown={() => setCountdown(180)}
      promptpay={storeSettings.promptpay}
      lang={lang}
      receipt={receipt}
      receiptUploading={receiptUploading}
      onReceiptUpload={handleReceiptUpload}
    />
    </>
  );
};
