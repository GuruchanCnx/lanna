export interface ShopLocationSettings {
  branchNameTh: string;
  branchNameEn: string;
  addressTh: string;
  addressEn: string;
  lat: number;
  lon: number;
  phone: string;
  morningHours: string; // e.g. "06:00 - 11:00"
  eveningHours: string; // e.g. "16:00 - 22:00"
  googleMapsUrl?: string;
}

export interface PromptPaySettings {
  accountNumber: string; // Phone or Tax ID (e.g. "089-123-4567")
  accountName: string;   // e.g. "จิ๊กโก๋ สะบัดน้ำมัน สาขาช้างเผือก"
  bankName: string;      // e.g. "ธนาคารกสิกรไทย (Kasikornbank)"
  qrImageUrl?: string;
  promptPayNote?: string;
}

export interface SocialMediaSettings {
  facebookUrl: string;
  facebookName: string;
  instagramUrl: string;
  instagramHandle: string;
  lineId: string;
  lineUrl: string;
  tiktokUrl: string;
  tiktokHandle: string;
  phoneNumber: string;
}

export interface FulfillmentSettings {
  averageWaitMinutes: number; // Configured average store fulfillment duration (e.g., 15 minutes)
}

export type WeatherPromoCondition = 'auto' | 'cool' | 'sunny' | 'rainy' | 'mild';

export interface WeatherPromoSettings {
  enabled: boolean;
  overrideCondition: WeatherPromoCondition;
  discountBaht: number;
  customNoteTh?: string;
  customNoteEn?: string;
}

export interface ChefSpecialItem {
  id: string;
  badgeTh: string;
  badgeEn: string;
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
  flavorNotesTh: string;
  flavorNotesEn: string;
  price: number;
  tag: 'soymilk' | 'patongko';
  availableUntilTh: string;
  availableUntilEn: string;
  daysOfWeek?: number[]; // 0 = Sun ... 6 = Sat
}

export interface ChefSpecialConfig {
  isVisible: boolean;
  scheduleMode: 'weekly' | 'manual';
  activeIndex: number;
  updatedAt: string;
  items: ChefSpecialItem[];
}

export const WEEKDAYS_META: {
  day: number;
  shortTh: string;
  shortEn: string;
  fullTh: string;
  fullEn: string;
}[] = [
  { day: 1, shortTh: 'จ.', shortEn: 'Mon', fullTh: 'วันจันทร์', fullEn: 'Monday' },
  { day: 2, shortTh: 'อ.', shortEn: 'Tue', fullTh: 'วันอังคาร', fullEn: 'Tuesday' },
  { day: 3, shortTh: 'พ.', shortEn: 'Wed', fullTh: 'วันพุธ', fullEn: 'Wednesday' },
  { day: 4, shortTh: 'พฤ.', shortEn: 'Thu', fullTh: 'วันพฤหัสบดี', fullEn: 'Thursday' },
  { day: 5, shortTh: 'ศ.', shortEn: 'Fri', fullTh: 'วันศุกร์', fullEn: 'Friday' },
  { day: 6, shortTh: 'ส.', shortEn: 'Sat', fullTh: 'วันเสาร์', fullEn: 'Saturday' },
  { day: 0, shortTh: 'อา.', shortEn: 'Sun', fullTh: 'วันอาทิตย์', fullEn: 'Sunday' },
];

export interface StoreSettings {
  location: ShopLocationSettings;
  promptpay: PromptPaySettings;
  social: SocialMediaSettings;
  fulfillment: FulfillmentSettings;
  chefSpecial: ChefSpecialConfig;
  weatherPromo: WeatherPromoSettings;
}

