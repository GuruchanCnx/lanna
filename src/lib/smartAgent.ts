import { CartItem, Order, Product } from './types';
import { calculateToppingsSurcharge } from './toppings';

export interface AgenticRecommendation {
  badgeTh: string;
  badgeEn: string;
  titleTh: string;
  titleEn: string;
  reasonTh: string;
  reasonEn: string;
  product: Product;
}

export interface AgenticStockInsight {
  product: Product;
  severity: 'critical' | 'low' | 'velocity';
  recentUnitsOrdered: number;
  suggestedRestockTo: number;
  reasonTh: string;
  reasonEn: string;
}

/**
 * Computes a personalized, time-of-day and order-history-aware recommendation
 * for the storefront while strictly respecting live inventory stock.
 */
export function getAgenticRecommendation(
  products: Product[],
  orders: Order[],
  favorites: string[],
  nowDate: Date = new Date()
): AgenticRecommendation | null {
  const available = products.filter((p) => p.stock > 0);
  if (available.length === 0) return null;

  const hour = nowDate.getHours();

  // 1. Frequency map from user's historical orders
  const orderCounts = new Map<string, number>();
  orders.forEach((order) => {
    order.items.forEach((item) => {
      orderCounts.set(
        item.productId,
        (orderCounts.get(item.productId) || 0) + (item.quantity || 1)
      );
    });
  });

  // Top ordered in-stock item
  const topOrdered = available
    .filter((p) => (orderCounts.get(p.id) || 0) > 0)
    .sort((a, b) => (orderCounts.get(b.id) || 0) - (orderCounts.get(a.id) || 0))[0];

  if (topOrdered) {
    const qty = orderCounts.get(topOrdered.id) || 1;
    return {
      badgeTh: 'ผู้ช่วยสั่งซ้ำอัจฉริยะ',
      badgeEn: 'Smart Concierge Pick',
      titleTh: `เมนูประจำของคุณ: ${topOrdered.nameTh}`,
      titleEn: `Your Usual Favorite: ${topOrdered.nameEn}`,
      reasonTh: `คุณสั่งเมนูนี้ไปแล้ว ${qty} ครั้ง (คงเหลือในคลัง ${topOrdered.stock} ชิ้น) — แตะเพื่อสั่งซ้ำได้ทันที`,
      reasonEn: `Ordered ${qty} times in your history (${topOrdered.stock} left in stock) — one-tap quick add.`,
      product: topOrdered,
    };
  }

  // 2. Favorite in-stock fallback
  const favProduct = available.find((p) => favorites.includes(p.id));
  if (favProduct) {
    return {
      badgeTh: 'จากรายการโปรดของคุณ',
      badgeEn: 'From Your Favorites',
      titleTh: favProduct.nameTh,
      titleEn: favProduct.nameEn,
      reasonTh: `เมนูโปรดของคุณพร้อมเสิร์ฟสดใหม่ (เหลือ ${favProduct.stock} ชิ้น)`,
      reasonEn: `Your saved favorite is fresh and in stock (${favProduct.stock} available).`,
      product: favProduct,
    };
  }

  // 3. Time-of-day contextual pairing for Chiang Mai kitchen windows
  const isMorning = hour >= 5 && hour < 12;
  const preferredId = isMorning ? 'snack-1' : 'ginger-3';
  const timePick =
    available.find((p) => p.id === preferredId) ||
    available.find((p) => p.badge === 'trending') ||
    available[0];

  return {
    badgeTh: isMorning ? 'แนะนำมื้อเช้าวัวลาย' : 'แนะนำรอบเย็นอุ่นๆ',
    badgeEn: isMorning ? 'Morning Kitchen Pick' : 'Evening Wellness Pick',
    titleTh: timePick.nameTh,
    titleEn: timePick.nameEn,
    reasonTh: isMorning
      ? 'เช้านี้คู่ปาท่องโก๋สะบัดน้ำมันและน้ำเต้าหู้คั้นสดอุ่นๆ กำลังพอดี'
      : 'ช่วงเย็นแนะนำเมนูอุ่นท้อง สบายตัว ย่อยง่ายจากครัววัวลาย ซอย 2',
    reasonEn: isMorning
      ? 'Fresh off the morning wok — crisp oil-spun Pa Thong Ko & warm soy milk.'
      : 'Soothing evening nourishment simmered fresh at Wua Lai Soi 2.',
    product: timePick,
  };
}

/**
 * Suggests up to 2 complementary in-stock items inside CartDrawer based on cart contents.
 */
