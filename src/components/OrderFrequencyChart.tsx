import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import {
  Activity,
  CalendarRange,
  Flame,
  Sparkles,
  TrendingUp,
  ShoppingBag,
  RotateCcw,
} from 'lucide-react';
import { Order, Product } from '../lib/types';
import { Language } from '../lib/translations';
import { triggerHaptic } from '../lib/haptics';

interface OrderFrequencyChartProps {
  orders: Order[];
  products: Product[];
  lang: Language;
  onQuickReorder?: (product: Product) => void;
}

interface MonthlyPoint {
  monthKey: string;
  label: string;
  fullLabel: string;
  orderCount: number;
  itemCount: number;
  totalSpent: number;
}

export const OrderFrequencyChart: React.FC<OrderFrequencyChartProps> = ({
  orders,
  products,
  lang,
  onQuickReorder,
}) => {
  const [metric, setMetric] = useState<'orders' | 'items'>('orders');

  const {
    monthlyData,
    totalOrders6M,
    avgMonthlyOrders,
    peakMonth,
    trendDeltaPercent,
    topFavoriteProduct,
    topFavoriteCount,
  } = useMemo(() => {
    const now = new Date();
    const buckets: MonthlyPoint[] = [];
    const bucketMap = new Map<string, MonthlyPoint>();

    // Build exact 6-month chronological window ending at current month
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const locale = lang === 'th' ? 'th-TH' : 'en-US';
      const label = d.toLocaleDateString(locale, { month: 'short' });
      const fullLabel = d.toLocaleDateString(locale, {
        month: 'long',
        year: 'numeric',
      });

      const point: MonthlyPoint = {
        monthKey,
        label,
        fullLabel,
        orderCount: 0,
        itemCount: 0,
        totalSpent: 0,
      };
      buckets.push(point);
      bucketMap.set(monthKey, point);
    }

    const productFreq = new Map<string, number>();

    orders.forEach((order) => {
      const d = new Date(order.createdAt);
      if (isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = bucketMap.get(key);
      if (!bucket) return;

      bucket.orderCount += 1;
      bucket.totalSpent += order.total || 0;
      const qtySum = (order.items || []).reduce((s, it) => s + (it.quantity || 1), 0);
      bucket.itemCount += qtySum;

      (order.items || []).forEach((it) => {
        productFreq.set(
          it.productId,
          (productFreq.get(it.productId) || 0) + (it.quantity || 1)
        );
      });
    });

    const totalOrders = buckets.reduce((sum, b) => sum + b.orderCount, 0);
    const avgOrders = Number((totalOrders / 6).toFixed(1));
    const peak = buckets.reduce(
      (best, cur) => (cur.orderCount >= best.orderCount ? cur : best),
      buckets[0]
    );

    // Compare recent 3 months vs previous 3 months
    const firstHalf = buckets.slice(0, 3).reduce((s, b) => s + b.orderCount, 0);
    const secondHalf = buckets.slice(3, 6).reduce((s, b) => s + b.orderCount, 0);
    let deltaPct = 0;
    if (firstHalf === 0 && secondHalf > 0) {
      deltaPct = 100;
    } else if (firstHalf > 0) {
      deltaPct = Math.round(((secondHalf - firstHalf) / firstHalf) * 100);
    }

    // Most frequently ordered item
    let topId = '';
    let topQty = 0;
    productFreq.forEach((count, pid) => {
      if (count > topQty) {
        topQty = count;
        topId = pid;
      }
    });
    const matchedProduct = products.find((p) => p.id === topId) || null;

    return {
      monthlyData: buckets,
      totalOrders6M: totalOrders,
      avgMonthlyOrders: avgOrders,
      peakMonth: peak,
      trendDeltaPercent: deltaPct,
      topFavoriteProduct: matchedProduct,
      topFavoriteCount: topQty,
    };
  }, [orders, products, lang]);

  const activeDataKey = metric === 'orders' ? 'orderCount' : 'itemCount';
  const avgReference =
    metric === 'orders'
      ? avgMonthlyOrders
      : Number(
          (
            monthlyData.reduce((s, b) => s + b.itemCount, 0) / 6
          ).toFixed(1)
        );

  return (
    <div className="liquid-glass-card rounded-3xl p-5 sm:p-6 space-y-5 transition-all">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-rose-500/12 text-rose-500 rounded-2xl border border-rose-500/20">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-black text-sm sm:text-base text-slate-900 dark:text-white tracking-tight">
              {lang === 'th'
                ? 'แนวโน้มความถี่การสั่งซื้อ (6 เดือนล่าสุด)'
                : '6-Month Order Frequency Trend'}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {lang === 'th'
                ? 'วิเคราะห์พฤติกรรมและความสม่ำเสมอในการสั่งซื้อย้อนหลัง 6 เดือน'
                : 'Engagement pattern across the past 6 calendar months'}
            </p>
          </div>
        </div>

        {/* Metric Switcher */}
        <div className="inline-flex bg-slate-100/80 dark:bg-slate-900/80 p-1 rounded-xl border border-slate-200/70 dark:border-white/10 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setMetric('orders');
            }}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
              metric === 'orders'
                ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            {lang === 'th' ? 'จำนวนออเดอร์' : 'Orders'}
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setMetric('items');
            }}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
              metric === 'items'
                ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            {lang === 'th' ? 'จำนวนรายการ' : 'Items'}
          </button>
        </div>
      </div>

      {/* 4 Compact Engagement KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 bg-slate-50/80 dark:bg-slate-950/60 rounded-2xl border border-slate-200/60 dark:border-white/10">
          <div className="flex items-center gap-1 text-[10px] text-slate-400 font-bold">
            <ShoppingBag className="w-3 h-3 text-rose-500" />
            <span>{lang === 'th' ? 'รวม 6 เดือน' : '6M Total'}</span>
          </div>
          <div className="text-base font-black text-rose-500 mt-0.5 tabular-nums">
            {totalOrders6M} <span className="text-[10px] font-bold text-slate-400">{lang === 'th' ? 'บิล' : 'orders'}</span>
          </div>
        </div>

        <div className="p-3 bg-slate-50/80 dark:bg-slate-950/60 rounded-2xl border border-slate-200/60 dark:border-white/10">
          <div className="flex items-center gap-1 text-[10px] text-slate-400 font-bold">
            <CalendarRange className="w-3 h-3 text-sky-500" />
            <span>{lang === 'th' ? 'เฉลี่ย/เดือน' : 'Avg / Mo'}</span>
          </div>
          <div className="text-base font-black text-slate-800 dark:text-white mt-0.5 tabular-nums">
            {avgMonthlyOrders}
          </div>
        </div>

        <div className="p-3 bg-slate-50/80 dark:bg-slate-950/60 rounded-2xl border border-slate-200/60 dark:border-white/10">
          <div className="flex items-center gap-1 text-[10px] text-slate-400 font-bold">
            <Flame className="w-3 h-3 text-amber-500" />
            <span>{lang === 'th' ? 'เดือนที่สั่งสูงสุด' : 'Peak Month'}</span>
          </div>
          <div className="text-base font-black text-slate-800 dark:text-white mt-0.5 truncate tabular-nums">
            {peakMonth && peakMonth.orderCount > 0
              ? `${peakMonth.label} (${peakMonth.orderCount})`
              : '—'}
          </div>
        </div>

        <div className="p-3 bg-slate-50/80 dark:bg-slate-950/60 rounded-2xl border border-slate-200/60 dark:border-white/10">
          <div className="flex items-center gap-1 text-[10px] text-slate-400 font-bold">
            <TrendingUp className="w-3 h-3 text-emerald-500" />
            <span>{lang === 'th' ? 'โมเมนตัม 3M' : '3M Momentum'}</span>
          </div>
          <div
            className={`text-base font-black mt-0.5 tabular-nums ${
              trendDeltaPercent >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {trendDeltaPercent > 0 ? `+${trendDeltaPercent}%` : `${trendDeltaPercent}%`}
          </div>
        </div>
      </div>

      {/* Recharts 6-Month Line Chart */}
      <div className="w-full h-60 pt-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={monthlyData}
            margin={{ top: 14, right: 14, left: -18, bottom: 4 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="#94a3b8"
              strokeOpacity={0.18}
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 700 }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: '#94a3b8' }}
            />
            {avgReference > 0 && (
              <ReferenceLine
                y={avgReference}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                strokeOpacity={0.6}
              />
            )}
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const point = payload[0].payload as MonthlyPoint;
                return (
                  <div className="bg-slate-900/95 backdrop-blur-md text-white px-3.5 py-2.5 rounded-2xl text-xs shadow-xl border border-white/10 space-y-1">
                    <div className="text-[11px] font-bold text-slate-300">
                      {point.fullLabel}
                    </div>
                    <div className="flex items-center justify-between gap-4 font-black text-rose-400 tabular-nums">
                      <span>{lang === 'th' ? 'ออเดอร์:' : 'Orders:'}</span>
                      <span>{point.orderCount}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4 text-[11px] text-sky-300 tabular-nums">
                      <span>{lang === 'th' ? 'จำนวนชิ้น:' : 'Items:'}</span>
                      <span>{point.itemCount}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4 text-[11px] text-emerald-300 tabular-nums">
                      <span>{lang === 'th' ? 'ยอดใช้จ่าย:' : 'Spent:'}</span>
                      <span>฿{point.totalSpent}</span>
                    </div>
                  </div>
                );
              }}
            />
            <Line
              type="monotone"
              dataKey={activeDataKey}
              stroke="#f43f5e"
              strokeWidth={3}
              dot={{
                r: 4,
                fill: '#f43f5e',
                stroke: '#ffffff',
                strokeWidth: 2,
              }}
              activeDot={{
                r: 6,
                fill: '#f43f5e',
                stroke: '#ffffff',
                strokeWidth: 2.5,
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Pattern Summary + 1-Tap Smart Favorite Reorder */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-rose-500/8 via-amber-500/8 to-transparent border border-rose-500/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-xs">
            <p className="font-extrabold text-slate-800 dark:text-white">
              {lang === 'th' ? 'สรุปรูปแบบความสม่ำเสมอของคุณ' : 'Your Engagement Pattern Insight'}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {totalOrders6M === 0
                ? lang === 'th'
                  ? 'เริ่มสั่งซื้อออเดอร์แรกเพื่อดูเส้นแนวโน้มความถี่รายเดือนของคุณ'
                  : 'Place your first order to unlock your 6-month engagement trend line.'
                : topFavoriteProduct
                ? lang === 'th'
                  ? `คุณสั่งเฉลี่ย ${avgMonthlyOrders} ครั้ง/เดือน โดยเมนูประจำที่สั่งบ่อยที่สุดคือ "${topFavoriteProduct.nameTh}" (${topFavoriteCount} ชิ้น)`
                  : `You average ${avgMonthlyOrders} orders/month — your top recurring favorite is "${topFavoriteProduct.nameEn}" (${topFavoriteCount} ordered).`
                : lang === 'th'
                ? `คุณมียอดสั่งซื้อรวม ${totalOrders6M} ออเดอร์ในช่วง 6 เดือนที่ผ่านมา`
                : `You placed ${totalOrders6M} orders over the past 6 months.`}
            </p>
          </div>
        </div>

        {topFavoriteProduct && topFavoriteProduct.stock > 0 && onQuickReorder && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('medium');
              onQuickReorder(topFavoriteProduct);
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm shadow-rose-500/20 transition-all active:scale-95 cursor-pointer whitespace-nowrap flex-shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              {lang === 'th' ? 'สั่งเมนูประจำ +1' : 'Add Usual +1'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
