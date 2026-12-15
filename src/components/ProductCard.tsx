import React from 'react';
import { Heart, ShoppingBag, Flame, Sparkles, AlertTriangle, Check } from 'lucide-react';
import { Product } from '../lib/types';
import { Language, translations } from '../lib/translations';
import { triggerHaptic } from '../lib/haptics';
import {
  TOPPING_CHOICES,
  DEFAULT_MIX_TOPPING_PRICE,
  calculateToppingsSurcharge,
} from '../lib/toppings';

export interface ProductCardProps {
  product: Product;
  isSimple?: boolean;
  lang: Language;
  isFavorite: boolean;
  isHighlighted?: boolean;
  justAdded?: boolean;
  onToggleFavorite: (productId: string, e: React.MouseEvent) => void;
  onAddToCart: (product: Product) => void;
  inCartQty?: number;
  bevOptions?: {
    temperature?: 'hot' | 'cold';
    toppings?: 'none' | 'with';
    selectedToppings?: string[];
  };
  onOptionChange?: (
    productId: string,
    key: 'temperature' | 'toppings' | 'selectedToppings',
    value: 'hot' | 'cold' | 'none' | 'with' | string[]
  ) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isSimple = false,
  lang,
  isFavorite,
  isHighlighted = false,
  justAdded = false,
  onToggleFavorite,
  onAddToCart,
  inCartQty = 0,
  bevOptions = { temperature: 'hot', toppings: 'none' },
  onOptionChange,
}) => {
  const t = translations[lang];
  const isDrink =
    product.isBeverage ||
    ['beverages', 'soymilk', 'milk', 'drinks', 'ginger'].includes(product.category);
  const toppingsSurcharge = isDrink ? calculateToppingsSurcharge(bevOptions) : 0;
  const effectiveUnitPrice = product.price + toppingsSurcharge;
  const remainingStock = Math.max(0, product.stock - inCartQty);
  const isOutOfStock = product.stock <= 0;
  const isMaxedInCart = product.stock > 0 && remainingStock <= 0;
  const isLowStock = product.stock > 0 && product.stock <= 10;

  return (
    <div 
      id={`product-card-${product.id}`}
      className={`liquid-glass-card rounded-3xl p-4 flex flex-col justify-between transition-all duration-200 hover:shadow-xl relative group ${
        isSimple ? 'border-2 border-slate-200 dark:border-slate-700 p-5' : ''
      } ${isOutOfStock ? 'opacity-80' : ''} ${
        isHighlighted ? 'ring-2 ring-rose-500 shadow-xl shadow-rose-500/20' : ''
      }`}
    >
      <div className="space-y-3">
        {/* Product Image & Badges Container */}
        <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-100/70 dark:bg-slate-950/70">
          <img 
            src={product.image} 
            alt={lang === 'th' ? product.nameTh : product.nameEn} 
            className={`w-full h-full object-cover transition-transform duration-500 ${
              isOutOfStock ? 'grayscale contrast-75' : 'group-hover:scale-105'
            }`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.dataset.fallbackApplied) {
                target.dataset.fallbackApplied = '1';
                target.src = '/images/patongko-soy.png';
              }
            }}
          />

          {/* Out of Stock Overlay */}
          {isOutOfStock && (
            <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center z-10">
              <span className="px-3.5 py-1.5 rounded-2xl bg-rose-600 text-white text-xs font-black tracking-wide shadow-lg border border-white/25">
                {lang === 'th' ? 'สินค้าหมดชั่วคราว' : 'Out of Stock'}
              </span>
            </div>
          )}

          {/* Visual New / Trending Badge */}
          {product.badge === 'trending' && (
            <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1 px-2.5 py-1 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-md shadow-rose-500/30 text-[10px] font-black tracking-wide border border-white/25 backdrop-blur-sm">
              <Flame className="w-3.5 h-3.5 fill-current text-yellow-200 animate-pulse" />
              <span>{t.badgeTrending}</span>
            </div>
          )}

          {product.badge === 'new' && (
            <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1 px-2.5 py-1 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 text-white shadow-md shadow-emerald-500/30 text-[10px] font-black tracking-wide border border-white/25 backdrop-blur-sm">
              <Sparkles className="w-3.5 h-3.5 text-emerald-100 animate-spin-slow" />
              <span>{t.badgeNew}</span>
            </div>
          )}

          {/* Low Stock Warning */}
          {isLowStock && (
            <span 
              className={`absolute ${product.badge ? 'top-10' : 'top-2.5'} left-2.5 z-10 bg-amber-500/95 text-slate-950 text-[9px] font-black px-2 py-0.5 rounded-lg shadow-sm backdrop-blur-xs tabular-nums flex items-center gap-1`}
            >
              <AlertTriangle className="w-2.5 h-2.5" />
              {lang === 'th' ? `เหลือ ${product.stock} ชิ้น` : `${product.stock} left`}
            </span>
          )}

          {/* Favorite Toggle Button */}
          <button
            type="button"
            onClick={(e) => {
              triggerHaptic('light');
              onToggleFavorite(product.id, e);
            }}
            title={isFavorite ? (lang === 'th' ? "ลบออกจากรายการโปรด" : "Remove from favorites") : (lang === 'th' ? "เพิ่มในรายการโปรด" : "Add to favorites")}
            aria-label={isFavorite ? "Favorited" : "Add to favorites"}
            className={`absolute top-2 right-2 z-20 w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md transition-all active:scale-75 shadow-md cursor-pointer ${
              isFavorite
                ? 'bg-rose-500 text-white shadow-rose-500/30 ring-2 ring-white/60 dark:ring-slate-900/60'
                : 'bg-white/85 dark:bg-slate-900/85 text-slate-500 hover:text-rose-500 hover:bg-white dark:hover:bg-slate-900'
            }`}
          >
            <Heart className={`w-4 h-4 transition-transform ${isFavorite ? 'fill-current scale-110' : ''}`} />
          </button>
        </div>

        {/* Product Details */}
        <div>
          <div className="flex items-start justify-between gap-2">
            <h4 className={`font-black text-slate-800 dark:text-white leading-tight ${isSimple ? 'text-lg' : 'text-sm'}`}>
              {lang === 'th' ? product.nameTh : product.nameEn}
            </h4>
            {inCartQty > 0 && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap flex-shrink-0">
                {inCartQty} {lang === 'th' ? 'ในตะกร้า' : 'in cart'}
              </span>
            )}
          </div>

          {product.descriptionTh && (
            <p className={`text-slate-500 dark:text-slate-400 mt-1 leading-relaxed line-clamp-2 ${isSimple ? 'text-xs' : 'text-[11px]'}`}>
              {lang === 'th' ? product.descriptionTh : product.descriptionEn}
            </p>
          )}
        </div>

        {/* Prominent Customization Options for All Beverages (Visible in Normal & Simple Mode) */}
        {isDrink && onOptionChange && (
          <div className="bg-slate-50/90 dark:bg-slate-950/75 p-3 rounded-2xl space-y-2.5 border border-slate-200/80 dark:border-white/15">
            {/* Temperature Switch */}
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
                    onOptionChange(product.id, 'temperature', 'hot');
                  }}
                  className={`${isSimple ? 'min-h-[46px] text-sm' : 'min-h-[38px] text-xs'} px-3 py-1.5 rounded-xl font-black transition-all cursor-pointer border whitespace-nowrap ${
                    bevOptions.temperature === 'hot'
                      ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-rose-300'
                  }`}
                >
                  🔥 {t.hot}
                </button>
                <button
                  type="button"
                  aria-pressed={bevOptions.temperature === 'cold'}
                  onClick={() => {
                    triggerHaptic('light');
                    onOptionChange(product.id, 'temperature', 'cold');
                  }}
                  className={`${isSimple ? 'min-h-[46px] text-sm' : 'min-h-[38px] text-xs'} px-3 py-1.5 rounded-xl font-black transition-all cursor-pointer border whitespace-nowrap ${
                    bevOptions.temperature === 'cold'
                      ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-sky-300'
                  }`}
                >
                  🧊 {t.cold}
                </button>
              </div>
            </div>

            {/* Toppings Switch (High-visibility With Toppings button) */}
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
                    onOptionChange(product.id, 'toppings', 'none');
                  }}
                  className={`${isSimple ? 'min-h-[46px] text-sm' : 'min-h-[38px] text-xs'} px-2.5 py-1.5 rounded-xl font-black transition-all cursor-pointer border whitespace-nowrap ${
                    bevOptions.toppings === 'none'
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  {t.noToppings}
                </button>
                <button
                  type="button"
                  aria-pressed={bevOptions.toppings === 'with'}
                  onClick={() => {
                    triggerHaptic('light');
                    onOptionChange(product.id, 'toppings', 'with');
                  }}
                  className={`${isSimple ? 'min-h-[46px] text-sm' : 'min-h-[38px] text-xs'} px-2.5 py-1.5 rounded-xl font-black transition-all cursor-pointer border whitespace-nowrap tabular-nums ${
                    bevOptions.toppings === 'with'
                      ? 'bg-rose-500 text-white border-rose-500 shadow-sm shadow-rose-500/20'
                      : 'bg-rose-50/70 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300 border-rose-300 dark:border-rose-700/70 hover:bg-rose-100 dark:hover:bg-rose-950/50'
                  }`}
                >
                  ✨ {t.withToppings}{' '}
                  <span className={bevOptions.toppings === 'with' ? 'text-rose-100' : 'text-rose-500'}>
                    (+฿{bevOptions.toppings === 'with' ? toppingsSurcharge : DEFAULT_MIX_TOPPING_PRICE})
                  </span>
                </button>
              </div>
            </div>

            {/* Clickable Toppings Selector Grid (shown when 'with' is selected) */}
            {bevOptions.toppings === 'with' && (
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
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
                      if (selected.length === TOPPING_CHOICES.length) {
                        onOptionChange(product.id, 'selectedToppings', []);
                      } else {
                        onOptionChange(
                          product.id,
                          'selectedToppings',
                          TOPPING_CHOICES.map((c) => c.id)
                        );
                      }
                    }}
                    className={`${isSimple ? 'text-xs' : 'text-[11px]'} font-extrabold text-slate-600 hover:text-rose-500 dark:text-slate-300 cursor-pointer underline underline-offset-2`}
                  >
                    {(bevOptions.selectedToppings?.length || 0) === TOPPING_CHOICES.length
                      ? lang === 'th'
                        ? 'ล้างทั้งหมด'
                        : 'Clear'
                      : lang === 'th'
                      ? 'ใส่รวมทุกอย่าง'
                      : 'Select All'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {TOPPING_CHOICES.map((choice) => {
                    const currentSelected = bevOptions.selectedToppings || [];
                    const isPicked = currentSelected.includes(choice.id);
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        aria-pressed={isPicked}
                        onClick={() => {
                          triggerHaptic('light');
                          const next = isPicked
                            ? currentSelected.filter((id) => id !== choice.id)
                            : [...currentSelected, choice.id];
                          onOptionChange(product.id, 'selectedToppings', next);
                        }}
                        className={`${isSimple ? 'min-h-[44px] text-xs px-2.5' : 'min-h-[36px] text-[11px] px-2'} py-1.5 rounded-xl font-bold border flex items-center justify-between gap-1 transition-all cursor-pointer text-left ${
                          isPicked
                            ? 'bg-rose-500 text-white border-rose-500 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200/90 dark:border-slate-700 hover:border-rose-300'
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
      </div>

      {/* Footer Action: Price & Add to Cart */}
      <div className="flex items-center justify-between gap-3 pt-3 mt-3 border-t border-slate-200/60 dark:border-white/10">
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className={`font-black text-rose-500 tabular-nums ${isSimple ? 'text-xl' : 'text-base'}`}>
              ฿{effectiveUnitPrice}
            </span>
            {toppingsSurcharge > 0 && (
              <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                (฿{product.price}+฿{toppingsSurcharge})
              </span>
            )}
          </div>
          <span className="block text-[10px] font-semibold text-slate-400 tabular-nums">
            {isOutOfStock
              ? lang === 'th' ? 'หมดสต็อก' : 'Sold out'
              : lang === 'th' ? `คงเหลือ ${remainingStock}` : `${remainingStock} avail`}
          </span>
        </div>
        <button
          id={`add-btn-${product.id}`}
          type="button"
          disabled={isOutOfStock || isMaxedInCart}
          onClick={() => {
            if (isOutOfStock || isMaxedInCart) {
              triggerHaptic('warning');
              return;
            }
            triggerHaptic('medium');
            onAddToCart(product);
          }}
          className={`min-h-[42px] px-4 py-2 rounded-xl font-black text-xs transition-all flex items-center gap-1.5 whitespace-nowrap ${
            isOutOfStock || isMaxedInCart
              ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
              : justAdded
              ? 'bg-emerald-500 text-white active:scale-95 shadow-md shadow-emerald-500/25 cursor-pointer'
              : 'bg-rose-500 hover:bg-rose-600 text-white active:scale-95 shadow-md shadow-rose-500/20 cursor-pointer'
          } ${isSimple ? 'text-sm min-h-[48px] py-3 px-5 rounded-2xl' : ''}`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>
            {isOutOfStock
              ? lang === 'th' ? 'หมด' : 'Sold Out'
              : isMaxedInCart
              ? lang === 'th' ? 'ครบจำนวน' : 'Max in Cart'
              : justAdded
              ? lang === 'th' ? '✓ ใส่ตะกร้าแล้ว!' : '✓ Added!'
              : t.addToCart}
          </span>
        </button>
      </div>
    </div>
  );
};