export const DEFAULT_CHEF_SPECIALS: ChefSpecialItem[] = [
  {
    id: 'special-hojicha-sesame',
    badgeTh: 'เมนูพิเศษประจำวัน · Limited Edition',
    badgeEn: "Chef's Daily Special · Limited Edition",
    titleTh: 'น้ำเต้าหู้ชาเขียวคั่วโฮจิฉะ & งาดำบดสด',
    titleEn: 'Roasted Hojicha & Black Sesame Soy Milk',
    descTh: 'น้ำเต้าหู้คั้นสดออร์แกนิก ผสานชาเขียวคั่วโฮจิฉะหอมละมุนและงาดำคั่วบดละเอียด หวานน้อยกลมกล่อม',
    descEn: 'Freshly pressed organic soy milk infused with nutty roasted hojicha tea and stone-ground black sesame.',
    flavorNotesTh: 'คั้นสด 100% · งาดำคั่วใหม่ · หวานน้อย',
    flavorNotesEn: '100% Freshly Pressed · Roasted Sesame · Lightly Sweetened',
    price: 25,
    tag: 'soymilk',
    availableUntilTh: 'จำกัด 30 แก้วต่อรอบ',
    availableUntilEn: 'Limited 30 cups per shift',
    daysOfWeek: [1],
  },
  {
    id: 'special-pandan-coconut-patongko',
    badgeTh: 'เมนูพิเศษตามฤดูกาล · Seasonal Craft',
    badgeEn: "Chef's Daily Special · Seasonal Fillings",
    titleTh: 'ปาท่องโก๋ไส้สังขยาใบเตยมะพร้าวอ่อน',
    titleEn: 'Pandan & Young-Coconut Custard Pa Thong Ko',
    descTh: 'ปาท่องโก๋ทอดกรอบสะบัดน้ำมันไม่อมน้ำมัน สอดไส้สังขยาใบเตยแท้พร้อมเนื้อมะพร้าวอ่อนทำสดทุกเช้า',
    descEn: 'Oil-spun crisp golden cruller generously filled with fragrant pandan custard and tender young coconut strips.',
    flavorNotesTh: 'ทอดใหม่กรอบนอกนุ่มใน · ไส้มะพร้าวอ่อนแท้',
    flavorNotesEn: 'Oil-Spun Crisp · Homemade Pandan Coconut Filling',
    price: 35,
    tag: 'patongko',
    availableUntilTh: 'เสิร์ฟร้อนเฉพาะวันอังคาร',
    availableUntilEn: 'Served hot every Tuesday',
    daysOfWeek: [2],
  },
  {
    id: 'special-butterfly-ginger',
    badgeTh: 'เมนูพิเศษกลางสัปดาห์ · Midweek Brew',
    badgeEn: "Chef's Daily Special · Midweek Brew",
    titleTh: 'น้ำเต้าหู้ดอกอัญชัน & น้ำผึ้งขิงอ่อน',
    titleEn: 'Butterfly Pea & Wild Honey Ginger Soy Milk',
    descTh: 'น้ำเต้าหู้สีฟ้าอัญชันจากสวนเชียงใหม่ เติมความหอมหวานจากน้ำผึ้งป่าและน้ำขิงอ่อนอุ่นสบายท้อง',
    descEn: 'Chiang Mai butterfly pea blossom pressed into warm soy milk with wildflower honey and mild young ginger.',
    flavorNotesTh: 'สีอัญชันธรรมชาติ · น้ำผึ้งป่าแท้',
    flavorNotesEn: 'Natural Butterfly Pea · Wildflower Honey',
    price: 25,
    tag: 'soymilk',
    availableUntilTh: 'จำกัด 30 แก้วเฉพาะวันพุธ',
    availableUntilEn: 'Limited 30 cups every Wednesday',
    daysOfWeek: [3],
  },
  {
    id: 'special-purple-yam',
    badgeTh: 'เมนูพิเศษวันพฤหัส · Creamy Harvest',
    badgeEn: "Chef's Daily Special · Creamy Harvest",
    titleTh: 'น้ำเต้าหู้มันม่วงญี่ปุ่นคั้นสด & ไข่มุก',
    titleEn: 'Japanese Purple Sweet Potato Soy Milk',
    descTh: 'มันม่วงเนื้อนุ่มปั่นเข้ากับน้ำเต้าหู้ร้อนคั้นสด รสละมุนธรรมชาติ อิ่มท้องแบบคลีนๆ',
    descEn: 'Velvety roasted Japanese purple sweet potato folded into freshly simmered warm soy milk.',
    flavorNotesTh: 'เนื้อมันม่วงแท้ · ใยอาหารสูง',
    flavorNotesEn: 'Real Purple Yam · High Fiber & Creamy',
    price: 25,
    tag: 'soymilk',
    availableUntilTh: 'เฉพาะวันพฤหัสบดี',
    availableUntilEn: 'Available every Thursday',
    daysOfWeek: [4],
  },
  {
    id: 'special-uji-matcha',
    badgeTh: 'เมนูพิเศษวันศุกร์ · Matcha Craft',
    badgeEn: "Chef's Daily Special · Matcha Craft",
    titleTh: 'น้ำเต้าหู้อุจิมัทฉะ & ถั่วแดงอะซึกิ',
    titleEn: 'Uji Matcha & Sweet Azuki Bean Soy Milk',
    descTh: 'มัทฉะแท้เข้มข้นตีสดผสมกับน้ำเต้าหู้รสดั้งเดิม ท็อปด้วยถั่วแดงต้มนุ่มหวานพอดี',
    descEn: 'Ceremonial Uji matcha whisked into silky house soy milk with simmered tender azuki red beans.',
    flavorNotesTh: 'มัทฉะอุจิแท้ · ถั่วแดงต้มเอง',
    flavorNotesEn: 'Uji Ceremonial Matcha · House-Simmered Azuki',
    price: 30,
    tag: 'soymilk',
    availableUntilTh: 'จำกัด 25 แก้ววันศุกร์',
    availableUntilEn: 'Limited 25 cups every Friday',
    daysOfWeek: [5],
  },
  {
    id: 'special-thai-tea-grassjelly',
    badgeTh: 'เมนูพิเศษสุดสัปดาห์ · Weekend Favorite',
    badgeEn: "Chef's Daily Special · Weekend Favorite",
    titleTh: 'น้ำเต้าหู้ชาไทยโบราณ & เฉาก๊วยหนึบ',
    titleEn: 'Chiang Mai Thai Tea Soy Milk & Grass Jelly',
    descTh: 'ชาไทยชงสดหอมเข้มข้นจับคู่กับน้ำเต้าหู้คั้นสดและเฉาก๊วยเนื้อหนึบ เหมาะกับวันเดินตลาดวัวลาย',
    descEn: 'Fragrant Northern Thai brewed tea layered with fresh soy milk and chewy house grass jelly.',
    flavorNotesTh: 'ชาไทยชงสด · เฉาก๊วยเนื้อหนึบ',
    flavorNotesEn: 'Freshly Brewed Thai Tea · Chewy Grass Jelly',
    price: 25,
    tag: 'soymilk',
    availableUntilTh: 'เสิร์ฟตลอดวันเสาร์',
    availableUntilEn: 'All Saturday Wua Lai Market Day',
    daysOfWeek: [6],
  },
  {
    id: 'special-sunday-7grain',
    badgeTh: 'เมนูพิเศษวันอาทิตย์ · Sunday Signature',
    badgeEn: "Chef's Daily Special · Sunday Signature",
    titleTh: 'น้ำเต้าหู้ธัญพืช 7 ชนิด & แปะก๊วยงาดำ',
    titleEn: 'Imperial 7-Grain Black Sesame & Ginkgo Soy Milk',
    descTh: 'รวมธัญพืชเพื่อสุขภาพ 7 ชนิด ลูกเดือย เม็ดบัว ถั่วแดง แปะก๊วย งาดำ ในน้ำเต้าหู้คั้นสดหม้อแรก',
    descEn: 'Morning tonic packed with 7 heirloom grains, lotus seeds, ginkgo nuts, and roasted black sesame.',
    flavorNotesTh: 'ธัญพืช 7 ชนิด · บำรุงสุขภาพวันอาทิตย์',
    flavorNotesEn: '7 Heirloom Grains · Sunday Morning Wellness',
    price: 30,
    tag: 'soymilk',
    availableUntilTh: 'เฉพาะเช้า-เย็นวันอาทิตย์',
    availableUntilEn: 'Sunday Morning & Evening Batch',
    daysOfWeek: [0],
  },
];

