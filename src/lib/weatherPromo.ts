import { Category, Product } from './types';
import { getStoreSettings, WeatherPromoCondition } from './storeSettings';
import { Language } from './translations';

export type ResolvedWeatherBucket = Exclude<WeatherPromoCondition, 'auto'>;

export interface LiveWeatherReading {
  tempC: number;
  humidityPct: number;
  weatherCode: number;
  condition: ResolvedWeatherBucket;
  isLiveApi: boolean;
  fetchedAt: string;
}

export interface WeatherPromoPlan {
  reading: LiveWeatherReading;
  effectiveCondition: ResolvedWeatherBucket;
  isOverridden: boolean;
  discountBaht: number;
  badgeTh: string;
  badgeEn: string;
  headlineTh: string;
  headlineEn: string;
  subtextTh: string;
  subtextEn: string;
  promoLabelTh: string;
  promoLabelEn: string;
  recommendedCategory: Category;
  recommendedProductIds: string[];
  preferredTemp: 'hot' | 'cold';
}

const WEATHER_CACHE_KEY = 'fs_chiangmai_weather_cache_v1';
const WEATHER_PROMO_CLAIMED_KEY = 'fs_weather_promo_claimed';
const CACHE_TTL_MS = 10 * 60 * 1000;

export function classifyWmoWeather(
  weatherCode: number,
  tempC: number
): ResolvedWeatherBucket {
  // WMO rain / drizzle / showers / thunderstorm codes
  const rainyCodes = new Set([
    51, 53, 55, 56, 57,
    61, 63, 65, 66, 67,
    80, 81, 82,
    95, 96, 99,
  ]);
  if (rainyCodes.has(weatherCode)) {
    return 'rainy';
  }
  if (tempC < 23) {
    return 'cool';
  }
  if (tempC >= 29) {
    return 'sunny';
  }
  return 'mild';
}

function getFallbackReading(now: Date = new Date()): LiveWeatherReading {
  const hour = now.getHours();
  const tempC = hour >= 11 && hour <= 16 ? 31 : hour < 9 || hour >= 20 ? 21 : 26;
  const condition = classifyWmoWeather(1, tempC);
  return {
    tempC,
    humidityPct: hour < 9 ? 76 : 62,
    weatherCode: hour >= 11 && hour <= 16 ? 0 : 2,
    condition,
    isLiveApi: false,
    fetchedAt: now.toISOString(),
  };
}

