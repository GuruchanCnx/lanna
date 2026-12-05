import React, { useState, useEffect, useMemo } from 'react';
import {
  MapPin,
  Navigation,
  Flame,
  Clock,
  PackageCheck,
  Store,
  LocateFixed,
  Compass,
  ExternalLink,
} from 'lucide-react';
import { Language } from '../lib/translations';
import { Order } from '../lib/types';
import { getStoreSettings, ShopLocationSettings } from '../lib/storeSettings';
import { triggerHaptic } from '../lib/haptics';

interface OrderTrackingMapProps {
  order: Order;
  lang: Language;
  prepProgressPercent: number;
  remainingMinutesCeil?: number;
}

type MapMode = 'kitchen' | 'location';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export const OrderTrackingMap: React.FC<OrderTrackingMapProps> = ({
  order,
  lang,
  prepProgressPercent,
  remainingMinutesCeil,
}) => {
  const [mode, setMode] = useState<MapMode>('kitchen');
  const [location, setLocation] = useState<ShopLocationSettings>(
    () => getStoreSettings().location
  );
  const [userCoords, setUserCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [geoState, setGeoState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [geoErrorMsg, setGeoErrorMsg] = useState<string>('');

  useEffect(() => {
    const sync = () => setLocation(getStoreSettings().location);
    window.addEventListener('store-settings-updated', sync);
    return () => window.removeEventListener('store-settings-updated', sync);
  }, []);

  const currentStatus = order.status || 'pending';

  // Detect item stations in kitchen
  const kitchenFocus = useMemo(() => {
    const itemText = (order.items || [])
      .map((i) => `${i.nameTh} ${i.nameEn}`.toLowerCase())
      .join(' ');
    const hasFried =
      itemText.includes('ปาท่องโก๋') ||
      itemText.includes('patongko') ||
      itemText.includes('toast') ||
      itemText.includes('ปัง');
    const hasBeverage =
      itemText.includes('เต้าหู้') ||
      itemText.includes('soy') ||
      itemText.includes('นม') ||
      itemText.includes('ขิง') ||
      itemText.includes('milk') ||
      itemText.includes('ginger');

    if (hasFried && hasBeverage) {
      return {
        stationTh: 'เตาทอดสะบัดน้ำมัน 185°C + หม้อต้มน้ำเต้าหู้ทองเหลือง',
        stationEn: '185°C Spun-Oil Fryer & Brass Soy Cauldron',
      };
    }
    if (hasFried) {
      return {
        stationTh: 'สเตชันเตาทอดปาท่องโก๋สะบัดน้ำมัน 185°C',
        stationEn: '185°C Zero-Grease Spun Fryer Station',
      };
    }
    return {
      stationTh: 'สเตชันหม้อต้มน้ำเต้าหู้ทองเหลืองสดใหม่',
      stationEn: 'Fresh Brass Soymilk & Ginger Cauldron',
    };
  }, [order.items]);

  // Compute live beacon position along 4 kitchen stations (12% -> 37% -> 63% -> 88%)
  const markerPercent = useMemo(() => {
    if (currentStatus === 'completed') return 88;
    if (currentStatus === 'ready') return 64;
    if (currentStatus === 'preparing') {
      const clamped = Math.min(98, Math.max(0, prepProgressPercent));
      return Math.round(35 + (clamped / 100) * 25);
    }
    // pending
    return 14;
  }, [currentStatus, prepProgressPercent]);

  const activeStationIndex =
    currentStatus === 'completed'
      ? 3
      : currentStatus === 'ready'
      ? 2
      : currentStatus === 'preparing'
      ? 1
      : 0;

  const stations = [
    {
      key: 'queue',
      xPct: 12,
      icon: Clock,
      labelTh: '1. รับคิว',
      labelEn: '1. Queue',
      subTh: 'ตรวจบิล',
      subEn: 'Ticket In',
    },
    {
      key: 'kitchen',
      xPct: 38,
      icon: Flame,
      labelTh: '2. ครัวปรุงสด',
      labelEn: '2. Prep',
      subTh: 'ต้ม & ทอด',
      subEn: 'Cook Zone',
    },
    {
      key: 'packing',
      xPct: 64,
      icon: PackageCheck,
      labelTh: '3. แพ็คพร้อมรับ',
      labelEn: '3. Counter',
      subTh: 'จุดรับหน้าร้าน',
      subEn: 'Ready Bay',
    },
    {
      key: 'pickup',
      xPct: 88,
      icon: Store,
      labelTh: '4. รับแล้ว',
      labelEn: '4. Picked Up',
      subTh: 'วัวลาย ซ.2',
      subEn: 'Completed',
    },
  ];

  const handleCheckMyDistance = () => {
    triggerHaptic('light');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoState('error');
      setGeoErrorMsg(
        lang === 'th'
          ? 'เบราว์เซอร์ไม่รองรับการอ่านพิกัด GPS'
          : 'Geolocation is not supported on this device.'
      );
      return;
    }

    setGeoState('loading');
    setGeoErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
        setGeoState('ready');
      },
      () => {
        setGeoState('error');
        setGeoErrorMsg(
          lang === 'th'
            ? 'ไม่สามารถเข้าถึงตำแหน่งของคุณได้ (แสดงเฉพาะพิกัดหน้าร้าน)'
            : 'Location access declined — showing pickup branch pin.'
        );
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
    );
  };

  const distanceInfo = useMemo(() => {
    if (!userCoords) return null;
    const km = haversineKm(userCoords.lat, userCoords.lon, location.lat, location.lon);
    const walkMins = Math.max(1, Math.round((km / 4.5) * 60));
    const driveMins = Math.max(1, Math.round((km / 24) * 60));
    return { km: km.toFixed(1), walkMins, driveMins };
  }, [userCoords, location.lat, location.lon]);

  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${
    location.lon - 0.0028
  }%2C${location.lat - 0.0018}%2C${location.lon + 0.0028}%2C${
    location.lat + 0.0018
  }&layer=mapnik&marker=${location.lat}%2C${location.lon}`;

  const googleMapsDirectionsUrl = userCoords
    ? `https://www.google.com/maps/dir/?api=1&origin=${userCoords.lat},${userCoords.lon}&destination=${location.lat},${location.lon}`
    : `https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lon}`;

  return (
    <div className="mt-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-900/75 backdrop-blur-md p-3.5 space-y-3">
      {/* Header & View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-xl bg-rose-500/12 text-rose-500 flex-shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h5 className="font-extrabold text-xs text-slate-800 dark:text-white truncate">
              {lang === 'th'
                ? 'แผนที่ติดตามสถานะครัว & จุดรับสินค้า'
                : 'Live Kitchen & Pickup Map'}
            </h5>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {lang === 'th' ? location.branchNameTh : location.branchNameEn} ·{' '}
              {location.lat.toFixed(4)}°N, {location.lon.toFixed(4)}°E
            </p>
          </div>
        </div>

        {/* Segmented Control */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl border border-slate-200/60 dark:border-white/10">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setMode('kitchen');
            }}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer whitespace-nowrap ${
              mode === 'kitchen'
                ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            {lang === 'th' ? 'แผนผังครัว' : 'Kitchen Floor'}
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setMode('location');
            }}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer whitespace-nowrap ${
              mode === 'location'
                ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            {lang === 'th' ? 'แผนที่หน้าร้าน' : 'Branch Map'}
          </button>
        </div>
      </div>

      {/* MODE 1: INTERACTIVE KITCHEN PREP FLOOR MAP */}
      {mode === 'kitchen' && (
        <div className="space-y-2.5">
          <div className="relative rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/90 p-3.5 overflow-hidden">
            {/* Subtle architectural floor grid lines */}
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-30 dark:opacity-15 pointer-events-none"
              style={{
                backgroundImage:
                  'radial-gradient(circle, rgba(148,163,184,0.45) 1px, transparent 1px)',
                backgroundSize: '14px 14px',
              }}
            />

            {/* Top Zone Labels */}
            <div className="relative z-10 flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-3">
              <span>
                {lang === 'th' ? 'โซนครัวเปิด · วัวลาย ซอย 2' : 'Open Kitchen Floor · Wua Lai Soi 2'}
              </span>
              <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400 font-extrabold">
                {currentStatus === 'completed'
                  ? lang === 'th' ? 'รับเรียบร้อย' : 'Picked Up'
                  : currentStatus === 'ready'
                  ? lang === 'th' ? 'พร้อมรับที่เคาน์เตอร์' : 'At Pickup Bay'
                  : typeof remainingMinutesCeil === 'number' && remainingMinutesCeil > 0
                  ? lang === 'th'
                    ? `~${remainingMinutesCeil} นาทีถึงเคาน์เตอร์`
                    : `~${remainingMinutesCeil}m to counter`
                  : lang === 'th'
                  ? 'กำลังจัดวาง'
                  : 'Finishing up'}
              </span>
            </div>

            {/* Horizontal Kitchen Station Map */}
            <div className="relative z-10 pt-3 pb-2">
              {/* Connecting route track */}
              <div className="absolute top-7 left-[12%] right-[12%] h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500 transition-all duration-700"
                  style={{
                    width: `${Math.max(
                      6,
                      Math.min(100, ((markerPercent - 12) / (88 - 12)) * 100)
                    )}%`,
                  }}
                />
              </div>

              {/* Moving Live Beacon */}
              {currentStatus !== 'completed' && (
                <div
                  className="absolute top-[22px] -translate-x-1/2 z-20 transition-all duration-700 pointer-events-none"
                  style={{ left: `${markerPercent}%` }}
                >
                  <span className="relative flex h-4 w-4">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-4 w-4 bg-rose-500 border-2 border-white dark:border-slate-900 shadow-md" />
                  </span>
                </div>
              )}

              {/* 4 Spatial Stations */}
              <div className="grid grid-cols-4 gap-1 relative z-10">
                {stations.map((st, idx) => {
                  const Icon = st.icon;
                  const isPassed = idx < activeStationIndex;
                  const isActive = idx === activeStationIndex;
                  return (
                    <div
                      key={st.key}
                      className="flex flex-col items-center text-center space-y-1.5"
                    >
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center border transition-all duration-300 ${
                          isActive
                            ? 'bg-rose-500 text-white border-rose-400 shadow-md shadow-rose-500/25 scale-105'
                            : isPassed
                            ? 'bg-emerald-500 text-white border-emerald-400'
                            : 'bg-white dark:bg-slate-900 text-slate-400 dark:text-slate-600 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="space-y-0.5 px-0.5">
                        <div
                          className={`text-[10px] font-black leading-tight ${
                            isActive
                              ? 'text-rose-600 dark:text-rose-400'
                              : isPassed
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-600'
                          }`}
                        >
                          {lang === 'th' ? st.labelTh : st.labelEn}
                        </div>
                        <div className="text-[9px] text-slate-500 dark:text-slate-400 hidden sm:block">
                          {lang === 'th' ? st.subTh : st.subEn}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Station Detail */}
            <div className="relative z-10 mt-2 pt-2.5 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-bold">
                <MapPin className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                <span>
                  {currentStatus === 'pending' &&
                    (lang === 'th'
                      ? 'ตำแหน่งออเดอร์: เคาน์เตอร์รับคิวหน้าร้าน'
                      : 'Stage: Front Queue Terminal')}
                  {currentStatus === 'preparing' &&
                    (lang === 'th'
                      ? `ตำแหน่งออเดอร์: ${kitchenFocus.stationTh}`
                      : `Stage: ${kitchenFocus.stationEn}`)}
                  {currentStatus === 'ready' &&
                    (lang === 'th'
                      ? 'ตำแหน่งออเดอร์: เคาน์เตอร์รับสินค้า (ช่องรับหน้าร้าน)'
                      : 'Stage: Pickup Counter Window (Ready)')}
                  {currentStatus === 'completed' &&
                    (lang === 'th'
                      ? 'ส่งมอบเรียบร้อยที่หน้าร้านวัวลาย ซอย 2'
                      : 'Handed over at Wua Lai Soi 2 counter')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setMode('location');
                }}
                className="text-[10px] font-extrabold text-rose-600 dark:text-rose-400 hover:underline self-start sm:self-auto cursor-pointer whitespace-nowrap"
              >
                {lang === 'th' ? 'ดูแผนที่เส้นทางร้าน →' : 'View Street Map →'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: APPROXIMATE BRANCH PICKUP MAP + OPTIONAL GEOLOCATION ETA */}
      {mode === 'location' && (
        <div className="space-y-2.5">
          <div className="relative w-full h-48 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
            <iframe
              title={`Pickup Map for Order ${order.id}`}
              width="100%"
              height="100%"
              frameBorder="0"
              scrolling="no"
              src={osmEmbedUrl}
              className="filter grayscale-[0.15] dark:invert-[0.9] dark:hue-rotate-180 contrast-[1.08]"
            />

            {/* Floating Branch Pickup Pin Card */}
            <div className="absolute top-2.5 left-2.5 right-2.5 sm:right-auto sm:max-w-xs bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-xl p-2.5 border border-slate-200/70 dark:border-white/10 shadow-md flex items-start gap-2">
              <div className="p-1.5 rounded-lg bg-rose-500 text-white flex-shrink-0">
                <Store className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <p className="font-extrabold text-[11px] text-slate-900 dark:text-white truncate">
                  {lang === 'th' ? location.branchNameTh : location.branchNameEn}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  {lang === 'th' ? location.addressTh : location.addressEn}
                </p>
              </div>
            </div>

            <div className="absolute bottom-2 right-2 bg-white/90 dark:bg-slate-950/90 px-2 py-0.5 rounded-md text-[9px] text-slate-500 dark:text-slate-400">
              © OpenStreetMap
            </div>
          </div>

          {/* Approximate Distance Check + Directions Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={handleCheckMyDistance}
                disabled={geoState === 'loading'}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-500/10 text-slate-700 dark:text-slate-200 font-bold text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LocateFixed
                  className={`w-3.5 h-3.5 text-rose-500 ${
                    geoState === 'loading' ? 'animate-spin' : ''
                  }`}
                />
                <span>
                  {geoState === 'loading'
                    ? lang === 'th' ? 'กำลังค้นหา...' : 'Locating...'
                    : lang === 'th' ? 'เช็คระยะห่างจากฉัน' : 'Check My Distance'}
                </span>
              </button>

              {distanceInfo && (
                <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums truncate">
                  {lang === 'th'
                    ? `ห่าง ~${distanceInfo.km} กม. (เดิน ~${distanceInfo.walkMins} นาที / รถ ~${distanceInfo.driveMins} นาที)`
                    : `~${distanceInfo.km} km away (~${distanceInfo.walkMins}m walk / ~${distanceInfo.driveMins}m ride)`}
                </span>
              )}
              {geoState === 'error' && geoErrorMsg && (
                <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {geoErrorMsg}
                </span>
              )}
            </div>

            <a
              href={googleMapsDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-[11px] flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Navigation className="w-3 h-3" />
              <span>{lang === 'th' ? 'นำทางไปรับสินค้า' : 'Directions'}</span>
              <ExternalLink className="w-3 h-3 opacity-80" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