export function getTodaysScheduledSpecialIndex(
  config: ChefSpecialConfig,
  now: Date = new Date()
): number {
  const items = config.items && config.items.length > 0 ? config.items : DEFAULT_CHEF_SPECIALS;
  if (config.scheduleMode === 'manual') {
    return Math.max(0, Math.min(items.length - 1, config.activeIndex || 0));
  }
  const today = now.getDay();
  const scheduledIdx = items.findIndex(
    (item) => Array.isArray(item.daysOfWeek) && item.daysOfWeek.includes(today)
  );
  if (scheduledIdx !== -1) return scheduledIdx;
  return Math.max(0, Math.min(items.length - 1, config.activeIndex || 0));
}

export function formatDaysOfWeekLabel(
  days: number[] | undefined,
  lang: 'th' | 'en'
): string {
  if (!days || days.length === 0) {
    return lang === 'th' ? 'ยังไม่กำหนดวัน' : 'Unscheduled';
  }
  if (days.length === 7) {
    return lang === 'th' ? 'ทุกวัน (จ.-อา.)' : 'Every Day';
  }
  const ordered = WEEKDAYS_META.filter((d) => days.includes(d.day));
  return ordered.map((d) => (lang === 'th' ? d.shortTh : d.shortEn)).join(' · ');
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  location: {
    branchNameTh: "สาขาถนนวัวลาย ซอย 2 (เชียงใหม่)",
    branchNameEn: "Wua Lai Road Soi 2 Branch (Chiang Mai)",
    addressTh: "15/4 ถนนวัวลาย ซอย 2 ตำบลหายยา อำเภอเมืองเชียงใหม่ จังหวัดเชียงใหม่ 50100",
    addressEn: "15/4 Wua Lai Road Soi 2, Tambon Hai Ya, Amphoe Mueang, Chiang Mai 50100",
    lat: 18.779833,
    lon: 98.984472,
    phone: "089-556-7890",
    morningHours: "06:00 - 11:00",
    eveningHours: "16:00 - 22:00",
    googleMapsUrl: "https://www.google.com/maps/search/?api=1&query=18.779833,98.984472"
  },
  promptpay: {
    accountNumber: "089-556-7890",
    accountName: "น้ำเต้าหู้วันชัย วัวลาย ซอย 2 (Wanchai Soy Milk)",
    bankName: "ธนาคารกสิกรไทย (Kasikornbank)",
    promptPayNote: "สแกน QR Code แล้วระบบจะตรวจสอบและส่งเข้าครัวปรุงสดทันที"
  },
  social: {
    facebookUrl: "https://facebook.com/wanchaisoymilk",
    facebookName: "น้ำเต้าหู้วันชัย วัวลาย ซอย 2 เชียงใหม่",
    instagramUrl: "https://instagram.com/wanchaisoymilk",
    instagramHandle: "@wanchaisoymilk",
    lineId: "@wanchaisoymilk",
    lineUrl: "https://line.me/ti/p/@wanchaisoymilk",
    tiktokUrl: "https://tiktok.com/@wanchaisoymilk",
    tiktokHandle: "@wanchaisoymilk",
    phoneNumber: "089-556-7890"
  },
  fulfillment: {
    averageWaitMinutes: 15
  },
  chefSpecial: {
    isVisible: true,
    scheduleMode: 'weekly',
    activeIndex: 0,
    updatedAt: new Date().toISOString(),
    items: DEFAULT_CHEF_SPECIALS,
  },
  weatherPromo: {
    enabled: true,
    overrideCondition: 'auto',
    discountBaht: 5,
    customNoteTh: '',
    customNoteEn: '',
  },
};

