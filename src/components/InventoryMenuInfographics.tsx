import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Download,
  Flame,
  Layers,
  PackageCheck,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react';
import { Order, Product } from '../lib/types';
import { Language } from '../lib/translations';
import { exportInventoryToCSV } from '../lib/exportCsv';
import { triggerHaptic } from '../lib/haptics';

interface InventoryMenuInfographicsProps {
  products: Product[];
  orders: Order[];
  lang: Language;
  onSelectCategory?: (category: string) => void;
  onSelectStockFilter?: (filter: 'all' | 'low' | 'out') => void;
}

const CATEGORY_LABELS: Record<string, { th: string; en: string; color: string }> = {
  soymilk: { th: 'น้ำเต้าหู้', en: 'Soymilk', color: '#0ea5e9' },
  snacks: { th: 'ของทานเล่น', en: 'Snacks', color: '#f59e0b' },
  milk: { th: 'นมสด', en: 'Fresh Milk', color: '#6366f1' },
  drinks: { th: 'เครื่องดื่ม', en: 'Drinks', color: '#f97316' },
  ginger: { th: 'น้ำขิง/เต้าฮวย', en: 'Ginger', color: '#10b981' },
  toast: { th: 'ปังปิ้ง', en: 'Toast', color: '#eab308' },
  toppings: { th: 'ท็อปปิ้ง', en: 'Toppings', color: '#a855f7' },
  sauces: { th: 'ซอสจิ้ม', en: 'Sauces', color: '#14b8a6' },
  bags: { th: 'ถุงล้านนา', en: 'Lanna Bags', color: '#f43f5e' },
};