export function getSmartCartPairings(
  cart: CartItem[],
  products: Product[]
): Product[] {
  if (cart.length === 0) return [];
  const cartIds = new Set(cart.map((c) => c.product.id));

  const hasDrink = cart.some(
    (c) =>
      c.product.isBeverage ||
      ['soymilk', 'milk', 'drinks', 'ginger', 'beverages'].includes(c.product.category)
  );
  const hasSnack = cart.some((c) =>
    ['snacks', 'toast', 'sauces'].includes(c.product.category)
  );
  const hasFruit = cart.some((c) => c.product.category === 'fruit');

  const candidateIds: string[] = [];
  if (hasDrink && !hasSnack) {
    candidateIds.push('snack-1', 'sauce-2', 'toast-1');
  } else if (hasSnack && !hasDrink) {
    candidateIds.push('soymilk-1', 'soymilk-4', 'ginger-3');
  } else if (!hasFruit) {
    candidateIds.push('fruit-1', 'sauce-2', 'soymilk-2');
  } else {
    candidateIds.push('snack-1', 'soymilk-2');
  }

  return candidateIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p && p.stock > 0 && !cartIds.has(p.id)))
    .slice(0, 2);
}

/**
 * Analyzes store inventory vs order demand to prioritize restocking actions in Admin.
 */
export function getAgenticStockInsights(
  products: Product[],
  orders: Order[],
  lowThreshold = 15
): AgenticStockInsight[] {
  const demandMap = new Map<string, number>();
  orders.forEach((o) => {
    o.items.forEach((item) => {
      demandMap.set(
        item.productId,
        (demandMap.get(item.productId) || 0) + (item.quantity || 1)
      );
    });
  });

  const insights: AgenticStockInsight[] = [];

  products.forEach((product) => {
    const demand = demandMap.get(product.id) || 0;
    if (product.stock <= 0) {
      insights.push({
        product,
        severity: 'critical',
        recentUnitsOrdered: demand,
        suggestedRestockTo: Math.max(100, demand * 2 + 60),
        reasonTh: 'สินค้าหมดคลัง — ลูกค้าไม่สามารถกดสั่งซื้อได้ในขณะนี้',
        reasonEn: 'Out of stock — customers are currently blocked from ordering.',
      });
    } else if (product.stock <= lowThreshold) {
      insights.push({
        product,
        severity: 'low',
        recentUnitsOrdered: demand,
        suggestedRestockTo: Math.max(100, demand * 2 + 50),
        reasonTh: `สต็อกเหลือน้อย (${product.stock} ชิ้น) ควรเติมสต็อกก่อนรอบขายถัดไป`,
        reasonEn: `Low stock (${product.stock} left). Recommended to restock before next rush.`,
      });
    } else if (demand >= 5 && product.stock < 40) {
      insights.push({
        product,
        severity: 'velocity',
        recentUnitsOrdered: demand,
        suggestedRestockTo: 120,
        reasonTh: `เมนูขายดีต่อเนื่อง (สั่งแล้ว ${demand} ชิ้น) สต็อกอาจหมดไว`,
        reasonEn: `High order velocity (${demand} units ordered) with ${product.stock} remaining.`,
      });
    }
  });

  const priorityOrder = { critical: 0, low: 1, velocity: 2 };
  return insights.sort((a, b) => {
    const diff = priorityOrder[a.severity] - priorityOrder[b.severity];
    return diff !== 0 ? diff : a.product.stock - b.product.stock;
  });
}

export interface RecurringFavoriteItem {
  product: Product;
  suggestedQty: number;
  orderCount: number;
  options?: Order['items'][0]['options'];
}

export interface RecurringOrderSuggestion {
  items: RecurringFavoriteItem[];
  totalOrdersAnalyzed: number;
  matchedOrdersCount: number;
  totalPrice: number;
  totalUnits: number;
}

/**
 * Detects a recurring order pattern from the customer's historical orders.
 * Returns a Quick Reorder bundle only when at least one in-stock favorite has been
 * ordered repeatedly (in >= 2 orders) or when the user has >= 2 historical orders
 * with repeat items.
 */
