import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Clock, Flame, RefreshCw, Sunrise, Moon, Database } from 'lucide-react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { Order } from '../lib/types';
import { Language } from '../lib/translations';
import {
  firebaseAuth,
  firestoreDb,
  handleFirestoreError,
  OperationType,
} from '../lib/firebaseClient';
import { triggerHaptic } from '../lib/haptics';

interface AdminPeakHoursCardProps {
  orders: Order[];
  lang: Language;
  onOpenOrdersTab?: () => void;
}

type RangeMode = 'today' | '7days' | 'all';

interface HourlyBucket {
  hour: number;
  label: string;
  rangeLabel: string;
  orderCount: number;
  itemCount: number;
  revenueBaht: number;
}

const VERIFIED_ADMIN_EMAIL = 'banheruka@gmail.com';

function parseOrderTimestamp(createdAt: unknown): Date | null {
  if (!createdAt) return null;
  if (createdAt instanceof Date) {
    return isNaN(createdAt.getTime()) ? null : createdAt;
  }
  if (typeof createdAt === 'string' || typeof createdAt === 'number') {
    const parsed = new Date(createdAt);
    return isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof createdAt === 'object') {
    const maybeTs = createdAt as {
      toDate?: () => Date;
      seconds?: number;
      _seconds?: number;
    };
    if (typeof maybeTs.toDate === 'function') {
      const d = maybeTs.toDate();
      return isNaN(d.getTime()) ? null : d;
    }
    const sec =
      typeof maybeTs.seconds === 'number'
        ? maybeTs.seconds
        : typeof maybeTs._seconds === 'number'
        ? maybeTs._seconds
        : null;
    if (sec !== null) {
      const d = new Date(sec * 1000);
      return isNaN(d.getTime()) ? null : d;
    }
  }
  return null;
}

function normalizeTimestampToIso(raw: unknown): string {
  const parsed = parseOrderTimestamp(raw);
  return parsed ? parsed.toISOString() : new Date().toISOString();
}