export async function fetchChiangMaiWeather(
  forceRefresh = false
): Promise<LiveWeatherReading> {
  const settings = getStoreSettings();
  const lat = settings.location.lat || 18.779833;
  const lon = settings.location.lon || 98.984472;

  if (!forceRefresh) {
    try {
      const cachedRaw = sessionStorage.getItem(WEATHER_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as LiveWeatherReading & {
          lat?: number;
          lon?: number;
        };
        const ageMs = Date.now() - new Date(cached.fetchedAt).getTime();
        if (
          Number.isFinite(ageMs) &&
          ageMs >= 0 &&
          ageMs < CACHE_TTL_MS &&
          Math.abs((cached.lat ?? lat) - lat) < 0.05 &&
          Math.abs((cached.lon ?? lon) - lon) < 0.05
        ) {
          return cached;
        }
      }
    } catch {
      // ignore cache errors
    }
  }

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      lat
    )}&longitude=${encodeURIComponent(
      lon
    )}&current=temperature_2m,relative_humidity_2m,weather_code&timezone=auto`;

    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timeoutId);
    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
      };
    };

    const tempC = Math.round(Number(json?.current?.temperature_2m ?? 26));
    const humidityPct = Math.round(Number(json?.current?.relative_humidity_2m ?? 68));
    const weatherCode = Number(json?.current?.weather_code ?? 1);
    const reading: LiveWeatherReading = {
      tempC,
      humidityPct,
      weatherCode,
      condition: classifyWmoWeather(weatherCode, tempC),
      isLiveApi: true,
      fetchedAt: new Date().toISOString(),
    };

    try {
      sessionStorage.setItem(
        WEATHER_CACHE_KEY,
        JSON.stringify({ ...reading, lat, lon })
      );
    } catch {
      // ignore storage quota errors
    }

    return reading;
  } catch {
    return getFallbackReading();
  }
}

export function buildWeatherPromoPlan(
  reading: LiveWeatherReading
): WeatherPromoPlan {
  const settings = getStoreSettings();
  const promoCfg = settings.weatherPromo;
  const override = promoCfg.overrideCondition;
  const isOverridden = Boolean(override && override !== 'auto');
  const effectiveCondition: ResolvedWeatherBucket = isOverridden
    ? (override as ResolvedWeatherBucket)
    : reading.condition;

  const discountBaht = Math.max(0, Number(promoCfg.discountBaht ?? 5));

  const customTh = promoCfg.customNoteTh?.trim();
  const customEn = promoCfg.customNoteEn?.trim();

  if (effectiveCondition === 'cool') {
    return {
      reading,
      effectiveCondition,
      isOverridden,
      discountBaht,
      badgeTh: 'โปรอากาศเย็นเชียงใหม่ · Warm Brew Match',
      badgeEn: 'Cool Chiang Mai Weather · Warm Match',
      headlineTh: `ลมเย็น ${reading.tempC}°C ที่วัวลาย — จิบน้ำเต้าหู้งาดำร้อน & เต้าฮวยน้ำขิง`,
      headlineEn: `Crisp ${reading.tempC}°C in Wua Lai — Warm Black Sesame Soy & Ginger Tofu`,
      subtextTh:
        customTh ||
        'อุ่นท้องยามเช้าด้วยน้ำเต้าหู้คั้นสดหม้อทองเหลืองและปาท่องโก๋ทอดกรอบใหม่',
      subtextEn:
        customEn ||
        'Cozy brass-pot soy milk & spicy ginger syrup paired with crisp golden pa thong ko.',
      promoLabelTh: discountBaht > 0 ? `รับส่วนลดอากาศดี -฿${discountBaht}` : 'แนะนำสำหรับอากาศเย็น',
      promoLabelEn: discountBaht > 0 ? `Weather Perk -฿${discountBaht}` : 'Cool Weather Pick',
      recommendedCategory: 'soymilk',
      recommendedProductIds: ['soymilk-4', 'ginger-3', 'snack-1'],
      preferredTemp: 'hot',
    };
  }

  if (effectiveCondition === 'sunny') {
    return {
      reading,
      effectiveCondition,
      isOverridden,
      discountBaht,
      badgeTh: 'โปรแดดจ้าเชียงใหม่ · Iced Chill Deal',
      badgeEn: 'Sunny Heatwave Deal · Iced Chill',
      headlineTh: `แดดร้อน ${reading.tempC}°C — คลายร้อนด้วยนมสดชาเย็น & เฉาก๊วยหนึบ`,
      headlineEn: `Sunny ${reading.tempC}°C — Cool Down with Iced Thai Tea Milk & Herb Jelly`,
      subtextTh:
        customTh ||
        'เติมความสดชื่นด้วยเครื่องดื่มเย็นเจี๊ยบและมะละกอสุกแช่เย็นหวานฉ่ำ',
      subtextEn:
        customEn ||
        'Beat the afternoon heat with chilled Thai tea fresh milk, herb jelly, and crisp papaya.',
      promoLabelTh: discountBaht > 0 ? `โปรดับร้อนลดทันที -฿${discountBaht}` : 'เซตคลายร้อน',
      promoLabelEn: discountBaht > 0 ? `Heatwave Perk -฿${discountBaht}` : 'Cooling Pairing',
      recommendedCategory: 'milk',
      recommendedProductIds: ['milk-8', 'milk-13', 'fruit-2'],
      preferredTemp: 'cold',
    };
  }

  if (effectiveCondition === 'rainy') {
    return {
      reading,
      effectiveCondition,
      isOverridden,
      discountBaht,
      badgeTh: 'โปรวันฝนพรำ · Rainy Day Comfort',
      badgeEn: 'Rainy Chiang Mai Comfort Deal',
      headlineTh: `ฝนตกชุ่มฉ่ำ ${reading.tempC}°C — บัวลอยน้ำขิงร้อน & ขนมปังสังขยา`,
      headlineEn: `Rainy ${reading.tempC}°C — Steaming Ginger Taro Balls & Pandan Custard`,
      subtextTh:
        customTh ||
        'ซดน้ำขิงแก่เผ็ดร้อนให้คล่องคอ พร้อมขนมปังนึ่งสังขยาใบเตยหอมกรุ่น',
      subtextEn:
        customEn ||
        'Comforting aged-ginger syrup with chewy taro balls and warm steamed pandan bread.',
      promoLabelTh: discountBaht > 0 ? `โปรวันฝนตกลด -฿${discountBaht}` : 'โปรอบอุ่นวันฝนพรำ',
      promoLabelEn: discountBaht > 0 ? `Rainy Day Perk -฿${discountBaht}` : 'Rainy Day Comfort',
      recommendedCategory: 'ginger',
      recommendedProductIds: ['ginger-5', 'soymilk-12', 'snack-2'],
      preferredTemp: 'hot',
    };
  }

  return {
    reading,
    effectiveCondition,
    isOverridden,
    discountBaht,
    badgeTh: 'โปรอากาศสบายเชียงใหม่ · Daily Harmony',
    badgeEn: 'Pleasant Chiang Mai Breeze · Daily Match',
    headlineTh: `อากาศสบาย ${reading.tempC}°C — เต้าหู้ทรงเครื่อง & ปาท่องโก๋สะบัดน้ำมัน`,
    headlineEn: `Breezy ${reading.tempC}°C — Grains Soymilk & Zero-Grease Pa Thong Ko`,
    subtextTh:
      customTh ||
      'จับคู่เมนูคลาสสิกประจำร้าน พร้อมกล้วยหอมทองเพิ่มพลังตลอดวัน',
    subtextEn:
      customEn ||
      'Our classic Chiang Mai morning combo with hearty grains soymilk and crisp pa thong ko.',
    promoLabelTh: discountBaht > 0 ? `ใช้สิทธิ์โปรอากาศดี -฿${discountBaht}` : 'ชุดแนะนำวันนี้',
    promoLabelEn: discountBaht > 0 ? `Weather Promo -฿${discountBaht}` : 'Today Weather Match',
    recommendedCategory: 'soymilk',
    recommendedProductIds: ['soymilk-2', 'snack-1', 'fruit-1'],
    preferredTemp: 'hot',
  };
}

export function isWeatherPromoClaimed(): boolean {
  try {
    return localStorage.getItem(WEATHER_PROMO_CLAIMED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setWeatherPromoClaimed(claimed: boolean): void {
  try {
    if (claimed) {
      localStorage.setItem(WEATHER_PROMO_CLAIMED_KEY, 'true');
    } else {
      localStorage.removeItem(WEATHER_PROMO_CLAIMED_KEY);
    }
    window.dispatchEvent(new Event('weather-promo-updated'));
  } catch {
    // ignore storage errors
  }
}

export function getWeatherConditionLabel(
  condition: ResolvedWeatherBucket,
  lang: Language
): string {
  switch (condition) {
    case 'cool':
      return lang === 'th' ? 'อากาศเย็นสบาย' : 'Cool Breeze';
    case 'sunny':
      return lang === 'th' ? 'แดดจ้าอบอุ่น' : 'Bright & Sunny';
    case 'rainy':
      return lang === 'th' ? 'มีฝนปรอย' : 'Rainy Showers';
    default:
      return lang === 'th' ? 'อากาศปลอดโปร่ง' : 'Mild & Clear';
  }
}

export function resolveRecommendedWeatherProducts(
  plan: WeatherPromoPlan,
  products: Product[]
): Product[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const matched = plan.recommendedProductIds
    .map((id) => byId.get(id))
    .filter((p): p is Product => Boolean(p && p.stock > 0));
  if (matched.length > 0) return matched;
  return products.filter((p) => p.stock > 0).slice(0, 2);
}