export function getRecurringOrderSuggestion(
  products: Product[],
  orders: Order[]
): RecurringOrderSuggestion | null {
  if (!orders || orders.length < 2 || !products || products.length === 0) {
    return null;
  }

  interface Agg {
    orderIds: Set<string>;
    totalQty: number;
    latestOptions?: Order['items'][0]['options'];
  }

  const byProduct = new Map<string, Agg>();

  orders.forEach((order) => {
    (order.items || []).forEach((item) => {
      const entry = byProduct.get(item.productId) || {
        orderIds: new Set<string>(),
        totalQty: 0,
        latestOptions: item.options,
      };
      entry.orderIds.add(order.id);
      entry.totalQty += Math.max(1, item.quantity || 1);
      if (item.options && !entry.latestOptions) {
        entry.latestOptions = item.options;
      }
      byProduct.set(item.productId, entry);
    });
  });

  const recurringCandidates: RecurringFavoriteItem[] = [];

  byProduct.forEach((agg, productId) => {
    if (agg.orderIds.size < 2) return;
    const product = products.find((p) => p.id === productId);
    if (!product || product.stock <= 0) return;

    const avgQty = Math.max(1, Math.round(agg.totalQty / agg.orderIds.size));
    const suggestedQty = Math.min(product.stock, Math.min(avgQty, 4));

    recurringCandidates.push({
      product,
      suggestedQty,
      orderCount: agg.orderIds.size,
      options: agg.latestOptions,
    });
  });

  if (recurringCandidates.length === 0) return null;

  recurringCandidates.sort((a, b) => {
    if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
    return b.suggestedQty - a.suggestedQty;
  });

  const topItems = recurringCandidates.slice(0, 3);
  const totalPrice = topItems.reduce(
    (sum, it) =>
      sum + (it.product.price + calculateToppingsSurcharge(it.options)) * it.suggestedQty,
    0
  );
  const totalUnits = topItems.reduce((sum, it) => sum + it.suggestedQty, 0);

  return {
    items: topItems,
    totalOrdersAnalyzed: orders.length,
    matchedOrdersCount: topItems[0].orderCount,
    totalPrice,
    totalUnits,
  };
}

export interface SearchIntentResolution {
  intentTagTh: string;
  intentTagEn: string;
  matchedIds: Set<string>;
}

/**
 * Semantic Search & Dietary Intent Finder: resolves Thai/English natural queries
 * (e.g., vegan/"เจ", low sugar/"ไม่หวาน", crispy/"กรอบ", price ceiling/"ต่ำกว่า 20", morning sets).
 */
export function resolveSmartSearchIntent(
  rawQuery: string,
  products: Product[]
): SearchIntentResolution | null {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return null;

  const priceMatch = q.match(/(?:under|below|max|<|<=|ต่ำกว่า|ไม่เกิน)\s*(\d+)/i);
  if (priceMatch) {
    const cap = Number(priceMatch[1]);
    if (!Number.isNaN(cap) && cap > 0) {
      return {
        intentTagTh: `เมนูราคาไม่เกิน ฿${cap}`,
        intentTagEn: `Budget Pick ≤ ฿${cap}`,
        matchedIds: new Set(products.filter((p) => p.price <= cap).map((p) => p.id)),
      };
    }
  }

  if (/(เจ|vegan|plant|มังสวิรัติ|dairy.?free|ไม่ใส่นมวัว)/i.test(q)) {
    return {
      intentTagTh: 'เมนูเจ / แพลนต์เบส 100%',
      intentTagEn: '100% Plant-Based / Vegan Match',
      matchedIds: new Set(
        products
          .filter((p) =>
            ['soymilk', 'ginger', 'snacks', 'toppings', 'fruit'].includes(p.category)
          )
          .map((p) => p.id)
      ),
    };
  }

  if (/(หวานน้อย|ไม่หวาน|sugar.?free|unsweetened|no.?sugar|keto|คีโต|ลดหวาน)/i.test(q)) {
    return {
      intentTagTh: 'ทางเลือกหวานน้อย / ไม่เติมน้ำตาล',
      intentTagEn: 'Low / Unsweetened Intent Match',
      matchedIds: new Set(
        products
          .filter(
            (p) =>
              p.id === 'soymilk-1' ||
              p.id === 'soymilk-4' ||
              p.category === 'ginger' ||
              p.id === 'snack-1'
          )
          .map((p) => p.id)
      ),
    };
  }

  if (/(กรอบ|crispy|crunch|ทอด|cruller|patongko|ปาท่องโก๋|เช้า|breakfast)/i.test(q)) {
    return {
      intentTagTh: 'เมนูกรอบอุ่นยามเช้า',
      intentTagEn: 'Crispy Morning Favorites',
      matchedIds: new Set(
        products
          .filter((p) => ['snacks', 'toast', 'soymilk'].includes(p.category))
          .map((p) => p.id)
      ),
    };
  }

  if (/(อุ่น|ร้อน|ขิง|ginger|soothing|warm|คอ|ย่อย|digest)/i.test(q)) {
    return {
      intentTagTh: 'เมนูอุ่นท้อง & น้ำขิง',
      intentTagEn: 'Warm Ginger & Soothing Bowls',
      matchedIds: new Set(
        products
          .filter((p) => p.category === 'ginger' || p.isBeverage)
          .map((p) => p.id)
      ),
    };
  }

  return null;
}

