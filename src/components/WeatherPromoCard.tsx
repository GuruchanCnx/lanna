import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CloudRain,
  Sun,
  Wind,
  Sparkles,
  RefreshCw,
  Check,
  Plus,
  Settings2,
  Droplets,
  Thermometer,
} from 'lucide-react';
import { Product } from '../lib/types';
import { Language } from '../lib/translations';
import { getStoreSettings } from '../lib/storeSettings';
import {
  buildWeatherPromoPlan,
  fetchChiangMaiWeather,
  getWeatherConditionLabel,
  isWeatherPromoClaimed,
  LiveWeatherReading,
  ResolvedWeatherBucket,
  resolveRecommendedWeatherProducts,
  setWeatherPromoClaimed,
} from '../lib/weatherPromo';
import { triggerHaptic } from '../lib/haptics';

interface WeatherPromoCardProps {
  products: Product[];
  lang: Language;
  isSimple?: boolean;
  variant?: 'banner' | 'compact';
  canEdit?: boolean;
  onOrderProduct: (product: Product) => void;
  onOpenWeatherSettings?: () => void;
}

function getConditionVisuals(condition: ResolvedWeatherBucket) {
  switch (condition) {
    case 'cool':
      return {
        Icon: Wind,
        surfaceClass:
          'from-sky-500/10 via-amber-500/8 to-transparent border-sky-500/25',
        iconBgClass: 'bg-sky-500 text-white shadow-sky-500/25',
        accentTextClass: 'text-sky-600 dark:text-sky-400',
      };
    case 'sunny':
      return {
        Icon: Sun,
        surfaceClass:
          'from-amber-500/12 via-orange-500/8 to-transparent border-amber-500/25',
        iconBgClass: 'bg-amber-500 text-white shadow-amber-500/25',
        accentTextClass: 'text-amber-600 dark:text-amber-400',
      };
    case 'rainy':
      return {
        Icon: CloudRain,
        surfaceClass:
          'from-indigo-500/10 via-sky-500/8 to-transparent border-indigo-500/25',
        iconBgClass: 'bg-indigo-500 text-white shadow-indigo-500/25',
        accentTextClass: 'text-indigo-600 dark:text-indigo-400',
      };
    default:
      return {
        Icon: Sparkles,
        surfaceClass:
          'from-emerald-500/10 via-amber-500/8 to-transparent border-emerald-500/25',
        iconBgClass: 'bg-emerald-500 text-white shadow-emerald-500/25',
        accentTextClass: 'text-emerald-600 dark:text-emerald-400',
      };
  }
}

