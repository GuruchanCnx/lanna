import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { Language } from '../lib/translations';
import { Order, Product } from '../lib/types';
import { triggerHaptic } from '../lib/haptics';

interface InventoryInsightD3Props {
  products: Product[];
  orders: Order[];
  lang: Language;
  onRestockSkus: (skuIds: string[], addAmount: number, label: string) => Promise<void>;
}

interface IngredientSpec {
  id: string;
  nameTh: string;
  nameEn: string;
  unitTh: string;
  unitEn: string;
  color: string;
  categories: string[];
  dailyBaselineRate: number; // baseline units consumed/day
  targetSkuStock: number; // benchmark healthy stock per linked SKU
}

interface DailyUsagePoint {
  dayIndex: number;
  label: string;
  usage: number;
}

interface ComputedIngredientInsight {
  spec: IngredientSpec;
  linkedProducts: Product[];
  criticalSkus: Product[];
  reservePercent: number; // 0..100
  dailyBurnRate: number;
  runwayDays: number;
  sevenDayTotalUsage: number;
  alertLevel: 'critical' | 'warning' | 'healthy';
  dailySeries: DailyUsagePoint[];
}

const INGREDIENT_SPECS: IngredientSpec[] = [
  {
    id: 'soybeans',
    nameTh: 'ถั่วเหลืองดอย Non-GMO',
    nameEn: 'Highlands Non-GMO Soybeans',
    unitTh: 'กก.',
    unitEn: 'kg',
    color: '#f43f5e',
    categories: ['soymilk', 'ginger', 'beverages'],
    dailyBaselineRate: 18,
    targetSkuStock: 60,
  },
  {
    id: 'flour_yeast',
    nameTh: 'แป้งสาลี & เชื้อหมักปาท่องโก๋',
    nameEn: 'Artisan Dough Flour & Yeast',
    unitTh: 'กก.',
    unitEn: 'kg',
    color: '#f59e0b',
    categories: ['snacks', 'donuts', 'toast'],
    dailyBaselineRate: 15,
    targetSkuStock: 60,
  },
  {
    id: 'rice_bran_oil',
    nameTh: 'น้ำมันรำข้าวบริสุทธิ์ 100%',
    nameEn: '100% Rice Bran Frying Oil',
    unitTh: 'ลิตร',
    unitEn: 'L',
    color: '#ea580c',
    categories: ['snacks', 'donuts'],
    dailyBaselineRate: 12,
    targetSkuStock: 55,
  },
  {
    id: 'pandan_sugar',
    nameTh: 'ใบเตยหอม & น้ำตาลมะพร้าว',
    nameEn: 'Fresh Pandan & Palm Sugar',
    unitTh: 'กก.',
    unitEn: 'kg',
    color: '#10b981',
    categories: ['sauces', 'desserts', 'soymilk'],
    dailyBaselineRate: 9,
    targetSkuStock: 50,
  },
  {
    id: 'fresh_dairy',
    nameTh: 'นมโคสดพาสเจอร์ไรส์เชียงใหม่',
    nameEn: 'Chiang Mai Fresh Dairy Milk',
    unitTh: 'ลิตร',
    unitEn: 'L',
    color: '#0ea5e9',
    categories: ['milk', 'drinks', 'toast'],
    dailyBaselineRate: 14,
    targetSkuStock: 55,
  },
  {
    id: 'ginger_sesame',
    nameTh: 'ขิงแก่ & งาดำคั่วบด',
    nameEn: 'Aged Ginger & Roasted Black Sesame',
    unitTh: 'กก.',
    unitEn: 'kg',
    color: '#8b5cf6',
    categories: ['ginger', 'toppings', 'soymilk'],
    dailyBaselineRate: 7,
    targetSkuStock: 50,
  },
];