export interface KitchenWindowStatus {
  isOpenNow: boolean;
  activeQueueCount: number;
  estimatedWaitMinutes: number;
  loadLevel: 'smooth' | 'moderate' | 'busy';
  windowLabelTh: string;
  windowLabelEn: string;
  subLabelTh: string;
  subLabelEn: string;
}

/**
 * Real-Time Kitchen Queue & Shift Predictor for Chiang Mai branch hours:
 * Morning 06:00–11:00, Evening 16:00–22:00.
 */
export function getKitchenWindowStatus(
  orders: Order[],
  basePrepMinutes = 12,
  nowDate: Date = new Date()
): KitchenWindowStatus {
  const activeQueueCount = orders.filter(
    (o) => o.status === 'pending' || o.status === 'preparing'
  ).length;
  const hour = nowDate.getHours();
  const isMorning = hour >= 6 && hour < 11;
  const isEvening = hour >= 16 && hour < 22;
  const isOpenNow = isMorning || isEvening;

  const queueExtra = Math.min(18, activeQueueCount * 3);
  const estimatedWaitMinutes = Math.max(5, basePrepMinutes + queueExtra);
  const loadLevel: KitchenWindowStatus['loadLevel'] =
    activeQueueCount >= 5 ? 'busy' : activeQueueCount >= 2 ? 'moderate' : 'smooth';

  if (isOpenNow) {
    return {
      isOpenNow: true,
      activeQueueCount,
      estimatedWaitMinutes,
      loadLevel,
      windowLabelTh: isMorning ? 'เตารอบเช้าเปิดรับออเดอร์' : 'เตารอบเย็นเปิดรับออเดอร์',
      windowLabelEn: isMorning ? 'Morning Wok Open' : 'Evening Kitchen Open',
      subLabelTh:
        loadLevel === 'busy'
          ? `คิวกำลังแน่น (${activeQueueCount} คิว) · ประมาณ ${estimatedWaitMinutes} นาที`
          : loadLevel === 'moderate'
          ? `คิวกำลังดี (${activeQueueCount} คิว) · ประมาณ ${estimatedWaitMinutes} นาที`
          : `คิวว่าง พร้อมปรุงทันที · ประมาณ ${estimatedWaitMinutes} นาที`,
      subLabelEn:
        loadLevel === 'busy'
          ? `Peak rush (${activeQueueCount} active) · ~${estimatedWaitMinutes} min pickup`
          : loadLevel === 'moderate'
          ? `Steady queue (${activeQueueCount} active) · ~${estimatedWaitMinutes} min pickup`
          : `Fast prep · Ready in ~${estimatedWaitMinutes} min`,
    };
  }

  const nextWindowTh = hour >= 11 && hour < 16 ? 'เปิดรับออเดอร์รอบเย็น 16:00 น.' : 'เปิดรับออเดอร์รอบเช้า 06:00 น.';
  const nextWindowEn = hour >= 11 && hour < 16 ? 'Next firing opens at 16:00' : 'Next morning firing opens at 06:00';

  return {
    isOpenNow: false,
    activeQueueCount,
    estimatedWaitMinutes,
    loadLevel,
    windowLabelTh: 'จองคิวล่วงหน้าสำหรับรอบถัดไป',
    windowLabelEn: 'Pre-Order for Next Kitchen Window',
    subLabelTh: `${nextWindowTh} · ใช้เวลาเตรียม ~${estimatedWaitMinutes} นาที`,
    subLabelEn: `${nextWindowEn} · ~${estimatedWaitMinutes} min prep time`,
  };
}

export interface LoyaltyBasketOpportunity {
  currentPoints: number;
  cartEarnedPoints: number;
  projectedPoints: number;
  nextMilestonePoints: number;
  pointsMissingAfterCart: number;
  nextRewardTh: string;
  nextRewardEn: string;
  suggestedBooster: Product | null;
}

/**
 * Loyalty Milestone Optimizer: computes points earned from the active basket and
 * identifies if a single low-cost item bridges the gap to the next free reward.
 */