export const WeatherPromoCard: React.FC<WeatherPromoCardProps> = ({
  products,
  lang,
  isSimple = false,
  variant = 'banner',
  canEdit = false,
  onOrderProduct,
  onOpenWeatherSettings,
}) => {
  const [storeSettings, setStoreSettings] = useState(() => getStoreSettings());
  const [reading, setReading] = useState<LiveWeatherReading>({
    tempC: 25,
    humidityPct: 68,
    weatherCode: 1,
    condition: 'mild',
    isLiveApi: false,
    fetchedAt: new Date().toISOString(),
  });
  const [loading, setLoading] = useState(false);
  const [claimed, setClaimed] = useState(() => isWeatherPromoClaimed());
  const [justAddedSet, setJustAddedSet] = useState(false);

  const loadWeather = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const next = await fetchChiangMaiWeather(force);
      setReading(next);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWeather(false);

    const handleSettingsSync = () => {
      setStoreSettings(getStoreSettings());
    };
    const handleClaimSync = () => {
      setClaimed(isWeatherPromoClaimed());
    };
    window.addEventListener('store-settings-updated', handleSettingsSync);
    window.addEventListener('weather-promo-updated', handleClaimSync);
    return () => {
      window.removeEventListener('store-settings-updated', handleSettingsSync);
      window.removeEventListener('weather-promo-updated', handleClaimSync);
    };
  }, [loadWeather]);

  const plan = useMemo(() => {
    void storeSettings;
    return buildWeatherPromoPlan(reading);
  }, [reading, storeSettings]);

  const matchedProducts = useMemo(
    () => resolveRecommendedWeatherProducts(plan, products),
    [plan, products]
  );

  if (!storeSettings.weatherPromo.enabled) {
    return null;
  }

  const visuals = getConditionVisuals(plan.effectiveCondition);
  const WeatherIcon = visuals.Icon;
  const conditionText = getWeatherConditionLabel(plan.effectiveCondition, lang);

  const handleClaimAndAdd = (productList: Product[]) => {
    triggerHaptic('medium');
    setWeatherPromoClaimed(true);
    setClaimed(true);
    productList.forEach((p) => onOrderProduct(p));
    setJustAddedSet(true);
    window.setTimeout(() => setJustAddedSet(false), 2400);
  };

  const handleToggleClaimOnly = () => {
    triggerHaptic('light');
    const next = !claimed;
    setWeatherPromoClaimed(next);
    setClaimed(next);
  };

  if (variant === 'compact') {
    const leadProduct = matchedProducts[0];
    return (
      <section
        aria-label={lang === 'th' ? 'โปรโมชั่นตามสภาพอากาศเชียงใหม่' : 'Chiang Mai Weather Promo'}
        className={`liquid-glass-card rounded-2xl px-4 py-3 border bg-gradient-to-r ${visuals.surfaceClass} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm flex-shrink-0 ${visuals.iconBgClass}`}>
            <WeatherIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <span className={visuals.accentTextClass}>
                {lang === 'th' ? 'สภาพอากาศวัวลาย' : 'Wua Lai Weather'} · {reading.tempC}°C · {conditionText}
              </span>
              {plan.discountBaht > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-rose-600 dark:text-rose-400 font-black tabular-nums">
                    {lang === 'th' ? `ลดเพิ่ม ฿${plan.discountBaht}` : `-฿${plan.discountBaht} Promo`}
                  </span>
                </>
              )}
            </div>
            <p className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
              {lang === 'th' ? plan.headlineTh : plan.headlineEn}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {leadProduct && (
            <button
              type="button"
              onClick={() => handleClaimAndAdd([leadProduct])}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                justAddedSet
                  ? 'bg-emerald-500 text-white'
                  : 'bg-rose-500 hover:bg-rose-600 text-white shadow-xs'
              }`}
            >
              {justAddedSet ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>
                {justAddedSet
                  ? lang === 'th' ? 'เพิ่มและใช้สิทธิ์แล้ว' : 'Added & Applied'
                  : lang === 'th'
                  ? `สั่ง ${leadProduct.nameTh}`
                  : `Order ${leadProduct.nameEn.split(' ')[0]}`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleClaimOnly}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer whitespace-nowrap tabular-nums ${
              claimed
                ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                : 'bg-white/80 dark:bg-slate-900/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-rose-300'
            }`}
          >
            {claimed
              ? lang === 'th' ? `ใช้สิทธิ์ -฿${plan.discountBaht} อยู่` : `Promo -฿${plan.discountBaht} On`
              : lang === 'th' ? `รับสิทธิ์ -฿${plan.discountBaht}` : `Claim -฿${plan.discountBaht}`}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={lang === 'th' ? 'โปรโมชั่นจับคู่สภาพอากาศเชียงใหม่' : 'Chiang Mai Live Weather Promo'}
      className={`liquid-glass-card rounded-3xl p-5 sm:p-6 border bg-gradient-to-br ${visuals.surfaceClass} space-y-4`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0 ${visuals.iconBgClass}`}
          >
            <WeatherIcon className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>

          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
              <span className={`uppercase tracking-wider ${visuals.accentTextClass}`}>
                {lang === 'th' ? plan.badgeTh : plan.badgeEn}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 tabular-nums">
                <Thermometer className="w-3.5 h-3.5 text-rose-500" />
                <span>{reading.tempC}°C</span>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 tabular-nums">
                <Droplets className="w-3.5 h-3.5 text-sky-500" />
                <span>{reading.humidityPct}%</span>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-slate-500 dark:text-slate-400">
                {conditionText}
                {plan.isOverridden
                  ? lang === 'th' ? ' (ตั้งค่าโดยร้าน)' : ' (Shop Pin)'
                  : reading.isLiveApi
                  ? lang === 'th' ? ' · ข้อมูลสดเชียงใหม่' : ' · Live Chiang Mai'
                  : ''}
              </span>
            </div>

            <h3
              className={`font-black text-slate-900 dark:text-white tracking-tight leading-snug ${
                isSimple ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
              }`}
            >
              {lang === 'th' ? plan.headlineTh : plan.headlineEn}
            </h3>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              {lang === 'th' ? plan.subtextTh : plan.subtextEn}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          {matchedProducts.length > 0 && (
            <button
              type="button"
              onClick={() => handleClaimAndAdd(matchedProducts.slice(0, 2))}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all active:scale-95 cursor-pointer shadow-md whitespace-nowrap tabular-nums ${
                justAddedSet
                  ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/20'
                  : 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/25'
              }`}
            >
              {justAddedSet ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>
                {justAddedSet
                  ? lang === 'th'
                    ? `เพิ่มชุดแนะนำ & ลด ฿${plan.discountBaht} แล้ว!`
                    : `Added Set & -฿${plan.discountBaht} Applied!`
                  : lang === 'th'
                  ? `สั่งเซตเข้ากับอากาศ & รับส่วนลด -฿${plan.discountBaht}`
                  : `Order Weather Set (-฿${plan.discountBaht})`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleClaimOnly}
            className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black border transition-all active:scale-95 cursor-pointer whitespace-nowrap tabular-nums ${
              claimed
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-white/90 dark:bg-slate-900/90 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-rose-400'
            }`}
          >
            {claimed
              ? lang === 'th'
                ? `ใช้สิทธิ์ส่วนลด -฿${plan.discountBaht} ในตะกร้าแล้ว`
                : `Promo -฿${plan.discountBaht} Active in Cart`
              : lang === 'th'
              ? plan.promoLabelTh
              : plan.promoLabelEn}
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              void loadWeather(true);
            }}
            disabled={loading}
            title={lang === 'th' ? 'อัปเดตสภาพอากาศล่าสุด' : 'Refresh Live Weather'}
            aria-label={lang === 'th' ? 'อัปเดตสภาพอากาศล่าสุด' : 'Refresh Live Weather'}
            className="min-h-[44px] min-w-[44px] p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-500 transition-colors cursor-pointer flex items-center justify-center"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {canEdit && onOpenWeatherSettings && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onOpenWeatherSettings();
              }}
              title={lang === 'th' ? 'ตั้งค่าโปรสภาพอากาศ' : 'Configure Weather Promo'}
              aria-label={lang === 'th' ? 'ตั้งค่าโปรสภาพอากาศ' : 'Configure Weather Promo'}
              className="min-h-[44px] min-w-[44px] p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-500 transition-colors cursor-pointer flex items-center justify-center"
            >
              <Settings2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Matched Menu Items Strip */}
      {matchedProducts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          {matchedProducts.slice(0, 3).map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-slate-200/70 dark:border-white/10"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={item.image}
                  alt={lang === 'th' ? item.nameTh : item.nameEn}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (!target.dataset.fallbackApplied) {
                      target.dataset.fallbackApplied = '1';
                      target.src = '/images/patongko-soy.png';
                    }
                  }}
                  className="w-10 h-10 rounded-xl object-cover flex-shrink-0 bg-white"
                />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    {lang === 'th' ? item.nameTh : item.nameEn}
                  </p>
                  <p className="text-[11px] font-bold text-rose-500 tabular-nums">
                    ฿{item.price}{' '}
                    <span className="text-slate-400 font-semibold">
                      · {lang === 'th' ? `เหลือ ${item.stock}` : `${item.stock} left`}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleClaimAndAdd([item])}
                className="px-2.5 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 text-[11px] font-black flex items-center gap-1 active:scale-95 transition-all cursor-pointer flex-shrink-0"
              >
                <Plus className="w-3 h-3" />
                <span>{lang === 'th' ? 'เพิ่ม' : 'Add'}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