export const LOCATION_PRESETS: { labelTh: string; labelEn: string; data: Partial<ShopLocationSettings> }[] = [
  {
    labelTh: "สาขาถนนวัวลาย ซอย 2 (จุดรับสินค้าหลัก)",
    labelEn: "Wua Lai Road Soi 2 (Main Pickup Location)",
    data: {
      branchNameTh: "น้ำเต้าหู้วันชัย วัวลาย ซอย 2 (เชียงใหม่)",
      branchNameEn: "Wanchai Soy Milk Shop (Wua Lai Soi 2, Chiang Mai)",
      addressTh: "15/4 ถนนวัวลาย ซอย 2 ตำบลหายยา อำเภอเมืองเชียงใหม่ จังหวัดเชียงใหม่ 50100",
      addressEn: "15/4 Wua Lai Road Soi 2, Tambon Hai Ya, Amphoe Mueang, Chiang Mai 50100",
      lat: 18.779833,
      lon: 98.984472,
    }
  }
];

const STORAGE_KEY = 'fs_store_settings';

export function getStoreSettings(): StoreSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STORE_SETTINGS;
    const parsed = JSON.parse(raw);
    const hasExplicitSchedule = parsed?.chefSpecial?.scheduleMode !== undefined;
    let parsedSpecialItems: ChefSpecialItem[] =
      Array.isArray(parsed?.chefSpecial?.items) && parsed.chefSpecial.items.length > 0
        ? parsed.chefSpecial.items.map((item: ChefSpecialItem, i: number) => ({
            ...item,
            daysOfWeek: Array.isArray(item.daysOfWeek)
              ? item.daysOfWeek
              : DEFAULT_CHEF_SPECIALS[i]?.daysOfWeek || [(i + 1) % 7],
          }))
        : DEFAULT_CHEF_SPECIALS;

    // Upgrade older 2-slot caches to full 7-day weekly rotation while keeping any custom edits
    if (!hasExplicitSchedule && parsedSpecialItems.length <= 2) {
      const existingIds = new Set(parsedSpecialItems.map((it) => it.id));
      const extras = DEFAULT_CHEF_SPECIALS.filter((d) => !existingIds.has(d.id));
      parsedSpecialItems = [...parsedSpecialItems, ...extras];
    }

    const rawIndex = Number(parsed?.chefSpecial?.activeIndex ?? 0);
    const safeIndex = Number.isFinite(rawIndex)
      ? Math.max(0, Math.min(parsedSpecialItems.length - 1, rawIndex))
      : 0;
    const scheduleMode: 'weekly' | 'manual' =
      parsed?.chefSpecial?.scheduleMode === 'manual' ? 'manual' : 'weekly';
    return {
      location: { ...DEFAULT_STORE_SETTINGS.location, ...(parsed.location || {}) },
      promptpay: { ...DEFAULT_STORE_SETTINGS.promptpay, ...(parsed.promptpay || {}) },
      social: { ...DEFAULT_STORE_SETTINGS.social, ...(parsed.social || {}) },
      fulfillment: {
        averageWaitMinutes: Math.max(
          1,
          Number(parsed?.fulfillment?.averageWaitMinutes ?? DEFAULT_STORE_SETTINGS.fulfillment.averageWaitMinutes)
        )
      },
      chefSpecial: {
        isVisible: parsed?.chefSpecial?.isVisible !== false,
        scheduleMode,
        activeIndex: safeIndex,
        updatedAt: parsed?.chefSpecial?.updatedAt || DEFAULT_STORE_SETTINGS.chefSpecial.updatedAt,
        items: parsedSpecialItems,
      },
      weatherPromo: {
        ...DEFAULT_STORE_SETTINGS.weatherPromo,
        ...(parsed?.weatherPromo || {}),
        enabled: parsed?.weatherPromo?.enabled !== false,
        discountBaht: Math.max(0, Math.min(50, Number(parsed?.weatherPromo?.discountBaht ?? DEFAULT_STORE_SETTINGS.weatherPromo.discountBaht))),
      },
    };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export function saveStoreSettings(settings: StoreSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    // Trigger custom event so any active component can re-sync without full reload
    window.dispatchEvent(new Event('store-settings-updated'));
  } catch (err) {
    console.warn('Failed to save store settings to localStorage', err);
  }
}