export const AdminPeakHoursCard: React.FC<AdminPeakHoursCardProps> = ({
  orders,
  lang,
  onOpenOrdersTab,
}) => {
  const [rangeMode, setRangeMode] = useState<RangeMode>('today');
  const [firestoreOrders, setFirestoreOrders] = useState<Order[]>([]);
  const [syncingFirestore, setSyncingFirestore] = useState(false);
  const [firestoreSyncError, setFirestoreSyncError] = useState<string | null>(null);
  const [liveFirestoreSynced, setLiveFirestoreSynced] = useState(false);
  const [hoveredBucket, setHoveredBucket] = useState<{
    bucket: HourlyBucket;
    sharePct: number;
    xPct: number;
  } | null>(null);

  const chartWrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [chartWidth, setChartWidth] = useState<number>(640);

  const canQueryLiveFirestore = useCallback((): boolean => {
    const user = firebaseAuth.currentUser;
    return Boolean(
      user &&
        user.emailVerified &&
        user.email?.toLowerCase() === VERIFIED_ADMIN_EMAIL
    );
  }, []);

  const syncFirestoreOrders = useCallback(async () => {
    if (!canQueryLiveFirestore()) {
      setLiveFirestoreSynced(false);
      return;
    }
    setSyncingFirestore(true);
    setFirestoreSyncError(null);
    try {
      const q = query(collection(firestoreDb, 'orders'), limit(150));
      const snap = await getDocs(q);
      const docs: Order[] = snap.docs.map((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          userId: String(data.userId || ''),
          userEmail: String(data.userEmail || ''),
          items: Array.isArray(data.items) ? (data.items as Order['items']) : [],
          subtotal: Number(data.subtotal || 0),
          discount: Number(data.discount || 0),
          total: Number(data.total || 0),
          paymentMethod:
            data.paymentMethod === 'cash' ? 'cash' : 'promptpay',
          status:
            data.status === 'preparing' ||
            data.status === 'ready' ||
            data.status === 'completed'
              ? data.status
              : 'pending',
          createdAt: normalizeTimestampToIso(data.createdAt),
        };
      });
      setFirestoreOrders(docs);
      setLiveFirestoreSynced(true);
    } catch (err) {
      setLiveFirestoreSynced(false);
      try {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      } catch {
        setFirestoreSyncError(
          lang === 'th'
            ? 'ใช้ข้อมูลออเดอร์ท้องถิ่น (Firestore ต้องล็อกอินสิทธิ์เจ้าของร้านที่ยืนยันแล้ว)'
            : 'Showing local storefront timestamps (verified owner auth required for live Firestore sync).'
        );
      }
    } finally {
      setSyncingFirestore(false);
    }
  }, [canQueryLiveFirestore, lang]);

  useEffect(() => {
    void syncFirestoreOrders();
  }, [syncFirestoreOrders]);

  useEffect(() => {
    const updateWidth = () => {
      if (chartWrapRef.current) {
        const w = Math.floor(chartWrapRef.current.getBoundingClientRect().width);
        if (w > 180) setChartWidth(w);
      }
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    if (chartWrapRef.current) ro.observe(chartWrapRef.current);
    return () => ro.disconnect();
  }, []);

  // Merge local storefront orders + live Firestore orders uniquely by id
  const mergedOrders = useMemo(() => {
    const byId = new Map<string, Order>();
    orders.forEach((o) => {
      if (o?.id) byId.set(o.id, o);
    });
    firestoreOrders.forEach((o) => {
      if (o?.id) byId.set(o.id, o);
    });
    return Array.from(byId.values());
  }, [orders, firestoreOrders]);

  // Filter by selected timeframe and build 24-hour buckets
  const analytics = useMemo(() => {
    const now = new Date();
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth();
    const todayDate = now.getDate();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    const filtered: { order: Order; date: Date }[] = [];
    mergedOrders.forEach((order) => {
      const d = parseOrderTimestamp(order.createdAt);
      if (!d) return;
      if (rangeMode === 'today') {
        if (
          d.getFullYear() === todayYear &&
          d.getMonth() === todayMonth &&
          d.getDate() === todayDate
        ) {
          filtered.push({ order, date: d });
        }
      } else if (rangeMode === '7days') {
        const diff = now.getTime() - d.getTime();
        if (diff >= -60_000 && diff <= sevenDaysMs) {
          filtered.push({ order, date: d });
        }
      } else {
        filtered.push({ order, date: d });
      }
    });

    const buckets: HourlyBucket[] = Array.from({ length: 24 }, (_, hour) => {
      const startStr = `${String(hour).padStart(2, '0')}:00`;
      const endStr = `${String((hour + 1) % 24).padStart(2, '0')}:00`;
      return {
        hour,
        label: String(hour).padStart(2, '0'),
        rangeLabel: `${startStr}–${endStr}`,
        orderCount: 0,
        itemCount: 0,
        revenueBaht: 0,
      };
    });

    let morningOrders = 0;
    let eveningOrders = 0;
    let totalRevenue = 0;

    filtered.forEach(({ order, date }) => {
      const h = date.getHours();
      const bucket = buckets[h];
      if (!bucket) return;
      bucket.orderCount += 1;
      bucket.revenueBaht += Math.max(0, Number(order.total || 0));
      bucket.itemCount += (order.items || []).reduce(
        (sum, it) => sum + Math.max(1, Number(it.quantity || 1)),
        0
      );
      totalRevenue += Math.max(0, Number(order.total || 0));
      if (h >= 6 && h < 12) morningOrders += 1;
      if (h >= 16 && h < 23) eveningOrders += 1;
    });

    const maxCount = Math.max(0, ...buckets.map((b) => b.orderCount));
    const peakBuckets =
      maxCount > 0 ? buckets.filter((b) => b.orderCount === maxCount) : [];
    const primaryPeak = peakBuckets[0] || null;

    return {
      buckets,
      totalOrders: filtered.length,
      totalRevenue,
      maxCount,
      peakBuckets,
      primaryPeak,
      morningOrders,
      eveningOrders,
    };
  }, [mergedOrders, rangeMode]);

  // Render D3.js Hourly Distribution Bar Chart
  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const width = Math.max(280, chartWidth);
    const height = width < 480 ? 205 : 230;
    const margin = { top: 24, right: 12, bottom: 28, left: 30 };
    const innerW = Math.max(120, width - margin.left - margin.right);
    const innerH = Math.max(80, height - margin.top - margin.bottom);

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', '100%')
      .attr('height', height);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3
      .scaleBand<number>()
      .domain(analytics.buckets.map((b) => b.hour))
      .range([0, innerW])
      .padding(0.24);

    const yMax = Math.max(2, d3.max(analytics.buckets, (b) => b.orderCount) || 2);
    const y = d3.scaleLinear().domain([0, yMax]).nice(4).range([innerH, 0]);

    // Subtle shift bands (Morning 06-11 and Evening 16-22)
    const morningStart = x(6);
    const morningEnd = x(10);
    if (morningStart !== undefined && morningEnd !== undefined) {
      g.append('rect')
        .attr('x', morningStart - 2)
        .attr('y', 0)
        .attr('width', morningEnd + x.bandwidth() - morningStart + 4)
        .attr('height', innerH)
        .attr('rx', 6)
        .attr('fill', 'rgba(245, 158, 11, 0.08)');
    }

    const eveningStart = x(16);
    const eveningEnd = x(21);
    if (eveningStart !== undefined && eveningEnd !== undefined) {
      g.append('rect')
        .attr('x', eveningStart - 2)
        .attr('y', 0)
        .attr('width', eveningEnd + x.bandwidth() - eveningStart + 4)
        .attr('height', innerH)
        .attr('rx', 6)
        .attr('fill', 'rgba(14, 165, 233, 0.08)');
    }

    // Horizontal dashed gridlines
    const ticks = y.ticks(Math.min(4, yMax));
    g.selectAll('.grid-line')
      .data(ticks)
      .enter()
      .append('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', (d) => y(d))
      .attr('y2', (d) => y(d))
      .attr('stroke', 'currentColor')
      .attr('stroke-opacity', 0.09)
      .attr('stroke-dasharray', '3 3');

    // Left Y-axis labels
    const yAxis = d3
      .axisLeft(y)
      .ticks(Math.min(4, yMax))
      .tickFormat((d) => String(Math.round(Number(d))));
    const yAxisGroup = g.append('g').call(yAxis);
    yAxisGroup.select('.domain').remove();
    yAxisGroup.selectAll('.tick line').remove();
    yAxisGroup
      .selectAll('text')
      .attr('fill', 'currentColor')
      .attr('opacity', 0.55)
      .attr('font-size', '10px')
      .attr('font-weight', '700')
      .style('font-variant-numeric', 'tabular-nums');

    // Bottom X-axis labels (show every 3 hours on mobile, every 2 hours on wider screens)
    const step = width < 480 ? 3 : 2;
    const xAxis = d3
      .axisBottom(x)
      .tickValues(analytics.buckets.filter((b) => b.hour % step === 0).map((b) => b.hour))
      .tickFormat((h) => `${String(h).padStart(2, '0')}h`);
    const xAxisGroup = g
      .append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(xAxis);
    xAxisGroup.select('.domain').attr('stroke', 'currentColor').attr('stroke-opacity', 0.14);
    xAxisGroup.selectAll('.tick line').remove();
    xAxisGroup
      .selectAll('text')
      .attr('fill', 'currentColor')
      .attr('opacity', 0.65)
      .attr('font-size', '10px')
      .attr('font-weight', '700')
      .style('font-variant-numeric', 'tabular-nums');

    // Bars
    const isPeakHour = (bucket: HourlyBucket) =>
      analytics.maxCount > 0 && bucket.orderCount === analytics.maxCount;

    const bars = g
      .selectAll('.hour-bar')
      .data(analytics.buckets)
      .enter()
      .append('rect')
      .attr('class', 'hour-bar')
      .attr('x', (b) => x(b.hour) ?? 0)
      .attr('width', x.bandwidth())
      .attr('rx', Math.min(5, Math.max(2, x.bandwidth() / 3)))
      .attr('y', innerH)
      .attr('height', 0)
      .attr('fill', (b) => {
        if (b.orderCount === 0) return 'rgba(148, 163, 184, 0.22)';
        if (isPeakHour(b)) return '#f43f5e';
        if (b.hour >= 6 && b.hour <= 11) return '#f59e0b';
        return '#0ea5e9';
      })
      .attr('opacity', (b) => (b.orderCount === 0 ? 0.55 : 0.92))
      .style('cursor', 'pointer');

    bars
      .transition()
      .duration(480)
      .ease(d3.easeCubicOut)
      .attr('y', (b) => (b.orderCount === 0 ? innerH - 3 : y(b.orderCount)))
      .attr('height', (b) =>
        b.orderCount === 0 ? 3 : Math.max(4, innerH - y(b.orderCount))
      );

    // Peak markers above peak hour bar(s)
    analytics.peakBuckets.forEach((peak) => {
      const px = (x(peak.hour) ?? 0) + x.bandwidth() / 2;
      const py = Math.max(10, y(peak.orderCount) - 8);
      g.append('text')
        .attr('x', px)
        .attr('y', py)
        .attr('text-anchor', 'middle')
        .attr('fill', '#f43f5e')
        .attr('font-size', '10px')
        .attr('font-weight', '900')
        .text(`${peak.orderCount}`);
    });

    // Transparent hover/touch columns for snappy tooltip feedback
    g.selectAll('.hour-hitbox')
      .data(analytics.buckets)
      .enter()
      .append('rect')
      .attr('x', (b) => x(b.hour) ?? 0)
      .attr('y', 0)
      .attr('width', x.bandwidth())
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .style('cursor', 'pointer')
      .on('mouseenter touchstart', (_event, b) => {
        const center = (x(b.hour) ?? 0) + x.bandwidth() / 2 + margin.left;
        const sharePct =
          analytics.totalOrders > 0
            ? Math.round((b.orderCount / analytics.totalOrders) * 100)
            : 0;
        setHoveredBucket({
          bucket: b,
          sharePct,
          xPct: Math.max(10, Math.min(90, (center / width) * 100)),
        });
      })
      .on('mouseleave', () => setHoveredBucket(null));
  }, [analytics, chartWidth]);

  const peakWindowLabel = useMemo(() => {
    if (!analytics.primaryPeak) {
      return lang === 'th' ? 'ยังไม่มีออเดอร์ในช่วงนี้' : 'No orders in window';
    }
    if (analytics.peakBuckets.length > 1) {
      const labels = analytics.peakBuckets.slice(0, 2).map((b) => b.rangeLabel);
      return labels.join(', ');
    }
    return analytics.primaryPeak.rangeLabel;
  }, [analytics, lang]);

  return (
    <section
      aria-label={lang === 'th' ? 'ชั่วโมงขายดีประจำวัน (D3.js)' : "Today's Peak Ordering Hours"}
      className="liquid-glass-card rounded-3xl p-5 space-y-4 border border-slate-200/70 dark:border-white/10"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-2xl bg-rose-500/12 text-rose-500 flex-shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white tracking-tight">
                {lang === 'th'
                  ? 'ชั่วโมงสั่งซื้อสูงสุดวันนี้ (Peak Ordering Hours)'
                  : "Today's Peak Ordering Hours (D3.js)"}
              </h3>
              <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                <Database className="w-3 h-3 text-emerald-500" />
                <span>
                  {liveFirestoreSynced
                    ? lang === 'th'
                      ? 'ซิงค์ Firestore แล้ว'
                      : 'Firestore Live'
                    : lang === 'th'
                    ? 'ข้อมูลคำสั่งซื้อเรียลไทม์'
                    : 'Live Timestamp Analytics'}
                </span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {lang === 'th'
                ? `วิเคราะห์เวลาสั่งซื้อ (${analytics.totalOrders} ออเดอร์ · ยอดรวม ฿${analytics.totalRevenue.toLocaleString()}) เพื่อวางแผนรอบทอดปาท่องโก๋และต้มน้ำเต้าหู้`
                : `Aggregated from ${analytics.totalOrders} order timestamps (฿${analytics.totalRevenue.toLocaleString()} total) to align fresh batch prep.`}
            </p>
          </div>
        </div>

        {/* Range Switcher & Sync Button */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/60 dark:border-slate-800 gap-1">
            {(
              [
                { id: 'today', th: 'วันนี้', en: 'Today' },
                { id: '7days', th: '7 วัน', en: '7 Days' },
                { id: 'all', th: 'ทั้งหมด', en: 'All Time' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setRangeMode(opt.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                  rangeMode === opt.id
                    ? 'bg-rose-500 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'th' ? opt.th : opt.en}
              </button>
            ))}
          </div>

          {canQueryLiveFirestore() && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                void syncFirestoreOrders();
              }}
              disabled={syncingFirestore}
              className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-black flex items-center gap-1.5 hover:opacity-90 active:scale-95 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingFirestore ? 'animate-spin' : ''}`} />
              <span>{lang === 'th' ? 'ซิงค์ Firestore' : 'Sync Firestore'}</span>
            </button>
          )}

          {onOpenOrdersTab && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onOpenOrdersTab();
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors cursor-pointer"
            >
              {lang === 'th' ? 'ดูคิวออเดอร์' : 'View Orders'}
            </button>
          )}
        </div>
      </div>

      {firestoreSyncError && (
        <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
          {firestoreSyncError}
        </p>
      )}

      {/* Key Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-2xl bg-rose-500/8 border border-rose-500/20 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
              {lang === 'th' ? 'ช่วงเวลาพีคที่สุด' : 'Peak Ordering Window'}
            </span>
            <span className="font-mono text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5 block">
              {peakWindowLabel}
            </span>
            {analytics.primaryPeak && (
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                {analytics.primaryPeak.orderCount}{' '}
                {lang === 'th' ? 'ออเดอร์' : 'orders'} · ฿
                {analytics.primaryPeak.revenueBaht.toLocaleString()}
              </span>
            )}
          </div>
          <Flame className="w-6 h-6 text-rose-500 flex-shrink-0" />
        </div>

        <div className="p-3.5 rounded-2xl bg-amber-500/8 border border-amber-500/20 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 block">
              {lang === 'th' ? 'รอบเช้า (06:00–11:59)' : 'Morning Rush (06:00–11:59)'}
            </span>
            <span className="font-mono text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5 block">
              {analytics.morningOrders} {lang === 'th' ? 'บิล' : 'orders'}
            </span>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
              {analytics.totalOrders > 0
                ? `${Math.round((analytics.morningOrders / analytics.totalOrders) * 100)}%`
                : '0%'}{' '}
              {lang === 'th' ? 'ของยอดช่วงนี้' : 'of window'}
            </span>
          </div>
          <Sunrise className="w-6 h-6 text-amber-500 flex-shrink-0" />
        </div>

        <div className="p-3.5 rounded-2xl bg-sky-500/8 border border-sky-500/20 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400 block">
              {lang === 'th' ? 'รอบเย็น (16:00–22:59)' : 'Evening Rush (16:00–22:59)'}
            </span>
            <span className="font-mono text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5 block">
              {analytics.eveningOrders} {lang === 'th' ? 'บิล' : 'orders'}
            </span>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
              {analytics.totalOrders > 0
                ? `${Math.round((analytics.eveningOrders / analytics.totalOrders) * 100)}%`
                : '0%'}{' '}
              {lang === 'th' ? 'ของยอดช่วงนี้' : 'of window'}
            </span>
          </div>
          <Moon className="w-6 h-6 text-sky-500 flex-shrink-0" />
        </div>
      </div>

      {/* Responsive D3 Hourly Chart */}
      <div
        ref={chartWrapRef}
        className="relative w-full rounded-2xl bg-white/75 dark:bg-slate-950/70 border border-slate-200/60 dark:border-white/10 p-3 text-slate-700 dark:text-slate-300"
      >
        {hoveredBucket && (
          <div
            style={{ left: `${hoveredBucket.xPct}%` }}
            className="pointer-events-none absolute -top-2 -translate-x-1/2 -translate-y-full z-20 px-3 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xl text-[11px] font-bold whitespace-nowrap tabular-nums"
          >
            <div className="font-black text-rose-400 dark:text-rose-600">
              {hoveredBucket.bucket.rangeLabel}
            </div>
            <div>
              {hoveredBucket.bucket.orderCount}{' '}
              {lang === 'th' ? 'ออเดอร์' : 'orders'} ·{' '}
              {hoveredBucket.bucket.itemCount}{' '}
              {lang === 'th' ? 'ชิ้น' : 'items'} · ฿
              {hoveredBucket.bucket.revenueBaht.toLocaleString()} (
              {hoveredBucket.sharePct}%)
            </div>
          </div>
        )}

        <svg
          ref={svgRef}
          role="img"
          aria-label={
            lang === 'th'
              ? 'กราฟแท่งแสดงจำนวนออเดอร์รายชั่วโมงตลอด 24 ชั่วโมง'
              : 'Hourly order distribution D3 bar chart across 24 hours'
          }
          className="w-full overflow-visible select-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/50 dark:border-white/10 text-[10px] font-bold text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" />
              <span>{lang === 'th' ? 'ชั่วโมงพีคสูงสุด' : 'Peak Hour'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
              <span>{lang === 'th' ? 'ช่วงเช้าร้านเปิด (06–11)' : 'Morning Shift (06–11)'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 inline-block" />
              <span>{lang === 'th' ? 'ช่วงบ่าย/เย็น (16–22)' : 'Afternoon / Evening'}</span>
            </span>
          </div>
          <span className="tabular-nums">
            {lang === 'th' ? 'แตะ/ชี้ที่แท่งเพื่อดูรายละเอียด' : 'Hover or tap bars for details'}
          </span>
        </div>
      </div>
    </section>
  );
};
