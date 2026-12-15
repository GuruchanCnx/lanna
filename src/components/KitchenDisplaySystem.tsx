import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChefHat,
  Clock,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Pause,
  Play,
  Flame,
  Bell,
  Volume2,
  VolumeX,
  MessageSquare,
  Coffee,
} from 'lucide-react';
import { Order } from '../lib/types';
import { Language } from '../lib/translations';
import { getStoreSettings } from '../lib/storeSettings';
import { triggerHaptic } from '../lib/haptics';
import {
  isKdsBellEnabled,
  setKdsBellEnabled,
  playKitchenOrderBell,
  playOrderReadyChime,
} from '../lib/audioNotification';
import { formatSelectedToppings } from '../lib/toppings';

interface KitchenDisplaySystemProps {
  orders: Order[];
  lang: Language;
  onAdvanceStatus: (orderId: string, status: Order['status']) => Promise<void> | void;
  onRefreshOrders: () => Promise<void> | void;
  onCancelAndRestore?: (orderId: string) => Promise<void> | void;
}

type KdsStageFilter = 'active' | 'pending' | 'preparing' | 'ready' | 'completed';

const NEXT_STATUS: Record<Order['status'], Order['status'] | null> = {
  pending: 'preparing',
  preparing: 'ready',
  ready: 'completed',
  completed: null,
};

const PREV_STATUS: Record<Order['status'], Order['status'] | null> = {
  pending: null,
  preparing: 'pending',
  ready: 'preparing',
  completed: 'ready',
};

