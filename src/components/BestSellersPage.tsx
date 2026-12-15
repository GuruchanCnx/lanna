import React, { useState } from 'react';
import { 
  Flame, Star, TrendingUp, Heart, Plus, Zap, AlertTriangle, Check
} from 'lucide-react';
import { CartItem, Product } from '../lib/types';
import { Language } from '../lib/translations';
import { triggerHaptic } from '../lib/haptics';
import {
  TOPPING_CHOICES,
  DEFAULT_MIX_TOPPING_PRICE,
  calculateToppingsSurcharge,
} from '../lib/toppings';

interface BestSellersPageProps {
  products: Product[];
  cart?: CartItem[];
  lang: Language;
  isSimple: boolean;
  favorites: string[];
  onToggleFavorite: (productId: string, e?: React.MouseEvent) => void;
  onAddToCart: (product: Product) => void;
  recentlyAddedIds?: Record<string, boolean>;
  selectedBevOptions: Record<
    string,
    { temperature: 'hot' | 'cold'; toppings: 'none' | 'with'; selectedToppings?: string[] }
  >;
  onSelectOption: (
    productId: string,
    optionKey: 'temperature' | 'toppings' | 'selectedToppings',
    val: 'hot' | 'cold' | 'none' | 'with' | string[]
  ) => void;
}