export function resetStoreSettings(): StoreSettings {
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event('store-settings-updated'));
  } catch {
    // ignore
  }
  return DEFAULT_STORE_SETTINGS;
}

/**
 * Checks if the store is currently open based on current local time
 * Operating sessions:
 * Morning: 06:00 - 11:00
 * Evening: 16:00 - 22:00
 */
export function checkStoreStatus(): {
  isOpen: boolean;
  session: 'morning' | 'evening' | 'closed';
  messageTh: string;
  messageEn: string;
  nextOpenTh: string;
  nextOpenEn: string;
} {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const morningStart = 6 * 60;   // 06:00 = 360 min
  const morningEnd = 11 * 60;    // 11:00 = 660 min
  const eveningStart = 16 * 60;  // 16:00 = 960 min
  const eveningEnd = 22 * 60;    // 22:00 = 1320 min

  if (currentMinutes >= morningStart && currentMinutes < morningEnd) {
    return {
      isOpen: true,
      session: 'morning',
      messageTh: 'ร้านเปิดบริการรอบเช้า (06:00 - 11:00 น.)',
      messageEn: 'Open Now: Morning Session (06:00 - 11:00)',
      nextOpenTh: 'ปิดรอบเช้า 11:00 น. และเปิดอีกครั้ง 16:00 น.',
      nextOpenEn: 'Morning session closes at 11:00, reopens at 16:00'
    };
  }

  if (currentMinutes >= eveningStart && currentMinutes < eveningEnd) {
    return {
      isOpen: true,
      session: 'evening',
      messageTh: 'ร้านเปิดบริการรอบเย็น (16:00 - 22:00 น.)',
      messageEn: 'Open Now: Evening Session (16:00 - 22:00)',
      nextOpenTh: 'เปิดบริการถึง 22:00 น.',
      nextOpenEn: 'Open until 22:00 tonight'
    };
  }

  // If before morning session
  if (currentMinutes < morningStart) {
    return {
      isOpen: false,
      session: 'closed',
      messageTh: 'ขณะนี้นอกเวลาทำการ (เปิดบริการรอบเช้า 06:00 น.)',
      messageEn: 'Currently closed (Opens at 06:00 AM)',
      nextOpenTh: 'เปิดรอบเช้า 06:00 - 11:00 น.',
      nextOpenEn: 'Opens today at 06:00 AM'
    };
  }

  // Between morning and evening (11:00 - 16:00)
  if (currentMinutes >= morningEnd && currentMinutes < eveningStart) {
    return {
      isOpen: false,
      session: 'closed',
      messageTh: 'พักเบรคระหว่างรอบ (เปิดบริการรอบเย็น 16:00 น.)',
      messageEn: 'Between Sessions (Reopens at 16:00 PM)',
      nextOpenTh: 'เปิดรอบเย็น 16:00 - 22:00 น.',
      nextOpenEn: 'Reopens today at 16:00 PM'
    };
  }

  // After evening (22:00+)
  return {
    isOpen: false,
    session: 'closed',
    messageTh: 'ร้านปิดบริการแล้ว (พบกันใหม่พรุ่งนี้ 06:00 น.)',
    messageEn: 'Closed for the night (Opens tomorrow at 06:00 AM)',
    nextOpenTh: 'เปิดพรุ่งนี้เช้า 06:00 น.',
    nextOpenEn: 'Reopens tomorrow at 06:00 AM'
  };
}