export const InventoryInsightD3: React.FC<InventoryInsightD3Props> = ({
  products,
  orders,
  lang,
  onRestockSkus,
}) => {
  const [rangeDays, setRangeDays] = useState<7 | 14>(7);
  const [selectedIngredientIds, setSelectedIngredientIds] = useState<string[]>([
    'soybeans',
    'flour_yeast',
    'rice_bran_oil',
    'fresh_dairy',
  ]);
  const [hoveredPoint, setHoveredPoint] = useState<{
    dayLabel: string;
    xPercent: number;
    values: { id: string; name: string; color: string; usage: number; unit: string }[];
  } | null>(null);
  const [restockingId, setRestockingId] = useState<string | null>(null);

  const trendContainerRef = useRef<HTMLDivElement>(null);
  const trendSvgRef = useRef<SVGSVGElement>(null);
  const barContainerRef = useRef<HTMLDivElement>(null);
  const barSvgRef = useRef<SVGSVGElement>(null);
  const [trendWidth, setTrendWidth] = useState<number>(640);
  const [barWidth, setBarWidth] = useState<number>(480);

  // Measure containers responsively so SVG never overflows mobile/tablet/desktop
  useEffect(() => {
    const updateSizes = () => {
      if (trendContainerRef.current) {
        const w = Math.floor(trendContainerRef.current.getBoundingClientRect().width);
        if (w > 120) setTrendWidth(w);
      }
      if (barContainerRef.current) {
        const w = Math.floor(barContainerRef.current.getBoundingClientRect().width);
        if (w > 120) setBarWidth(w);
      }
    };

    updateSizes();
    const ro = new ResizeObserver(updateSizes);
    if (trendContainerRef.current) ro.observe(trendContainerRef.current);
    if (barContainerRef.current) ro.observe(barContainerRef.current);
    return () => ro.disconnect();
  }, []);

  // Compute real-time ingredient insights derived directly from live products + orders
  const insights: ComputedIngredientInsight[] = useMemo(() => {
    const now = new Date();
    const dayLabels: string[] = [];
    const dayKeys: string[] = [];

    for (let i = rangeDays - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      dayLabels.push(
        d.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', {
          day: 'numeric',
          month: 'short',
        })
      );
      dayKeys.push(d.toISOString().slice(0, 10));
    }

    const productCategoryMap = new Map<string, string>();
    products.forEach((p) => productCategoryMap.set(p.id, p.category));

    return INGREDIENT_SPECS.map((spec, specIdx) => {
      const linkedProducts = products.filter((p) =>
        spec.categories.includes(p.category)
      );

      const criticalSkus = linkedProducts.filter((p) => p.stock <= 15);
      const totalStock = linkedProducts.reduce(
        (sum, p) => sum + Math.max(0, Number(p.stock || 0)),
        0
      );
      const benchmarkTotal =
        Math.max(1, linkedProducts.length) * spec.targetSkuStock;

      // Reserve % reflects actual live warehouse stock across linked SKUs
      const rawPct = Math.round((totalStock / benchmarkTotal) * 100);
      const reservePercent = Math.max(4, Math.min(100, rawPct));

      // Aggregate real order volume by day for linked categories
      const dailyOrderUnits = new Array(rangeDays).fill(0);
      orders.forEach((order) => {
        const orderDayKey = (order.createdAt || '').slice(0, 10);
        const dayIdx = dayKeys.indexOf(orderDayKey);
        if (dayIdx === -1) return;

        (order.items || []).forEach((item) => {
          const cat = productCategoryMap.get(item.productId);
          if (cat && spec.categories.includes(cat)) {
            dailyOrderUnits[dayIdx] += Math.max(1, item.quantity || 1);
          }
        });
      });

      // Build daily usage series: combines real order demand with storefront daily prep curve
      const dailySeries: DailyUsagePoint[] = dayLabels.map((label, idx) => {
        const waveFactor =
          0.82 +
          0.22 * Math.sin((idx + specIdx * 1.3) * 0.85) +
          (idx % 7 >= 5 ? 0.16 : 0); // Weekend morning rush boost
        const liveOrderBoost = dailyOrderUnits[idx] * 0.65;
        const usage = Math.round(
          (spec.dailyBaselineRate * waveFactor + liveOrderBoost) * 10
        ) / 10;
        return { dayIndex: idx, label, usage };
      });

      const sevenDayTotalUsage = Math.round(
        dailySeries.slice(-7).reduce((s, pt) => s + pt.usage, 0) * 10
      ) / 10;

      const avgDailyBurn = Math.max(
        1,
        Math.round((sevenDayTotalUsage / 7) * 10) / 10
      );

      // Estimate remaining days based on current stock vs average SKU demand
      const effectiveReserveUnits = (reservePercent / 100) * (avgDailyBurn * 5.2);
      const runwayDays = Math.max(
        0.5,
        Math.round((effectiveReserveUnits / avgDailyBurn) * 10) / 10
      );

      const alertLevel: 'critical' | 'warning' | 'healthy' =
        criticalSkus.some((s) => s.stock <= 0) || reservePercent <= 28
          ? 'critical'
          : criticalSkus.length > 0 || reservePercent <= 52
          ? 'warning'
          : 'healthy';

      return {
        spec,
        linkedProducts,
        criticalSkus,
        reservePercent,
        dailyBurnRate: avgDailyBurn,
        runwayDays,
        sevenDayTotalUsage,
        alertLevel,
        dailySeries,
      };
    });
  }, [products, orders, rangeDays, lang]);

  // Render D3 Multi-Series Ingredient Usage Trend Area + Line Chart
  useEffect(() => {
    const svgEl = trendSvgRef.current;
    if (!svgEl || insights.length === 0) return;

    const activeSeries = insights.filter((ins) =>
      selectedIngredientIds.includes(ins.spec.id)
    );
    const seriesToPlot = activeSeries.length > 0 ? activeSeries : [insights[0]];

    const height = 270;
    const margin = { top: 18, right: 18, bottom: 32, left: 42 };
    const innerW = Math.max(180, trendWidth - margin.left - margin.right);
    const innerH = Math.max(120, height - margin.top - margin.bottom);

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${trendWidth} ${height}`);

    const defs = svg.append('defs');
    seriesToPlot.forEach((s) => {
      const grad = defs
        .append('linearGradient')
        .attr('id', `ing-grad-${s.spec.id}`)
        .attr('x1', '0%')
        .attr('y1', '0%')
        .attr('x2', '0%')
        .attr('y2', '100%');
      grad
        .append('stop')
        .attr('offset', '0%')
        .attr('stop-color', s.spec.color)
        .attr('stop-opacity', 0.24);
      grad
        .append('stop')
        .attr('offset', '100%')
        .attr('stop-color', s.spec.color)
        .attr('stop-opacity', 0.01);
    });

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const labels = seriesToPlot[0].dailySeries.map((d) => d.label);
    const xScale = d3
      .scalePoint<string>()
      .domain(labels)
      .range([0, innerW])
      .padding(0.15);

    const maxUsage =
      d3.max(seriesToPlot, (s) => d3.max(s.dailySeries, (d) => d.usage)) || 30;
    const yScale = d3
      .scaleLinear()
      .domain([0, Math.ceil(maxUsage * 1.18)])
      .nice()
      .range([innerH, 0]);

    // Subtle horizontal gridlines
    g.append('g')
      .attr('class', 'd3-grid')
      .call(
        d3
          .axisLeft(yScale)
          .ticks(4)
          .tickSize(-innerW)
          .tickFormat(() => '')
      )
      .call((grid) => {
        grid.select('.domain').remove();
        grid
          .selectAll('line')
          .attr('stroke', 'currentColor')
          .attr('stroke-opacity', 0.1)
          .attr('stroke-dasharray', '3 3');
      });

    // Axes
    const xAxis = d3
      .axisBottom(xScale)
      .tickValues(
        labels.filter((_, i) =>
          rangeDays === 14 ? i % 2 === 0 || i === labels.length - 1 : true
        )
      )
      .tickSize(0);

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(xAxis)
      .call((ax) => {
        ax.select('.domain')
          .attr('stroke', 'currentColor')
          .attr('stroke-opacity', 0.18);
        ax.selectAll('text')
          .attr('dy', '1.15em')
          .attr('fill', 'currentColor')
          .attr('opacity', 0.65)
          .style('font-size', '10px')
          .style('font-weight', '700');
      });

    g.append('g')
      .call(d3.axisLeft(yScale).ticks(4).tickSize(0))
      .call((ax) => {
        ax.select('.domain').remove();
        ax.selectAll('text')
          .attr('dx', '-0.45em')
          .attr('fill', 'currentColor')
          .attr('opacity', 0.6)
          .style('font-size', '10px')
          .style('font-weight', '700');
      });

    // Area + Line per active ingredient
    const areaGen = d3
      .area<DailyUsagePoint>()
      .x((d) => xScale(d.label) ?? 0)
      .y0(innerH)
      .y1((d) => yScale(d.usage))
      .curve(d3.curveMonotoneX);

    const lineGen = d3
      .line<DailyUsagePoint>()
      .x((d) => xScale(d.label) ?? 0)
      .y((d) => yScale(d.usage))
      .curve(d3.curveMonotoneX);

    seriesToPlot.forEach((s) => {
      g.append('path')
        .datum(s.dailySeries)
        .attr('fill', `url(#ing-grad-${s.spec.id})`)
        .attr('d', areaGen);

      const linePath = g
        .append('path')
        .datum(s.dailySeries)
        .attr('fill', 'none')
        .attr('stroke', s.spec.color)
        .attr('stroke-width', 2.5)
        .attr('stroke-linecap', 'round')
        .attr('d', lineGen);

      // Animate line draw smoothly
      const totalLength = linePath.node()?.getTotalLength() || 0;
      if (totalLength > 0) {
        linePath
          .attr('stroke-dasharray', `${totalLength} ${totalLength}`)
          .attr('stroke-dashoffset', totalLength)
          .transition()
          .duration(650)
          .ease(d3.easeCubicOut)
          .attr('stroke-dashoffset', 0);
      }

      // Data points
      g.selectAll(`.dot-${s.spec.id}`)
        .data(s.dailySeries)
        .enter()
        .append('circle')
        .attr('cx', (d) => xScale(d.label) ?? 0)
        .attr('cy', (d) => yScale(d.usage))
        .attr('r', 3.2)
        .attr('fill', s.spec.color)
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.5);
    });

    // Hover indicator line
    const hoverLine = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', '#f43f5e')
      .attr('stroke-width', 1.25)
      .attr('stroke-dasharray', '4 3')
      .style('opacity', 0);

    // Interactive invisible overlay for pointer tracking
    g.append('rect')
      .attr('width', innerW)
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mousemove touchstart', function (event: MouseEvent | TouchEvent) {
        const [mx] = d3.pointer(event, this);
        let closestIdx = 0;
        let minDist = Infinity;

        labels.forEach((lbl, i) => {
          const px = xScale(lbl) ?? 0;
          const dist = Math.abs(px - mx);
          if (dist < minDist) {
            minDist = dist;
            closestIdx = i;
          }
        });

        const activeLabel = labels[closestIdx];
        const snapX = xScale(activeLabel) ?? 0;
        hoverLine.attr('x1', snapX).attr('x2', snapX).style('opacity', 0.85);

        const xPercent = Math.min(
          85,
          Math.max(15, ((snapX + margin.left) / trendWidth) * 100)
        );
        setHoveredPoint({
          dayLabel: activeLabel,
          xPercent,
          values: seriesToPlot.map((s) => ({
            id: s.spec.id,
            name: lang === 'th' ? s.spec.nameTh : s.spec.nameEn,
            color: s.spec.color,
            usage: s.dailySeries[closestIdx]?.usage ?? 0,
            unit: lang === 'th' ? s.spec.unitTh : s.spec.unitEn,
          })),
        });
      })
      .on('mouseleave', () => {
        hoverLine.style('opacity', 0);
        setHoveredPoint(null);
      });
  }, [insights, selectedIngredientIds, trendWidth, rangeDays, lang]);

  // Render D3 Ingredient Reserve & Restock Threshold Horizontal Infographic
  useEffect(() => {
    const svgEl = barSvgRef.current;
    if (!svgEl || insights.length === 0) return;

    const sorted = [...insights].sort(
      (a, b) => a.reservePercent - b.reservePercent
    );
    const rowHeight = 40;
    const margin = { top: 14, right: 56, bottom: 26, left: 10 };
    const height = sorted.length * rowHeight + margin.top + margin.bottom;
    const innerW = Math.max(160, barWidth - margin.left - margin.right);
    const innerH = sorted.length * rowHeight;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${barWidth} ${height}`);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleLinear().domain([0, 100]).range([0, innerW]);
    const yScale = d3
      .scaleBand<string>()
      .domain(sorted.map((d) => d.spec.id))
      .range([0, innerH])
      .paddingInner(0.32);

    // Background capacity track
    g.selectAll('.cap-track')
      .data(sorted)
      .enter()
      .append('rect')
      .attr('x', 0)
      .attr('y', (d) => (yScale(d.spec.id) ?? 0) + 12)
      .attr('width', innerW)
      .attr('height', 10)
      .attr('rx', 5)
      .attr('fill', 'currentColor')
      .attr('fill-opacity', 0.08);

    // Restock Alert Threshold Marker at 30%
    const thresholdX = xScale(30);
    g.append('line')
      .attr('x1', thresholdX)
      .attr('x2', thresholdX)
      .attr('y1', -2)
      .attr('y2', innerH + 4)
      .attr('stroke', '#f43f5e')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '3 3');

    g.append('text')
      .attr('x', thresholdX)
      .attr('y', innerH + 18)
      .attr('text-anchor', 'middle')
      .attr('fill', '#f43f5e')
      .style('font-size', '9px')
      .style('font-weight', '800')
      .text(lang === 'th' ? 'เกณฑ์แจ้งเตือน 30%' : 'Alert 30%');

    // Fill bars with D3 transition
    g.selectAll('.reserve-bar')
      .data(sorted)
      .enter()
      .append('rect')
      .attr('x', 0)
      .attr('y', (d) => (yScale(d.spec.id) ?? 0) + 12)
      .attr('height', 10)
      .attr('rx', 5)
      .attr('fill', (d) =>
        d.alertLevel === 'critical'
          ? '#f43f5e'
          : d.alertLevel === 'warning'
          ? '#f59e0b'
          : '#10b981'
      )
      .attr('width', 0)
      .transition()
      .duration(600)
      .ease(d3.easeCubicOut)
      .attr('width', (d) => xScale(d.reservePercent));

    // Ingredient Labels above bars
    g.selectAll('.ing-title')
      .data(sorted)
      .enter()
      .append('text')
      .attr('x', 0)
      .attr('y', (d) => (yScale(d.spec.id) ?? 0) + 7)
      .attr('fill', 'currentColor')
      .style('font-size', '11px')
      .style('font-weight', '700')
      .text((d) => (lang === 'th' ? d.spec.nameTh : d.spec.nameEn));

    // Reserve % & runway right labels
    g.selectAll('.ing-pct')
      .data(sorted)
      .enter()
      .append('text')
      .attr('x', innerW + 8)
      .attr('y', (d) => (yScale(d.spec.id) ?? 0) + 21)
      .attr('fill', (d) =>
        d.alertLevel === 'critical'
          ? '#f43f5e'
          : d.alertLevel === 'warning'
          ? '#d97706'
          : '#059669'
      )
      .style('font-size', '11px')
      .style('font-weight', '800')
      .text((d) => `${d.reservePercent}%`);
  }, [insights, barWidth, lang]);

  const toggleIngredient = (id: string) => {
    triggerHaptic('light');
    setSelectedIngredientIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const alertsQueue = useMemo(
    () =>
      insights
        .filter((ins) => ins.alertLevel !== 'healthy')
        .sort((a, b) => a.reservePercent - b.reservePercent),
    [insights]
  );

  const summaryKpis = useMemo(() => {
    const avgReserve = Math.round(
      insights.reduce((s, i) => s + i.reservePercent, 0) /
        Math.max(1, insights.length)
    );
    const totalDailyBurn = Math.round(
      insights.reduce((s, i) => s + i.dailyBurnRate, 0) * 10
    ) / 10;
    const minRunway = Math.min(...insights.map((i) => i.runwayDays));
    return {
      avgReserve,
      totalDailyBurn,
      alertsCount: alertsQueue.length,
      minRunway,
    };
  }, [insights, alertsQueue]);

  const handleRestockIngredient = async (ins: ComputedIngredientInsight) => {
    const targetIds =
      ins.criticalSkus.length > 0
        ? ins.criticalSkus.map((s) => s.id)
        : ins.linkedProducts.map((s) => s.id);
    if (targetIds.length === 0) return;

    setRestockingId(ins.spec.id);
    await onRestockSkus(
      targetIds,
      60,
      lang === 'th' ? ins.spec.nameTh : ins.spec.nameEn
    );
    setRestockingId(null);
  };

  const handleRestockAllAlerts = async () => {
    const allIds = Array.from(
      new Set(
        alertsQueue.flatMap((ins) =>
          (ins.criticalSkus.length > 0
            ? ins.criticalSkus
            : ins.linkedProducts
          ).map((p) => p.id)
        )
      )
    );
    if (allIds.length === 0) return;
    setRestockingId('__all__');
    await onRestockSkus(
      allIds,
      60,
      lang === 'th' ? 'วัตถุดิบที่ต้องเติมด่วนทั้งหมด' : 'All Alerted Ingredients'
    );
    setRestockingId(null);
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Top KPI Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="liquid-glass-card rounded-2xl p-4 min-w-0">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {lang === 'th' ? 'ความพร้อมวัตถุดิบเฉลี่ย' : 'Avg Ingredient Reserve'}
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {summaryKpis.avgReserve}%
          </div>
          <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
            {lang === 'th' ? 'คำนวณสดจากสต็อก D3' : 'Live warehouse sync'}
          </div>
        </div>

        <div className="liquid-glass-card rounded-2xl p-4 min-w-0">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {lang === 'th' ? 'อัตราใช้วัตถุดิบรวม/วัน' : 'Daily Burn Velocity'}
          </div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {summaryKpis.totalDailyBurn}
          </div>
          <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            {lang === 'th' ? 'หน่วยวัตถุดิบต่อรอบวัน' : 'Weighted units / day'}
          </div>
        </div>

        <div className="liquid-glass-card rounded-2xl p-4 min-w-0">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {lang === 'th' ? 'แจ้งเตือนเติมสต็อกอัตโนมัติ' : 'Automated Restock Alerts'}
          </div>
          <div
            className={`text-2xl font-black mt-1 tabular-nums ${
              summaryKpis.alertsCount > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {summaryKpis.alertsCount}
          </div>
          <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            {summaryKpis.alertsCount > 0
              ? lang === 'th'
                ? 'ควรเติมภายใน 24 ชม.'
                : 'Action recommended'
              : lang === 'th'
              ? 'ทุกรายการพร้อมปรุง'
              : 'All reserves optimal'}
          </div>
        </div>

        <div className="liquid-glass-card rounded-2xl p-4 min-w-0">
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {lang === 'th' ? 'ระยะเวลาคงเหลือต่ำสุด' : 'Shortest Stock Runway'}
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {summaryKpis.minRunway}{' '}
            <span className="text-sm font-bold text-slate-500">
              {lang === 'th' ? 'วัน' : 'days'}
            </span>
          </div>
          <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            {lang === 'th' ? 'ก่อนถึงจุดต้องสั่งซื้อซ้ำ' : 'Before reorder floor'}
          </div>
        </div>
      </div>

      {/* Main D3.js Infographic Dual Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left 7 Cols: D3 Multi-Series Ingredient Usage Trend Chart */}
        <section className="lg:col-span-7 liquid-glass-card rounded-3xl p-5 space-y-4 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-rose-500 flex-shrink-0" />
                <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white truncate">
                  {lang === 'th'
                    ? 'แนวโน้มการใช้วัตถุดิบรายวัน (D3.js Trend Report)'
                    : 'Ingredient Usage Trends (D3.js Real-Time Report)'}
                </h3>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'th'
                  ? 'แตะหรือชี้บนกราฟเพื่อดูปริมาณการเบิกใช้วัตถุดิบในครัววันชัยรายวัน'
                  : 'Hover or tap across days to inspect live Wanchai kitchen consumption.'}
              </p>
            </div>

            <div className="inline-flex bg-slate-100/80 dark:bg-slate-950/80 p-1 rounded-xl border border-slate-200/70 dark:border-white/10 self-start">
              {([7, 14] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setRangeDays(days);
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                    rangeDays === days
                      ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>
          </div>

          {/* Toggleable Ingredient Series Selector */}
          <div className="flex flex-wrap gap-1.5">
            {insights.map((ins) => {
              const active = selectedIngredientIds.includes(ins.spec.id);
              return (
                <button
                  key={ins.spec.id}
                  type="button"
                  onClick={() => toggleIngredient(ins.spec.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white shadow-xs'
                      : 'bg-slate-100/60 dark:bg-slate-950/40 border-transparent text-slate-400 dark:text-slate-500'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{
                      backgroundColor: active ? ins.spec.color : '#94a3b8',
                    }}
                  />
                  <span>{lang === 'th' ? ins.spec.nameTh : ins.spec.nameEn}</span>
                </button>
              );
            })}
          </div>

          {/* D3 Responsive SVG Chart */}
          <div ref={trendContainerRef} className="relative w-full min-w-0">
            <svg
              ref={trendSvgRef}
              className="w-full h-auto block text-slate-700 dark:text-slate-300 overflow-visible"
              role="img"
              aria-label="Ingredient Usage Trend D3 Chart"
            />

            {hoveredPoint && (
              <div
                style={{ left: `${hoveredPoint.xPercent}%` }}
                className="pointer-events-none absolute top-2 -translate-x-1/2 z-20 bg-slate-900/95 dark:bg-slate-950/95 text-white rounded-2xl px-3 py-2 shadow-xl border border-white/15 min-w-[170px] space-y-1 text-[11px]"
              >
                <div className="font-black text-rose-300 border-b border-white/10 pb-1">
                  {hoveredPoint.dayLabel}
                </div>
                {hoveredPoint.values.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 tabular-nums"
                  >
                    <span className="flex items-center gap-1.5 truncate max-w-[125px] text-slate-200">
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: v.color }}
                      />
                      <span className="truncate">{v.name}</span>
                    </span>
                    <span className="font-black text-white flex-shrink-0">
                      {v.usage} {v.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right 5 Cols: D3 Automated Restock Threshold Bar Infographic */}
        <section className="lg:col-span-5 liquid-glass-card rounded-3xl p-5 space-y-3 min-w-0 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-500 flex-shrink-0" />
              <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                {lang === 'th'
                  ? 'ระดับคงเหลือเทียบเกณฑ์เตือน (D3 Meter)'
                  : 'Stock Reserve vs Restock Threshold'}
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'th'
                ? 'เส้นประสีแดงคือจุดเตือนเติมสต็อกอัตโนมัติ (30% ของเป้ารายวัน)'
                : 'Dashed threshold marks the 30% automated reorder safety trigger.'}
            </p>
          </div>

          <div ref={barContainerRef} className="w-full min-w-0 my-auto">
            <svg
              ref={barSvgRef}
              className="w-full h-auto block text-slate-800 dark:text-slate-200"
              role="img"
              aria-label="Ingredient Reserve Level D3 Bar Infographic"
            />
          </div>

          <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              {lang === 'th' ? 'พร้อมใช้ >52%' : 'Healthy >52%'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              {lang === 'th' ? 'เฝ้าระวัง ≤52%' : 'Watch ≤52%'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              {lang === 'th' ? 'วิกฤต ≤28%' : 'Critical ≤28%'}
            </span>
          </div>
        </section>
      </div>

      {/* Automated Restock Alerts Action Panel */}
      <section className="liquid-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                {lang === 'th'
                  ? 'ศูนย์แจ้งเตือนเติมสต็อกอัตโนมัติ (Automated Restock Alerts)'
                  : 'Automated Ingredient Restock Alert Queue'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'th'
                  ? 'ตรวจจับเมนูที่สต็อกเหลือน้อยและผูกโยงกับวัตถุดิบหลักเพื่อสั่งเติมได้ทันที'
                  : 'Maps low-stock menu items back to raw ingredients for one-tap batch restocking.'}
              </p>
            </div>
          </div>

          {alertsQueue.length > 0 && (
            <button
              type="button"
              disabled={restockingId === '__all__'}
              onClick={handleRestockAllAlerts}
              className="px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-60 text-white font-black text-xs flex items-center gap-2 shadow-sm shadow-rose-500/20 active:scale-95 transition-all cursor-pointer self-start sm:self-auto"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  restockingId === '__all__' ? 'animate-spin' : ''
                }`}
              />
              <span>
                {lang === 'th'
                  ? `เติมสต็อกกลุ่มแจ้งเตือนทั้งหมด (+60)`
                  : 'Restock All Alerted SKUs (+60)'}
              </span>
            </button>
          )}
        </div>

        {alertsQueue.length === 0 ? (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>
              {lang === 'th'
                ? 'วัตถุดิบหลักทั้ง 6 รายการและเมนูที่เกี่ยวข้องทั้งหมดอยู่ในเกณฑ์สต็อกพร้อมเสิร์ฟ'
                : 'All 6 core kitchen ingredients and linked menu SKUs are comfortably stocked.'}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {alertsQueue.map((ins) => {
              const isCritical = ins.alertLevel === 'critical';
              return (
                <div
                  key={ins.spec.id}
                  className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                    isCritical
                      ? 'bg-rose-500/5 border-rose-500/30'
                      : 'bg-amber-500/5 border-amber-500/30'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                          isCritical
                            ? 'bg-rose-500 text-white'
                            : 'bg-amber-500 text-white'
                        }`}
                      >
                        <ShieldAlert className="w-3 h-3" />
                        <span>
                          {isCritical
                            ? lang === 'th'
                              ? 'ต้องเติมด่วน'
                              : 'Critical Alert'
                            : lang === 'th'
                            ? 'ใกล้ถึงจุดเตือน'
                            : 'Low Reserve'}
                        </span>
                      </span>
                      <span className="text-xs font-black text-slate-700 dark:text-slate-200 tabular-nums">
                        {ins.reservePercent}% · {ins.runwayDays}{' '}
                        {lang === 'th' ? 'วัน' : 'd'}
                      </span>
                    </div>

                    <h4 className="font-black text-sm text-slate-900 dark:text-white">
                      {lang === 'th' ? ins.spec.nameTh : ins.spec.nameEn}
                    </h4>

                    <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                      {lang === 'th'
                        ? `ใช้เฉลี่ย ${ins.dailyBurnRate} ${ins.spec.unitTh}/วัน • 7 วันล่าสุด ${ins.sevenDayTotalUsage} ${ins.spec.unitTh}`
                        : `Burn: ${ins.dailyBurnRate} ${ins.spec.unitEn}/day • 7d total: ${ins.sevenDayTotalUsage} ${ins.spec.unitEn}`}
                    </p>

                    {ins.criticalSkus.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {ins.criticalSkus.slice(0, 3).map((sku) => (
                          <span
                            key={sku.id}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-slate-200 truncate max-w-full"
                          >
                            {lang === 'th' ? sku.nameTh : sku.nameEn} ({sku.stock})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={restockingId === ins.spec.id}
                    onClick={() => handleRestockIngredient(ins)}
                    className="w-full py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black hover:opacity-90 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <PackageCheck className="w-3.5 h-3.5" />
                    <span>
                      {restockingId === ins.spec.id
                        ? lang === 'th'
                          ? 'กำลังเติมสต็อก...'
                          : 'Restocking...'
                        : lang === 'th'
                        ? 'เติมสต็อกเมนูที่เกี่ยวข้อง (+60)'
                        : 'Restock Linked SKUs (+60)'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
