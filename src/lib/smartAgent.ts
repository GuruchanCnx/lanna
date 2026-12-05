import { CartItem, Order, Product } from './types';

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
  const hasBag = cart.some((c) => c.product.category === 'bags');

  const candidateIds: string[] = [];
  if (hasDrink && !hasSnack) {
    candidateIds.push('snack-1', 'sauce-2', 'toast-1');
  } else if (hasSnack && !hasDrink) {
    candidateIds.push('soymilk-1', 'soymilk-4', 'ginger-3');
  } else if (!hasBag) {
    candidateIds.push('sauce-2', 'bag-1', 'soymilk-2');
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
    (sum, it) => sum + it.product.price * it.suggestedQty,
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