export function getLoyaltyBasketOpportunity(
  orders: Order[],
  cartSubtotalAfterDiscount: number,
  products: Product[],
  cartProductIds: Set<string>
): LoyaltyBasketOpportunity {
  const spent = orders.reduce((s, o) => s + (o.total || 0), 0);
  const currentPoints = Math.floor(spent / 10) + 25;
  const cartEarnedPoints = Math.floor(Math.max(0, cartSubtotalAfterDiscount) / 10);
  const projectedPoints = currentPoints + cartEarnedPoints;

  const milestones = [
    {
      pts: 50,
      th: 'ฟรี ปาท่องโก๋ 2 ตัว',
      en: 'Free 2-pc Crispy Patongko',
    },
    {
      pts: 100,
      th: 'ส่วนลดเครื่องดื่ม ฿20',
      en: '฿20 Off Any Soy Milk Drink',
    },
    {
      pts: 150,
      th: 'ระดับ Gold & สิทธิพิเศษ VIP',
      en: 'Gold Member Status Upgrade',
    },
    {
      pts: 200,
      th: 'ชุดอาหารเช้าวันชัย & ผลไม้สดฟรี',
      en: 'Free Wanchai Breakfast & Fresh Fruit Set',
    },
  ];

  const upcoming =
    milestones.find((m) => projectedPoints < m.pts) || milestones[milestones.length - 1];
  const pointsMissingAfterCart = Math.max(0, upcoming.pts - projectedPoints);

  const suggestedBooster =
    pointsMissingAfterCart > 0 && pointsMissingAfterCart <= 4
      ? products
          .filter(
            (p) =>
              p.stock > 0 &&
              !cartProductIds.has(p.id) &&
              p.price >= pointsMissingAfterCart * 10 &&
              p.price <= 50
          )
          .sort((a, b) => a.price - b.price)[0] || null
      : null;

  return {
    currentPoints,
    cartEarnedPoints,
    projectedPoints,
    nextMilestonePoints: upcoming.pts,
    pointsMissingAfterCart,
    nextRewardTh: upcoming.th,
    nextRewardEn: upcoming.en,
    suggestedBooster,
  };
}

export interface MerchantDemandForecast {
  windowNameTh: string;
  windowNameEn: string;
  recommendedPatongkoBatch: number;
  recommendedSoymilkBatch: number;
  topCategoryLabelTh: string;
  topCategoryLabelEn: string;
  avgBasketBaht: number;
}

/**
 * Predictive Merchant Batch-Prep Forecaster for Admin: estimates next-window cooking
 * volume across fried snacks and freshly pressed soy milk from live order trends.
 */
export function getMerchantDemandForecast(
  orders: Order[],
  products: Product[],
  nowDate: Date = new Date()
): MerchantDemandForecast {
  const hour = nowDate.getHours();
  const isMorningPrep = hour < 12 || hour >= 21;

  let snackUnits = 0;
  let drinkUnits = 0;
  let totalRevenue = 0;

  orders.forEach((o) => {
    totalRevenue += o.total || 0;
    (o.items || []).forEach((it) => {
      const prod = products.find((p) => p.id === it.productId);
      const cat = prod?.category || 'snacks';
      if (cat === 'snacks' || cat === 'toast' || cat === 'donuts') {
        snackUnits += it.quantity || 1;
      } else {
        drinkUnits += it.quantity || 1;
      }
    });
  });

  const factor = Math.max(1, orders.length > 0 ? Math.ceil(orders.length / 2) : 1);
  const recommendedPatongkoBatch = Math.max(40, snackUnits * 3 + factor * 15);
  const recommendedSoymilkBatch = Math.max(30, drinkUnits * 3 + factor * 12);
  const avgBasketBaht = orders.length > 0 ? Math.round(totalRevenue / orders.length) : 65;

  const snacksDominant = snackUnits >= drinkUnits;

  return {
    windowNameTh: isMorningPrep ? 'รอบเช้าถัดไป (06:00–11:00)' : 'รอบเย็นถัดไป (16:00–22:00)',
    windowNameEn: isMorningPrep ? 'Next Morning Firing (06:00–11:00)' : 'Next Evening Firing (16:00–22:00)',
    recommendedPatongkoBatch,
    recommendedSoymilkBatch,
    topCategoryLabelTh: snacksDominant ? 'ปาท่องโก๋ & ขนมปังเตาถ่านนำตลาด' : 'น้ำเต้าหู้ & เครื่องดื่มนำตลาด',
    topCategoryLabelEn: snacksDominant ? 'Pa Thong Ko & Toast Leading' : 'Soy Milk & Drinks Leading',
    avgBasketBaht,
  };
}