export const InventoryMenuInfographics: React.FC<InventoryMenuInfographicsProps> = ({
  products,
  orders,
  lang,
  onSelectCategory,
  onSelectStockFilter,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [chartMetric, setChartMetric] = useState<'units' | 'value'>('units');
  const [exportedBanner, setExportedBanner] = useState(false);

  const report = useMemo(() => {
    const totalSkus = products.length;
    const totalUnits = products.reduce((sum, p) => sum + Math.max(0, p.stock || 0), 0);
    const totalValue = products.reduce(
      (sum, p) => sum + Number(p.price || 0) * Math.max(0, p.stock || 0),
      0
    );
    const avgPrice =
      totalSkus > 0
        ? Math.round(products.reduce((sum, p) => sum + Number(p.price || 0), 0) / totalSkus)
        : 0;

    const outCount = products.filter((p) => p.stock <= 0).length;
    const lowCount = products.filter((p) => p.stock > 0 && p.stock <= 15).length;
    const healthyCount = Math.max(0, totalSkus - outCount - lowCount);
    const healthyPct = totalSkus > 0 ? Math.round((healthyCount / totalSkus) * 100) : 100;
    const lowPct = totalSkus > 0 ? Math.round((lowCount / totalSkus) * 100) : 0;
    const outPct = totalSkus > 0 ? Math.max(0, 100 - healthyPct - lowPct) : 0;

    // Category aggregation
    const catMap = new Map<
      string,
      { category: string; label: string; skus: number; units: number; value: number; color: string }
    >();

    products.forEach((p) => {
      const meta = CATEGORY_LABELS[p.category] || {
        th: p.category,
        en: p.category,
        color: '#64748b',
      };
      const existing = catMap.get(p.category) || {
        category: p.category,
        label: lang === 'th' ? meta.th : meta.en,
        skus: 0,
        units: 0,
        value: 0,
        color: meta.color,
      };
      existing.skus += 1;
      existing.units += Math.max(0, p.stock || 0);
      existing.value += Number(p.price || 0) * Math.max(0, p.stock || 0);
      catMap.set(p.category, existing);
    });

    const categoryData = Array.from(catMap.values()).sort((a, b) => b.units - a.units);

    // Health donut data
    const healthDonut = [
      {
        name: lang === 'th' ? 'พร้อมขาย (>15)' : 'Healthy (>15)',
        value: healthyCount,
        color: '#16a34a',
      },
      {
        name: lang === 'th' ? 'ใกล้หมด (1-15)' : 'Low (1-15)',
        value: lowCount,
        color: '#d97706',
      },
      {
        name: lang === 'th' ? 'หมดคลัง (0)' : 'Out (0)',
        value: outCount,
        color: '#dc2626',
      },
    ].filter((d) => d.value > 0);

    // Top 5 fastest-moving menu items based on historical orders
    const demandByProduct = new Map<string, number>();
    orders.forEach((o) => {
      (o.items || []).forEach((it) => {
        demandByProduct.set(
          it.productId,
          (demandByProduct.get(it.productId) || 0) + (it.quantity || 1)
        );
      });
    });

    const topMovers = products
      .map((p) => ({
        product: p,
        orderedUnits: demandByProduct.get(p.id) || 0,
      }))
      .sort((a, b) => {
        if (b.orderedUnits !== a.orderedUnits) return b.orderedUnits - a.orderedUnits;
        return (b.product.badge === 'trending' ? 1 : 0) - (a.product.badge === 'trending' ? 1 : 0);
      })
      .slice(0, 5);

    const maxMoverUnits = Math.max(1, ...topMovers.map((m) => m.orderedUnits));

    return {
      totalSkus,
      totalUnits,
      totalValue,
      avgPrice,
      healthyCount,
      lowCount,
      outCount,
      healthyPct,
      lowPct,
      outPct,
      categoryData,
      healthDonut,
      topMovers,
      maxMoverUnits,
      hasOrderDemand: orders.length > 0 && topMovers.some((m) => m.orderedUnits > 0),
    };
  }, [products, orders, lang]);

  const handleExportReport = () => {
    triggerHaptic('medium');
    const ok = exportInventoryToCSV(products, lang);
    if (ok) {
      setExportedBanner(true);
      setTimeout(() => setExportedBanner(false), 3500);
    }
  };

  return (
    <section
      aria-label={lang === 'th' ? 'รายงานสรุปคลังสินค้าและเมนู' : 'Inventory & Menu Reports'}
      className="liquid-glass-card rounded-3xl p-5 sm:p-6 space-y-5 transition-all"
    >
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-rose-500/12 text-rose-500 border border-rose-500/20">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white tracking-tight">
              {lang === 'th'
                ? 'รายงานด่วนคลังสินค้า & เมนู (Quick-Reading Infographics)'
                : 'Quick-Reading Inventory & Menu Infographics'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {lang === 'th'
                ? 'ภาพรวมมูลค่าสต็อก สัดส่วนหมวดหมู่ สุขภาพคลังสินค้า และเมนูหมุนเวียนสูงสุด'
                : 'Executive snapshot of inventory valuation, category balance, stock health & menu velocity'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleExportReport}
            disabled={products.length === 0}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 text-white text-xs font-black flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'th' ? 'ส่งออกรายงาน CSV' : 'Export Stock CSV'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setIsExpanded((prev) => !prev);
            }}
            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap"
          >
            <span>
              {isExpanded
                ? lang === 'th' ? 'ซ่อนกราฟ' : 'Collapse'
                : lang === 'th' ? 'แสดงกราฟ' : 'Expand'}
            </span>
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {exportedBanner && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
          {lang === 'th'
            ? 'ดาวน์โหลดไฟล์รายงานสต็อกสินค้า CSV เรียบร้อยแล้ว!'
            : 'Inventory & menu stock report exported to CSV!'}
        </div>
      )}

      {isExpanded && (
        <div className="space-y-5 pt-1">
          {/* 1. Executive Snapshot Metrics Row (Clean single-surface hairline dividers) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-4 px-4 rounded-2xl bg-slate-50/85 dark:bg-slate-950/60 border border-slate-200/70 dark:border-white/10">
            <div className="space-y-0.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {lang === 'th' ? 'มูลค่าสต็อกรวม' : 'Inventory Value'}
              </span>
              <div className="font-mono text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
                ฿{report.totalValue.toLocaleString()}
              </div>
            </div>

            <div className="space-y-0.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {lang === 'th' ? 'จำนวนสินค้าคงคลัง' : 'Total Stock Units'}
              </span>
              <div className="font-mono text-xl sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                {report.totalUnits.toLocaleString()}{' '}
                <span className="text-xs font-sans font-bold text-slate-400">
                  {lang === 'th' ? 'ชิ้น' : 'pcs'}
                </span>
              </div>
            </div>

            <div className="space-y-0.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {lang === 'th' ? 'ความพร้อมสต็อกเมนู' : 'Menu Stock Readiness'}
              </span>
              <div className="font-mono text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {report.healthyPct}%
              </div>
            </div>

            <div className="space-y-0.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {lang === 'th' ? 'ราคาเฉลี่ยต่อเมนู' : 'Avg. Menu Price'}
              </span>
              <div className="font-mono text-xl sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                ฿{report.avgPrice}
              </div>
            </div>
          </div>

          {/* 2. Quick-Reading Segmented Stock Health Bar Infographic */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <PackageCheck className="w-4 h-4 text-emerald-500" />
                <span>
                  {lang === 'th'
                    ? 'แถบสัดส่วนสุขภาพสต็อก (แตะเพื่อกรองรายการ)'
                    : 'Stock Health Proportion (click to filter SKUs)'}
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold tabular-nums">
                <button
                  type="button"
                  onClick={() => onSelectStockFilter?.('all')}
                  className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {lang === 'th' ? 'พร้อมขาย' : 'Healthy'}: {report.healthyCount} ({report.healthyPct}%)
                </button>
                <button
                  type="button"
                  onClick={() => onSelectStockFilter?.('low')}
                  className="text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  {lang === 'th' ? 'ใกล้หมด' : 'Low'}: {report.lowCount} ({report.lowPct}%)
                </button>
                <button
                  type="button"
                  onClick={() => onSelectStockFilter?.('out')}
                  className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  {lang === 'th' ? 'หมดคลัง' : 'Out'}: {report.outCount} ({report.outPct}%)
                </button>
              </div>
            </div>

            <div className="w-full h-3.5 rounded-full bg-slate-200/70 dark:bg-slate-800 overflow-hidden flex">
              {report.healthyPct > 0 && (
                <button
                  type="button"
                  onClick={() => onSelectStockFilter?.('all')}
                  title={`${lang === 'th' ? 'พร้อมขาย' : 'Healthy'}: ${report.healthyCount}`}
                  className="h-full bg-emerald-500 hover:bg-emerald-600 transition-all cursor-pointer"
                  style={{ width: `${report.healthyPct}%` }}
                />
              )}
              {report.lowPct > 0 && (
                <button
                  type="button"
                  onClick={() => onSelectStockFilter?.('low')}
                  title={`${lang === 'th' ? 'ใกล้หมด' : 'Low'}: ${report.lowCount}`}
                  className="h-full bg-amber-500 hover:bg-amber-600 transition-all cursor-pointer"
                  style={{ width: `${report.lowPct}%` }}
                />
              )}
              {report.outPct > 0 && (
                <button
                  type="button"
                  onClick={() => onSelectStockFilter?.('out')}
                  title={`${lang === 'th' ? 'หมดคลัง' : 'Out'}: ${report.outCount}`}
                  className="h-full bg-rose-500 hover:bg-rose-600 transition-all cursor-pointer"
                  style={{ width: `${report.outPct}%` }}
                />
              )}
            </div>
          </div>

          {/* 3. Two-Column Visual Infographics Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1">
            {/* LEFT: Category Stock & Valuation Bar Chart */}
            <div className="p-4 rounded-2xl border border-slate-200/70 dark:border-white/10 bg-white/70 dark:bg-slate-900/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-rose-500" />
                  <h4 className="font-black text-xs sm:text-sm text-slate-800 dark:text-white">
                    {lang === 'th' ? 'สต็อกแยกตามหมวดหมู่เมนู' : 'Stock by Menu Category'}
                  </h4>
                </div>

                {/* Metric Toggle */}
                <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setChartMetric('units');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                      chartMetric === 'units'
                        ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {lang === 'th' ? 'จำนวนชิ้น' : 'Units'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setChartMetric('value');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
                      chartMetric === 'value'
                        ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {lang === 'th' ? 'มูลค่า (฿)' : 'Value (฿)'}
                  </button>
                </div>
              </div>

              <div className="w-full h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report.categoryData}
                    margin={{ top: 8, right: 8, left: -16, bottom: 8 }}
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
                      interval={0}
                      tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const row = payload[0].payload as {
                          label: string;
                          skus: number;
                          units: number;
                          value: number;
                        };
                        return (
                          <div className="bg-slate-900/95 text-white px-3 py-2 rounded-xl text-xs shadow-xl border border-white/10 space-y-1">
                            <p className="font-black text-rose-400">{row.label}</p>
                            <p className="tabular-nums text-[11px]">
                              {lang === 'th' ? 'จำนวนเมนู:' : 'Menu SKUs:'} <strong>{row.skus}</strong>
                            </p>
                            <p className="tabular-nums text-[11px]">
                              {lang === 'th' ? 'สต็อกรวม:' : 'Stock Units:'}{' '}
                              <strong>{row.units.toLocaleString()}</strong>
                            </p>
                            <p className="tabular-nums text-[11px] text-emerald-300">
                              {lang === 'th' ? 'มูลค่า:' : 'Value:'}{' '}
                              <strong>฿{row.value.toLocaleString()}</strong>
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey={chartMetric}
                      radius={[8, 8, 2, 2]}
                      onClick={(data) => {
                        const payload = (data as { payload?: { category?: string } })?.payload;
                        if (payload?.category) {
                          onSelectCategory?.(payload.category);
                        }
                      }}
                      className="cursor-pointer"
                    >
                      {report.categoryData.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Quick Category Filter Strip */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {report.categoryData.slice(0, 6).map((c) => (
                  <button
                    key={c.category}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onSelectCategory?.(c.category);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100/80 dark:bg-slate-800/80 hover:bg-rose-500/12 text-[10px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums"
                  >
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    <span>{c.label}</span>
                    <span className="text-slate-400">({c.skus})</span>
                  </button>
                ))}
              </div>
            </div>

            {/* RIGHT: Donut Stock Health + Top Fastest-Moving Menu Demand Infographic */}
            <div className="p-4 rounded-2xl border border-slate-200/70 dark:border-white/10 bg-white/70 dark:bg-slate-900/60 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-rose-500" />
                  <h4 className="font-black text-xs sm:text-sm text-slate-800 dark:text-white">
                    {lang === 'th'
                      ? 'เมนูหมุนเวียนสูงสุด & สุขภาพคลัง'
                      : 'Menu Demand Ranking & Stock Donut'}
                  </h4>
                </div>
                <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                  {orders.length} {lang === 'th' ? 'ออเดอร์วิเคราะห์' : 'orders analyzed'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                {/* Compact Donut Chart */}
                <div className="sm:col-span-5 flex flex-col items-center">
                  <div className="relative w-36 h-36">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={report.healthDonut}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={38}
                          outerRadius={56}
                          paddingAngle={3}
                          stroke="none"
                        >
                          {report.healthDonut.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val: any) => [
                            `${val} ${lang === 'th' ? 'รายการ' : 'SKUs'}`,
                            '',
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="font-mono text-lg font-black text-slate-900 dark:text-white tabular-nums leading-none">
                        {report.totalSkus}
                      </span>
                      <span className="text-[9px] font-bold text-slate-400 uppercase mt-0.5">
                        SKUs
                      </span>
                    </div>
                  </div>
                </div>

                {/* Top 5 Menu Movers Horizontal Bar Infographic */}
                <div className="sm:col-span-7 space-y-2.5">
                  <p className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-amber-500" />
                    <span>
                      {report.hasOrderDemand
                        ? lang === 'th' ? '5 อันดับเมนูยอดสั่งสูงสุด' : 'Top 5 Fastest-Moving Items'
                        : lang === 'th' ? '5 เมนูแนะนำพร้อมขาย' : 'Featured Menu Coverage'}
                    </span>
                  </p>

                  {report.topMovers.map(({ product, orderedUnits }, idx) => {
                    const barPct = report.hasOrderDemand
                      ? Math.max(12, Math.round((orderedUnits / report.maxMoverUnits) * 100))
                      : Math.min(100, Math.max(15, Math.round((product.stock / 250) * 100)));
                    const isLowOrOut = product.stock <= 15;

                    return (
                      <div key={product.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                            {idx + 1}. {lang === 'th' ? product.nameTh : product.nameEn}
                          </span>
                          <span className="font-mono text-[10px] font-extrabold tabular-nums flex items-center gap-1 flex-shrink-0">
                            {isLowOrOut && <AlertTriangle className="w-3 h-3 text-amber-500" />}
                            <span className="text-slate-500 dark:text-slate-400">
                              {report.hasOrderDemand
                                ? `${orderedUnits} ${lang === 'th' ? 'สั่ง' : 'sold'} · `
                                : ''}
                            </span>
                            <span
                              className={
                                product.stock <= 0
                                  ? 'text-rose-500'
                                  : isLowOrOut
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }
                            >
                              {product.stock} {lang === 'th' ? 'ชิ้น' : 'left'}
                            </span>
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              product.stock <= 0
                                ? 'bg-rose-500'
                                : isLowOrOut
                                ? 'bg-amber-500'
                                : 'bg-gradient-to-r from-rose-500 to-amber-400'
                            }`}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