export const BestSellersPage: React.FC<BestSellersPageProps> = ({
  products,
  cart = [],
  lang,
  isSimple,
  favorites,
  onToggleFavorite,
  onAddToCart,
  recentlyAddedIds = {},
  selectedBevOptions,
  onSelectOption,
}) => {
  const [filter, setFilter] = useState<'all' | 'snacks' | 'drinks' | 'ginger' | 'toast'>('all');

  // Curated Best Seller IDs matching Wua Lai Road Soi 2 catalog
  const bestSellerMeta: Record<string, { rank: number; badgeTh: string; badgeEn: string; salesCount: number; rating: number; tag: 'snacks' | 'drinks' | 'ginger' | 'toast' }> = {
    'snack-1': { rank: 1, badgeTh: '🔥 ขายดีอันดับ 1 ในตำนาน', badgeEn: '#1 All-Time Legend', salesCount: 5420, rating: 5.0, tag: 'snacks' },
    'snack-2': { rank: 2, badgeTh: '⭐ ชุดยอดฮิต ประจำโต๊ะ', badgeEn: '#2 Table Favorite Set', salesCount: 3890, rating: 4.9, tag: 'snacks' },
    'soymilk-2': { rank: 3, badgeTh: '🥣 ซิกเนเจอร์ทรงเครื่องแน่น', badgeEn: '#3 Loaded Grains Signature', salesCount: 4210, rating: 4.9, tag: 'drinks' },
    'milk-8': { rank: 4, badgeTh: '🧋 ชาไทยเข้มข้น นมสดแท้', badgeEn: '#4 Creamy Thai Tea Latte', salesCount: 3120, rating: 4.9, tag: 'drinks' },
    'ginger-4': { rank: 5, badgeTh: '🫚 เผ็ดร้อนไล่ลม เนื้อเนียน', badgeEn: '#5 Hot Ginger Douhua', salesCount: 2850, rating: 4.8, tag: 'ginger' },
    'toast-1': { rank: 6, badgeTh: '🍞 ปังปิ้งเตาถ่าน เนยฉ่ำ', badgeEn: '#6 Charcoal Butter Toast', salesCount: 2640, rating: 4.8, tag: 'toast' },
    'milk-7': { rank: 7, badgeTh: '🍵 ชาเขียวมัทฉะนมสด', badgeEn: '#7 Matcha Fresh Milk', salesCount: 2410, rating: 4.8, tag: 'drinks' },
    'soymilk-1': { rank: 8, badgeTh: '🥛 คั้นสดทุกเช้า สุขภาพดี', badgeEn: '#8 Fresh Morning Brew', salesCount: 2980, rating: 4.9, tag: 'drinks' },
    'toast-7': { rank: 9, badgeTh: '🍫 ช็อกโกแลตเข้มข้น', badgeEn: '#9 Dark Chocolate Toast', salesCount: 2150, rating: 4.8, tag: 'toast' }
  };

  // Filter products by best seller list
  const bestSellerProducts = products
    .filter(p => bestSellerMeta[p.id])
    .sort((a, b) => (bestSellerMeta[a.id]?.rank || 99) - (bestSellerMeta[b.id]?.rank || 99));

  const filteredProducts = bestSellerProducts.filter(p => {
    if (filter === 'all') return true;
    return bestSellerMeta[p.id]?.tag === filter;
  });

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-rose-500 via-rose-600 to-amber-600 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-rose-500/15">
        <div className="absolute top-0 right-0 -mr-12 -mt-12 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-amber-200 text-xs font-black uppercase tracking-wider">
            <Flame className="w-4 h-4 text-amber-300 animate-bounce" />
            <span>{lang === 'th' ? 'เมนูยอดนิยมอันดับ 1 ของเชียงใหม่' : 'Chiang Mai #1 Top Sellers'}</span>
          </div>

          <h2 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight leading-tight">
            {lang === 'th' ? 'สินค้าขายดีประจำร้าน' : 'Best Sellers & Customer Favorites'}
          </h2>

          <p className="text-xs sm:text-sm text-white/90 leading-relaxed max-w-xl">
            {lang === 'th' 
              ? 'คัดสรรเมนูยอดฮิตที่ลูกค้าทั้งคนเชียงใหม่และนักท่องเที่ยวสั่งซ้ำมากที่สุด ปาท่องโก๋สะบัดน้ำมันกรอบนอกนุ่มใน น้ำเต้าหู้ และปังปิ้งเตาถ่าน' 
              : 'Our highest-rated, most-ordered signature dishes. Handcrafted crispy Chinese donuts, creamy fresh soymilk, and charcoal toast.'}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-white/80 font-bold">
            <span className="flex items-center gap-1 bg-black/20 px-3 py-1 rounded-full">
              <Zap className="w-3.5 h-3.5 text-yellow-300" />
              <span>{lang === 'th' ? 'ทอดสดใหม่ทุกวัน' : 'Fried Fresh Daily'}</span>
            </span>
            <span className="flex items-center gap-1 bg-black/20 px-3 py-1 rounded-full">
              <Star className="w-3.5 h-3.5 text-yellow-300 fill-yellow-300" />
              <span>{lang === 'th' ? 'เรตติ้งเฉลี่ย 4.9/5' : '4.9/5 Average Rating'}</span>
            </span>
            <span className="flex items-center gap-1 bg-black/20 px-3 py-1 rounded-full">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-300" />
              <span>{lang === 'th' ? 'มากกว่า 25,000+ ออเดอร์' : '25,000+ Orders Placed'}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {[
          { key: 'all', labelTh: 'ทั้งหมด (Top 9)', labelEn: 'All Best Sellers' },
          { key: 'snacks', labelTh: 'ของทานเล่น & ปาท่องโก๋', labelEn: 'Snacks & Patongko' },
          { key: 'drinks', labelTh: 'น้ำเต้าหู้ & นมสด', labelEn: 'Soy Milk & Drinks' },
          { key: 'ginger', labelTh: 'เต้าฮวย & น้ำขิง', labelEn: 'Ginger & Douhua' },
          { key: 'toast', labelTh: 'ปังปิ้งเตาถ่าน', labelEn: 'Charcoal Toast' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setFilter(tab.key as 'all' | 'snacks' | 'drinks' | 'ginger' | 'toast');
            }}
            className={`px-4 py-2 rounded-2xl font-bold text-xs whitespace-nowrap transition-all active:scale-95 cursor-pointer ${
              filter === tab.key
                ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                : 'liquid-glass-card text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {lang === 'th' ? tab.labelTh : tab.labelEn}
          </button>
        ))}
      </div>

      {/* Products Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredProducts.map((p) => {
          const meta = bestSellerMeta[p.id];
          const isFav = favorites.includes(p.id);
          const isBeverage =
            p.isBeverage ||
            ['beverages', 'soymilk', 'milk', 'drinks', 'ginger'].includes(p.category);
          const bevOptions = selectedBevOptions[p.id] || { temperature: 'hot', toppings: 'none' };
          const toppingsSurcharge = isBeverage ? calculateToppingsSurcharge(bevOptions) : 0;
          const effectiveUnitPrice = p.price + toppingsSurcharge;
          const inCartQty = cart
            .filter((item) => item.product.id === p.id)
            .reduce((sum, item) => sum + item.quantity, 0);
          const remainingStock = Math.max(0, p.stock - inCartQty);
          const isOutOfStock = p.stock <= 0;
          const isMaxedInCart = p.stock > 0 && remainingStock <= 0;
          const isLowStock = p.stock > 0 && p.stock <= 10;

          return (
            <div 
              key={p.id}
              className={`liquid-glass-card rounded-3xl overflow-hidden flex flex-col justify-between transition-all hover:shadow-2xl relative group hover:-translate-y-1 ${
                isSimple ? 'border-2 border-slate-200 dark:border-slate-700' : ''
              } ${isOutOfStock ? 'opacity-80' : ''}`}
            >
              {/* Product Image & Badges */}
              <div className="relative aspect-[4/3] bg-slate-50 dark:bg-slate-950 overflow-hidden">
                <img 
                  src={p.image} 
                  alt={lang === 'th' ? p.nameTh : p.nameEn}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (!target.dataset.fallbackApplied) {
                      target.dataset.fallbackApplied = '1';
                      target.src = '/images/patongko-soy.png';
                    }
                  }}
                  className={`w-full h-full object-cover transition-transform duration-500 ${
                    isOutOfStock ? 'grayscale contrast-75' : 'group-hover:scale-105'
                  }`}
                />

                {isOutOfStock && (
                  <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center z-10">
                    <span className="px-3.5 py-1.5 rounded-2xl bg-rose-600 text-white text-xs font-black shadow-lg border border-white/25">
                      {lang === 'th' ? 'สินค้าหมดชั่วคราว' : 'Out of Stock'}
                    </span>
                  </div>
                )}

                {/* Rank Badge */}
                <div className="absolute top-3 left-3 flex items-center gap-1.5 z-10">
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center font-black text-xs shadow-md ${
                    meta?.rank === 1 
                      ? 'bg-amber-400 text-amber-950 ring-2 ring-white/80' 
                      : meta?.rank === 2 
                      ? 'bg-slate-200 text-slate-900 ring-2 ring-white/80' 
                      : meta?.rank === 3 
                      ? 'bg-amber-700 text-white ring-2 ring-white/80' 
                      : 'bg-slate-900/80 text-white backdrop-blur-sm'
                  }`}>
                    #{meta?.rank}
                  </span>
                  {meta && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-950/80 text-white backdrop-blur-md shadow-sm">
                      {lang === 'th' ? meta.badgeTh : meta.badgeEn}
                    </span>
                  )}
                </div>

                {/* Low Stock Warning */}
                {isLowStock && (
                  <span className="absolute bottom-3 left-3 z-10 bg-amber-500/95 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-lg shadow-sm tabular-nums flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {lang === 'th' ? `เหลือ ${p.stock} ชิ้น` : `${p.stock} left`}
                  </span>
                )}

                {/* Favorite Heart Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    triggerHaptic('light');
                    onToggleFavorite(p.id, e);
                  }}
                  title={isFav ? (lang === 'th' ? "ลบออกจากรายการโปรด" : "Remove from favorites") : (lang === 'th' ? "เพิ่มในรายการโปรด" : "Add to favorites")}
                  className={`absolute top-3 right-3 z-20 w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md transition-all active:scale-75 shadow-md cursor-pointer ${
                    isFav
                      ? 'bg-rose-500 text-white shadow-rose-500/30 ring-2 ring-white/50'
                      : 'bg-white/85 dark:bg-slate-900/85 text-slate-400 hover:text-rose-500 hover:bg-white'
                  }`}
                >
                  <Heart className={`w-4 h-4 transition-transform ${isFav ? 'fill-current scale-110' : ''}`} />
                </button>

                {/* Price Pill */}
                <div className="absolute bottom-3 right-3 bg-rose-500 text-white text-xs font-black px-3 py-1 rounded-full shadow-md tabular-nums">
                  ฿{effectiveUnitPrice}
                  {toppingsSurcharge > 0 ? ` (+฿${toppingsSurcharge})` : ''}
                </div>
              </div>

              {/* Info Body */}
              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold mb-1">
                    <span className="flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                      <span className="text-slate-700 dark:text-slate-200">{meta?.rating || 4.9}</span>
                    </span>
                    <span>
                      {meta?.salesCount?.toLocaleString()} {lang === 'th' ? 'สั่งแล้ว' : 'ordered'}
                    </span>
                  </div>

                  <h3 className={`font-black text-slate-800 dark:text-white leading-tight ${isSimple ? 'text-lg' : 'text-base'}`}>
                    {lang === 'th' ? p.nameTh : p.nameEn}
                  </h3>

                  <p className={`text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed ${isSimple ? 'text-sm' : 'text-xs'}`}>
                    {lang === 'th' ? p.descriptionTh : p.descriptionEn}
                  </p>
                </div>

                {/* Prominent Beverage Customization Options */}
                {isBeverage && (
                  <div className="bg-slate-50/90 dark:bg-slate-950/75 p-3 rounded-2xl border border-slate-200/80 dark:border-white/15 space-y-2.5">
                    <div className="space-y-1">
                      <span className={`block font-extrabold text-slate-500 dark:text-slate-400 ${isSimple ? 'text-xs' : 'text-[11px]'}`}>
                        {lang === 'th' ? '1. เลือกร้อน / เย็น' : '1. Temperature'}
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          aria-pressed={bevOptions.temperature === 'hot'}
                          onClick={() => {
                            triggerHaptic('light');
                            onSelectOption(p.id, 'temperature', 'hot');
                          }}
                          className={`${isSimple ? 'min-h-[44px] text-sm' : 'min-h-[38px] text-xs'} px-2.5 py-1.5 rounded-xl font-black transition-all cursor-pointer border whitespace-nowrap ${
                            bevOptions.temperature === 'hot'
                              ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-rose-300'
                          }`}
                        >
                          🔥 {lang === 'th' ? 'ร้อน' : 'Hot'}
                        </button>
                        <button
                          type="button"
                          aria-pressed={bevOptions.temperature === 'cold'}
                          onClick={() => {
                            triggerHaptic('light');
                            onSelectOption(p.id, 'temperature', 'cold');
                          }}
                          className={`${isSimple ? 'min-h-[44px] text-sm' : 'min-h-[38px] text-xs'} px-2.5 py-1.5 rounded-xl font-black transition-all cursor-pointer border whitespace-nowrap ${
                            bevOptions.temperature === 'cold'
                              ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-sky-300'
                          }`}
                        >
                          🧊 {lang === 'th' ? 'เย็น' : 'Cold'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className={`block font-extrabold text-slate-500 dark:text-slate-400 ${isSimple ? 'text-xs' : 'text-[11px]'}`}>
                        {lang === 'th' ? '2. ใส่เครื่อง / ท็อปปิ้ง' : '2. Toppings'}
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          aria-pressed={bevOptions.toppings === 'none'}
                          onClick={() => {
                            triggerHaptic('light');
                            onSelectOption(p.id, 'toppings', 'none');
                          }}
                          className={`${isSimple ? 'min-h-[44px] text-sm' : 'min-h-[38px] text-xs'} px-2 py-1.5 rounded-xl font-black transition-all cursor-pointer border whitespace-nowrap ${
                            bevOptions.toppings === 'none'
                              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {lang === 'th' ? 'ไม่ใส่เครื่อง' : 'Plain'}
                        </button>
                        <button
                          type="button"
                          aria-pressed={bevOptions.toppings === 'with'}
                          onClick={() => {
                            triggerHaptic('light');
                            onSelectOption(p.id, 'toppings', 'with');
                          }}
                          className={`${isSimple ? 'min-h-[44px] text-sm' : 'min-h-[38px] text-xs'} px-2 py-1.5 rounded-xl font-black transition-all cursor-pointer border whitespace-nowrap tabular-nums ${
                            bevOptions.toppings === 'with'
                              ? 'bg-rose-500 text-white border-rose-500 shadow-sm shadow-rose-500/20'
                              : 'bg-rose-50/70 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300 border-rose-300 dark:border-rose-700/70 hover:bg-rose-100 dark:hover:bg-rose-950/50'
                          }`}
                        >
                          ✨ {lang === 'th' ? 'ใส่เครื่อง' : 'With Toppings'}{' '}
                          <span className={bevOptions.toppings === 'with' ? 'text-rose-100' : 'text-rose-500'}>
                            (+฿{bevOptions.toppings === 'with' ? toppingsSurcharge : DEFAULT_MIX_TOPPING_PRICE})
                          </span>
                        </button>
                      </div>
                    </div>

                    {bevOptions.toppings === 'with' && (
                      <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className={`font-black text-rose-600 dark:text-rose-400 tabular-nums ${isSimple ? 'text-xs' : 'text-[11px]'}`}>
                            {lang === 'th' ? 'แตะเลือกเครื่อง (+฿5/อย่าง)' : 'Tap toppings (+฿5 each)'}
                            {bevOptions.selectedToppings && bevOptions.selectedToppings.length > 0
                              ? ` · +฿${toppingsSurcharge}`
                              : ` · ${lang === 'th' ? 'คละ +฿5' : 'Mix +฿5'}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              const selected = bevOptions.selectedToppings || [];
                              onSelectOption(
                                p.id,
                                'selectedToppings',
                                selected.length === TOPPING_CHOICES.length
                                  ? []
                                  : TOPPING_CHOICES.map((c) => c.id)
                              );
                            }}
                            className="text-[11px] font-extrabold text-slate-600 hover:text-rose-500 dark:text-slate-300 cursor-pointer underline underline-offset-2"
                          >
                            {(bevOptions.selectedToppings?.length || 0) === TOPPING_CHOICES.length
                              ? lang === 'th'
                                ? 'ล้าง'
                                : 'Clear'
                              : lang === 'th'
                              ? 'รวมทุกอย่าง'
                              : 'Select All'}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          {TOPPING_CHOICES.map((choice) => {
                            const selected = bevOptions.selectedToppings || [];
                            const isPicked = selected.includes(choice.id);
                            return (
                              <button
                                key={choice.id}
                                type="button"
                                aria-pressed={isPicked}
                                onClick={() => {
                                  triggerHaptic('light');
                                  const next = isPicked
                                    ? selected.filter((id) => id !== choice.id)
                                    : [...selected, choice.id];
                                  onSelectOption(p.id, 'selectedToppings', next);
                                }}
                                className={`${isSimple ? 'min-h-[44px] text-xs px-2.5' : 'min-h-[36px] text-[11px] px-2'} py-1.5 rounded-xl font-bold border flex items-center justify-between gap-1 transition-all cursor-pointer text-left ${
                                  isPicked
                                    ? 'bg-rose-500 text-white border-rose-500'
                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-rose-300'
                                }`}
                              >
                                <span className="truncate">
                                  {lang === 'th' ? choice.nameTh : choice.nameEn}
                                </span>
                                <span className={`font-mono text-[10px] font-black tabular-nums shrink-0 flex items-center gap-0.5 ${
                                  isPicked ? 'text-white' : 'text-rose-500'
                                }`}>
                                  +฿{choice.price}
                                  {isPicked && <Check className="w-3 h-3 shrink-0" />}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Add to Cart Button */}
                <div className="pt-2">
                  <button
                    id={`add-btn-${p.id}`}
                    type="button"
                    disabled={isOutOfStock || isMaxedInCart}
                    onClick={() => {
                      if (isOutOfStock || isMaxedInCart) {
                        triggerHaptic('warning');
                        return;
                      }
                      triggerHaptic('medium');
                      onAddToCart(p);
                    }}
                    className={`w-full font-extrabold rounded-2xl transition-all flex items-center justify-center gap-1.5 ${
                      isSimple ? 'min-h-[50px] py-3.5 text-base' : 'min-h-[42px] py-2.5 text-xs'
                    } ${
                      isOutOfStock || isMaxedInCart
                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                        : recentlyAddedIds[p.id]
                        ? 'bg-emerald-500 text-white active:scale-95 shadow-lg shadow-emerald-500/20 cursor-pointer'
                        : 'bg-rose-500 hover:bg-rose-600 text-white active:scale-95 shadow-lg shadow-rose-500/10 cursor-pointer'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {isOutOfStock
                        ? lang === 'th' ? 'สินค้าหมด' : 'Out of Stock'
                        : isMaxedInCart
                        ? lang === 'th' ? 'ครบจำนวนในคลังแล้ว' : 'Max Stock in Cart'
                        : recentlyAddedIds[p.id]
                        ? lang === 'th' ? '✓ ใส่ตะกร้าแล้ว!' : '✓ Added!'
                        : lang === 'th' ? 'ใส่ตะกร้า' : 'Add to Cart'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