function formatElapsed(ms: number): string {
  const safeSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const KitchenDisplaySystem: React.FC<KitchenDisplaySystemProps> = ({
  orders,
  lang,
  onAdvanceStatus,
  onRefreshOrders,
  onCancelAndRestore,
}) => {
  const [stageFilter, setStageFilter] = useState<KdsStageFilter>('active');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lastSyncedAt, setLastSyncedAt] = useState(() => new Date());
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [targetWaitMinutes, setTargetWaitMinutes] = useState(
    () => getStoreSettings().fulfillment?.averageWaitMinutes || 15
  );
  const [kdsBellEnabled, setKdsBellState] = useState<boolean>(() => isKdsBellEnabled());
  const kdsBellEnabledRef = useRef(kdsBellEnabled);

  const knownOrderIdsRef = useRef<Set<string> | null>(null);
  const [recentOrderIds, setRecentOrderIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    kdsBellEnabledRef.current = kdsBellEnabled;
  }, [kdsBellEnabled]);

  // Sync fulfillment target setting
  useEffect(() => {
    const syncSettings = () => {
      setTargetWaitMinutes(getStoreSettings().fulfillment?.averageWaitMinutes || 15);
    };
    window.addEventListener('store-settings-updated', syncSettings);
    return () => window.removeEventListener('store-settings-updated', syncSettings);
  }, []);

  // 1s live elapsed clock for active kitchen tickets
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Real-time 3-second auto-refresh polling loop (visibility-aware)
  useEffect(() => {
    if (!autoRefresh) return;
    const pollId = window.setInterval(async () => {
      if (document.visibilityState === 'hidden') return;
      await onRefreshOrders();
      setLastSyncedAt(new Date());
    }, 3000);
    const onVisible = async () => {
      if (document.visibilityState === 'visible') {
        await onRefreshOrders();
        setLastSyncedAt(new Date());
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(pollId);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [autoRefresh, onRefreshOrders]);

  // Instant update timestamp when fs-data-updated fires
  useEffect(() => {
    const handleSync = () => setLastSyncedAt(new Date());
    window.addEventListener('fs-data-updated', handleSync);
    return () => window.removeEventListener('fs-data-updated', handleSync);
  }, []);

  // Detect newly arrived pending orders and alert the kitchen station
  useEffect(() => {
    const currentIds = new Set(orders.map((o) => o.id));
    if (knownOrderIdsRef.current === null) {
      knownOrderIdsRef.current = currentIds;
      return;
    }

    const newlyAddedPending = orders.filter(
      (o) => !knownOrderIdsRef.current!.has(o.id) && o.status === 'pending'
    );
    knownOrderIdsRef.current = currentIds;

    if (newlyAddedPending.length > 0) {
      triggerHaptic('medium');
      if (kdsBellEnabledRef.current) {
        playKitchenOrderBell();
      }
      setRecentOrderIds((prev) => {
        const next = new Set(prev);
        newlyAddedPending.forEach((o) => next.add(o.id));
        return next;
      });
      const clearTimer = window.setTimeout(() => {
        setRecentOrderIds((prev) => {
          const next = new Set(prev);
          newlyAddedPending.forEach((o) => next.delete(o.id));
          return next;
        });
      }, 6000);
      return () => window.clearTimeout(clearTimer);
    }
  }, [orders]);

  const counts = useMemo(() => {
    let pending = 0;
    let preparing = 0;
    let ready = 0;
    let completed = 0;
    let queuedDoughPieces = 0;
    let queuedBeverageCups = 0;

    orders.forEach((o) => {
      if (o.status === 'pending') pending += 1;
      else if (o.status === 'preparing') preparing += 1;
      else if (o.status === 'ready') ready += 1;
      else completed += 1;

      if (o.status === 'pending' || o.status === 'preparing') {
        (o.items || []).forEach((it) => {
          const qty = Math.max(1, it.quantity || 1);
          if (it.productId.startsWith('snack-') || it.productId.startsWith('toast-')) {
            queuedDoughPieces += qty;
          } else if (
            it.productId.startsWith('soymilk-') ||
            it.productId.startsWith('milk-') ||
            it.productId.startsWith('drink-') ||
            it.productId.startsWith('ginger-')
          ) {
            queuedBeverageCups += qty;
          }
        });
      }
    });

    return {
      pending,
      preparing,
      ready,
      completed,
      active: pending + preparing + ready,
      queuedDoughPieces,
      queuedBeverageCups,
    };
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const filtered = orders.filter((o) => {
      if (stageFilter === 'active') return o.status !== 'completed';
      return o.status === stageFilter;
    });

    const stagePriority: Record<Order['status'], number> = {
      pending: 0,
      preparing: 1,
      ready: 2,
      completed: 3,
    };

    return [...filtered].sort((a, b) => {
      if (stageFilter === 'completed') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      const pDiff = stagePriority[a.status] - stagePriority[b.status];
      if (pDiff !== 0) return pDiff;
      // Oldest active orders first (FIFO kitchen queue)
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
  }, [orders, stageFilter]);

  const handleToggleKdsBell = () => {
    const next = !kdsBellEnabled;
    setKdsBellState(next);
    setKdsBellEnabled(next);
    triggerHaptic('light');
    if (next) {
      playKitchenOrderBell(true);
    }
  };

  const handleTestKdsBell = () => {
    triggerHaptic('medium');
    playKitchenOrderBell(true);
  };

  const handleManualRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    triggerHaptic('light');
    await onRefreshOrders();
    setLastSyncedAt(new Date());
    window.setTimeout(() => setRefreshing(false), 300);
  };

  const handleOneTapTransition = async (order: Order, nextStatus: Order['status']) => {
    if (busyOrderId) return;
    setBusyOrderId(order.id);
    setConfirmCancelId(null);
    triggerHaptic(nextStatus === 'ready' ? 'success' : 'medium');
    if (nextStatus === 'ready') {
      playOrderReadyChime();
    }
    try {
      await onAdvanceStatus(order.id, nextStatus);
      setLastSyncedAt(new Date());
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleConfirmCancel = async (orderId: string) => {
    if (!onCancelAndRestore || busyOrderId) return;
    setBusyOrderId(orderId);
    try {
      await onCancelAndRestore(orderId);
      setConfirmCancelId(null);
      setLastSyncedAt(new Date());
    } finally {
      setBusyOrderId(null);
    }
  };

  const getStatusMeta = (status: Order['status']) => {
    switch (status) {
      case 'pending':
        return {
          labelTh: 'ออเดอร์ใหม่',
          labelEn: 'NEW TICKET',
          nextLabelTh: 'เริ่มทำอาหาร',
          nextLabelEn: 'Start Cooking',
          cardTone:
            'border-sky-300/80 dark:border-sky-800/70 bg-white dark:bg-slate-900',
          statusTextTone: 'text-sky-600 dark:text-sky-400',
          btnTone:
            'bg-sky-600 hover:bg-sky-700 text-white shadow-sm shadow-sky-600/20',
        };
      case 'preparing':
        return {
          labelTh: 'กำลังปรุง / ทอด',
          labelEn: 'COOKING',
          nextLabelTh: 'พร้อมเสิร์ฟ / รอรับ',
          nextLabelEn: 'Mark Ready',
          cardTone:
            'border-amber-300/80 dark:border-amber-800/70 bg-white dark:bg-slate-900',
          statusTextTone: 'text-amber-600 dark:text-amber-400',
          btnTone:
            'bg-amber-600 hover:bg-amber-700 text-white shadow-sm shadow-amber-600/20',
        };
      case 'ready':
        return {
          labelTh: 'พร้อมรับหน้าร้าน',
          labelEn: 'READY FOR PICKUP',
          nextLabelTh: 'ส่งมอบลูกค้าแล้ว',
          nextLabelEn: 'Complete Handover',
          cardTone:
            'border-emerald-300/80 dark:border-emerald-800/70 bg-white dark:bg-slate-900',
          statusTextTone: 'text-emerald-600 dark:text-emerald-400',
          btnTone:
            'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20',
        };
      case 'completed':
        return {
          labelTh: 'เสร็จสมบูรณ์',
          labelEn: 'COMPLETED',
          nextLabelTh: '',
          nextLabelEn: '',
          cardTone:
            'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 opacity-85',
          statusTextTone: 'text-slate-500 dark:text-slate-400',
          btnTone: '',
        };
    }
  };

  return (
    <div className="space-y-5">
      {/* KDS Top Command Strip */}
      <div className="liquid-glass-card rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-500 shrink-0">
            <ChefHat className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              {lang === 'th'
                ? 'จอแสดงผลห้องครัวเรียลไทม์ (Kitchen Display System)'
                : 'Real-Time Kitchen Display System (KDS)'}
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              <span>
                {autoRefresh
                  ? lang === 'th'
                    ? 'ซิงค์อัตโนมัติทุก 3 วินาที'
                    : 'Auto-refresh: Every 3s'
                  : lang === 'th'
                  ? 'หยุดซิงค์อัตโนมัติชั่วคราว'
                  : 'Auto-refresh: Paused'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {lang === 'th' ? 'อัปเดตล่าสุด' : 'Synced'}:{' '}
                <strong className="font-mono text-slate-700 dark:text-slate-200">
                  {lastSyncedAt.toLocaleTimeString()}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {lang === 'th' ? 'เวลาทำเป้าหมาย' : 'Target prep'}:{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {targetWaitMinutes}m
                </strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Optional Audible Kitchen Bell Chime Toggle */}
          <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 p-0.5">
            <button
              type="button"
              onClick={handleToggleKdsBell}
              aria-pressed={kdsBellEnabled}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                kdsBellEnabled
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title={
                lang === 'th'
                  ? 'เปิด/ปิดเสียงกระดิ่งแจ้งเตือนเมื่อมีออเดอร์ใหม่'
                  : 'Toggle audible bell chime when a new order arrives'
              }
            >
              {kdsBellEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span>
                {kdsBellEnabled
                  ? lang === 'th'
                    ? 'กระดิ่งครัว: เปิด'
                    : 'Bell: On'
                  : lang === 'th'
                  ? 'กระดิ่งครัว: ปิด'
                  : 'Bell: Muted'}
              </span>
            </button>
            {kdsBellEnabled && (
              <button
                type="button"
                onClick={handleTestKdsBell}
                className="min-h-[38px] px-2.5 py-1.5 text-[11px] font-black text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                title={lang === 'th' ? 'ทดสอบเสียงกระดิ่งครัว' : 'Test kitchen bell chime'}
              >
                {lang === 'th' ? 'กดกริ่ง' : 'Ring'}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setAutoRefresh((prev) => !prev);
            }}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              autoRefresh
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {autoRefresh ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>
              {autoRefresh
                ? lang === 'th'
                  ? 'ซิงค์อัตโนมัติ: เปิด'
                  : 'Live Sync: On'
                : lang === 'th'
                ? 'ซิงค์อัตโนมัติ: หยุด'
                : 'Live Sync: Paused'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleManualRefresh}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black flex items-center gap-1.5 hover:opacity-90 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{lang === 'th' ? 'รีเฟรชทันที' : 'Refresh Now'}</span>
          </button>
        </div>
      </div>

      {/* Kitchen Queue Metrics & Active Batch Demand */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="liquid-glass-card rounded-2xl p-4">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {lang === 'th' ? 'ออเดอร์ใหม่ (รอทำ)' : 'New Incoming'}
          </span>
          <div className="text-2xl font-black text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
            {counts.pending}
          </div>
        </div>

        <div className="liquid-glass-card rounded-2xl p-4">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {lang === 'th' ? 'กำลังปรุงหน้าเตา' : 'Cooking Now'}
          </span>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            {counts.preparing}
          </div>
        </div>

        <div className="liquid-glass-card rounded-2xl p-4">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {lang === 'th' ? 'พร้อมรับหน้าร้าน' : 'Ready for Pickup'}
          </span>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {counts.ready}
          </div>
        </div>

        <div className="liquid-glass-card rounded-2xl p-4">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span className="truncate">
              {lang === 'th' ? 'ยอดรอทำในคิวรวม' : 'Queued Batch Load'}
            </span>
          </span>
          <div className="text-sm font-black text-slate-900 dark:text-white mt-2 flex items-center gap-2 tabular-nums">
            <span>
              {counts.queuedDoughPieces} {lang === 'th' ? 'ขนม' : 'pastries'}
            </span>
            <span className="text-slate-400" aria-hidden="true">
              ·
            </span>
            <span>
              {counts.queuedBeverageCups} {lang === 'th' ? 'แก้ว' : 'drinks'}
            </span>
          </div>
        </div>
      </div>

      {/* Stage Filter Segmented Bar */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100/90 dark:bg-slate-950/90 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 w-fit max-w-full overflow-x-auto">
        {(
          [
            {
              id: 'active' as const,
              labelTh: `คิวที่ต้องทำ (${counts.active})`,
              labelEn: `Active Queue (${counts.active})`,
            },
            {
              id: 'pending' as const,
              labelTh: `ใหม่ (${counts.pending})`,
              labelEn: `New (${counts.pending})`,
            },
            {
              id: 'preparing' as const,
              labelTh: `กำลังทำ (${counts.preparing})`,
              labelEn: `Cooking (${counts.preparing})`,
            },
            {
              id: 'ready' as const,
              labelTh: `พร้อมรับ (${counts.ready})`,
              labelEn: `Ready (${counts.ready})`,
            },
            {
              id: 'completed' as const,
              labelTh: `เสร็จแล้ว (${counts.completed})`,
              labelEn: `Completed (${counts.completed})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setStageFilter(tab.id);
            }}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              stageFilter === tab.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {lang === 'th' ? tab.labelTh : tab.labelEn}
          </button>
        ))}
      </div>

      {/* Kitchen Ticket Wall */}
      {visibleOrders.length === 0 ? (
        <div className="liquid-glass-card rounded-3xl p-10 text-center space-y-3">
          <div className="inline-flex p-3.5 rounded-2xl bg-emerald-500/10 text-emerald-500">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h4 className="text-base font-black text-slate-900 dark:text-white">
            {stageFilter === 'active'
              ? lang === 'th'
                ? 'ไม่มีคิวออเดอร์ค้างในครัวตอนนี้'
                : 'Kitchen queue is clear'
              : lang === 'th'
              ? 'ไม่มีรายการในหมวดสถานะนี้'
              : 'No tickets in this stage'}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {lang === 'th'
              ? 'เมื่อลูกค้าสั่งซื้อจากหน้าร้าน รายการจะเด้งขึ้นมาในจอนี้โดยอัตโนมัติทันที'
              : 'Incoming customer orders from checkout appear here automatically as live kitchen tickets.'}
          </p>
          <button
            type="button"
            onClick={handleManualRefresh}
            className="mt-2 min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{lang === 'th' ? 'ตรวจสอบออเดอร์ใหม่' : 'Check for Orders'}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {visibleOrders.map((order) => {
            const meta = getStatusMeta(order.status);
            const createdMs = new Date(order.createdAt).getTime();
            const elapsedMs = Number.isNaN(createdMs) ? 0 : Math.max(0, nowMs - createdMs);
            const elapsedMins = elapsedMs / 60000;
            const isOverdue =
              (order.status === 'pending' || order.status === 'preparing') &&
              elapsedMins >= targetWaitMinutes;
            const isApproaching =
              (order.status === 'pending' || order.status === 'preparing') &&
              !isOverdue &&
              elapsedMins >= targetWaitMinutes * 0.65;

            const nextStatus = NEXT_STATUS[order.status];
            const prevStatus = PREV_STATUS[order.status];
            const isNewArrival = recentOrderIds.has(order.id);
            const isBusy = busyOrderId === order.id;

            return (
              <article
                key={order.id}
                className={`rounded-3xl border p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-sm transition-all ${
                  isOverdue
                    ? 'border-rose-400 dark:border-rose-700 bg-rose-50/40 dark:bg-rose-950/20'
                    : meta.cardTone
                } ${isNewArrival ? 'ring-2 ring-sky-500/40' : ''}`}
              >
                <div className="space-y-3.5">
                  {/* Ticket Header */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/70 dark:border-slate-800">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono text-sm font-black text-slate-900 dark:text-white">
                          #{order.id}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className={`font-black tracking-wide ${meta.statusTextTone}`}>
                          {lang === 'th' ? meta.labelTh : meta.labelEn}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5 truncate tabular-nums">
                        <span className="truncate">{order.userEmail}</span>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0 font-bold text-slate-700 dark:text-slate-300">
                          {order.paymentMethod === 'promptpay' ? 'PromptPay' : 'Cash'} ฿{order.total}
                        </span>
                      </div>
                    </div>

                    {/* Live Ticket Elapsed Timer */}
                    <div
                      className={`text-right shrink-0 font-mono tabular-nums ${
                        order.status === 'completed'
                          ? 'text-slate-400'
                          : isOverdue
                          ? 'text-rose-600 dark:text-rose-400'
                          : isApproaching
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-end gap-1 text-sm font-black">
                        {isNewArrival ? (
                          <Bell className="w-3.5 h-3.5 text-sky-500" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span>{formatElapsed(elapsedMs)}</span>
                      </div>
                      <div className="text-[10px] font-sans font-semibold text-slate-400">
                        {Number.isNaN(createdMs)
                          ? '--:--'
                          : new Date(createdMs).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                      </div>
                    </div>
                  </div>

                  {/* Special Instructions Callout (hairline all-around border) */}
                  {order.specialInstructions && (
                    <div className="p-3 rounded-2xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 flex items-start gap-2 text-xs">
                      <MessageSquare className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="font-black text-amber-800 dark:text-amber-300 block text-[11px]">
                          {lang === 'th' ? 'หมายเหตุถึงครัว' : 'Kitchen Note'}
                        </span>
                        <p className="text-slate-800 dark:text-slate-200 font-semibold break-words mt-0.5">
                          {order.specialInstructions}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Line Items Checklist */}
                  <ul className="space-y-2 divide-y divide-slate-100 dark:divide-slate-800/70">
                    {(order.items || []).map((item, idx) => (
                      <li
                        key={`${order.id}-${item.productId}-${idx}`}
                        className="pt-2 first:pt-0 flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="font-mono font-black text-sm text-rose-600 dark:text-rose-400 tabular-nums shrink-0 min-w-[2.2rem]">
                            ×{item.quantity}
                          </span>
                          <div className="min-w-0">
                            <p className="font-extrabold text-sm text-slate-900 dark:text-white leading-snug">
                              {lang === 'th' ? item.nameTh : item.nameEn}
                            </p>
                            {(item.options || item.vesselDiscount) && (
                              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                                {item.options?.temperature && (
                                  <span>
                                    {item.options.temperature === 'hot'
                                      ? lang === 'th'
                                        ? 'ร้อน'
                                        : 'Hot'
                                      : lang === 'th'
                                      ? 'เย็น'
                                      : 'Iced'}
                                  </span>
                                )}
                                {item.options?.toppings === 'with' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-rose-600 dark:text-rose-400 font-bold">
                                      {(() => {
                                        const picked = formatSelectedToppings(
                                          item.options?.selectedToppings,
                                          lang,
                                          true
                                        );
                                        if (picked) {
                                          return lang === 'th'
                                            ? `ใส่เครื่อง: ${picked}`
                                            : `Toppings: ${picked}`;
                                        }
                                        return lang === 'th'
                                          ? 'ใส่เครื่องธัญพืช (+฿5)'
                                          : 'With Grains (+฿5)';
                                      })()}
                                    </span>
                                  </>
                                )}
                                {item.vesselDiscount && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                                      <Coffee className="w-3 h-3" />
                                      <span>
                                        {lang === 'th' ? 'ลูกค้าเตรียมภาชนะมาเอง' : 'BYO Vessel'}
                                      </span>
                                    </span>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* One-Tap Status Advancement Controls */}
                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                  {nextStatus && (
                    <div className="flex items-center gap-2">
                      {prevStatus && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOneTapTransition(order, prevStatus)}
                          title={lang === 'th' ? 'ย้อนกลับ 1 ขั้น' : 'Step back one stage'}
                          className="min-h-[44px] px-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs flex items-center justify-center cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleOneTapTransition(order, nextStatus)}
                        className={`min-h-[44px] flex-1 px-4 py-2.5 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60 whitespace-nowrap ${meta.btnTone}`}
                      >
                        <span>{lang === 'th' ? meta.nextLabelTh : meta.nextLabelEn}</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </button>
                    </div>
                  )}

                  {order.status === 'completed' && prevStatus && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleOneTapTransition(order, prevStatus)}
                      className="min-h-[40px] w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'th' ? 'ย้อนกลับเป็นสถานะพร้อมรับ' : 'Reopen as Ready'}
                      </span>
                    </button>
                  )}

                  {onCancelAndRestore &&
                    (order.status === 'pending' || order.status === 'preparing') && (
                      <div className="pt-1">
                        {confirmCancelId === order.id ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleConfirmCancel(order.id)}
                              className="min-h-[36px] flex-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black cursor-pointer whitespace-nowrap"
                            >
                              {lang === 'th' ? 'ยืนยันยกเลิก & คืนสต็อก' : 'Confirm Cancel & Restore'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            >
                              {lang === 'th' ? 'ไม่ยกเลิก' : 'Keep'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(order.id)}
                            className="w-full py-1 text-[11px] font-bold text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                          >
                            {lang === 'th' ? 'ยกเลิกออเดอร์ & คืนสต็อก' : 'Cancel & Restore Stock'}
                          </button>
                        )}
                      </div>
                    )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
