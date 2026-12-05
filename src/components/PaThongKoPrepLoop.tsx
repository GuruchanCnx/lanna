import React, { useEffect, useRef, useState } from 'react';
import {
  Flame,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { Language } from '../lib/translations';
import { triggerHaptic } from '../lib/haptics';

import prepDoughImg from '../assets/images/patongko_prep_dough_1796500124222.jpg';
import prepFryImg from '../assets/images/patongko_prep_fry_1796500124364.jpg';
import prepSpinImg from '../assets/images/patongko_prep_spin_1796500123629.jpg';
import prepServeImg from '../assets/images/patongko_prep_serve_1796500124167.jpg';

interface PaThongKoPrepLoopProps {
  lang: Language;
  onOrderPaThongKo?: () => void;
}

interface PrepStage {
  id: number;
  src: string;
  titleTh: string;
  titleEn: string;
  captionTh: string;
  captionEn: string;
  timeRange: string;
  zoomFrom: number;
  zoomTo: number;
  panX: number;
}

const LOOP_DURATION_MS = 15000;

const PREP_STAGES: PrepStage[] = [
  {
    id: 0,
    src: prepDoughImg,
    titleTh: '1. นวดและตัดแป้งคู่หมักธรรมชาติ',
    titleEn: '1. Hand-Cut Proofed Twin Dough',
    captionTh: 'หมักแป้งสูตรวันชัยข้ามคืน นวดเบามือแล้วตัดเป็นเส้นคู่ก่อนประกบกลาง',
    captionEn: 'Overnight leavened Wanchai dough hand-sliced and paired into airy twin ribbons.',
    timeRange: '00:00 – 00:04',
    zoomFrom: 1.0,
    zoomTo: 1.09,
    panX: -12,
  },
  {
    id: 1,
    src: prepFryImg,
    titleTh: '2. ทอดฟูในน้ำมันรำข้าว 100% ร้อนจัด',
    titleEn: '2. Golden Crisp Fry in Brass Wok',
    captionTh: 'ลงกระทะทองเหลืองน้ำมันรำข้าวใหม่สะอาด 190°C จนพองฟูสีทองกรอบทั่วชิ้น',
    captionEn: 'Turned continuously in shimmering 190°C pure rice bran oil until blistered gold.',
    timeRange: '00:04 – 00:08',
    zoomFrom: 1.06,
    zoomTo: 1.0,
    panX: 10,
  },
  {
    id: 2,
    src: prepSpinImg,
    titleTh: '3. สะบัดสลัดน้ำมันไร้ความมันเยิ้ม',
    titleEn: '3. Centrifugal Zero-Grease Spin',
    captionTh: 'เข้าเครื่องสะบัดน้ำมันสแตนเลสทันทีเพื่อความกรอบนาน ไม่อมน้ำมัน 0% ไขมันทรานส์',
    captionEn: 'Immediately spun dry in stainless centrifuge basket for crisp, light, grease-free puff.',
    timeRange: '00:08 – 00:11',
    zoomFrom: 1.0,
    zoomTo: 1.08,
    panX: 8,
  },
  {
    id: 3,
    src: prepServeImg,
    titleTh: '4. เสิร์ฟร้อนคู่น้ำเต้าหู้วันชัย & สังขยา',
    titleEn: '4. Serve Hot with Wanchai Soy Milk',
    captionTh: 'จับคู่สังขยาใบเตยสดและน้ำเต้าหู้คั้นหม้อทองเหลืองร้อนๆ ยามเช้าเชียงใหม่',
    captionEn: 'Plated steaming hot beside brass-pot Wanchai soy milk and emerald pandan kaya.',
    timeRange: '00:11 – 00:15',
    zoomFrom: 1.05,
    zoomTo: 1.0,
    panX: -8,
  },
];

export const PaThongKoPrepLoop: React.FC<PaThongKoPrepLoopProps> = ({
  lang,
  onOrderPaThongKo,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef<(HTMLImageElement | null)[]>([]);
  const rafRef = useRef<number | null>(null);
  const elapsedRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(0);

  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [progressMs, setProgressMs] = useState<number>(0);
  const [imagesReady, setImagesReady] = useState<boolean>(false);

  // Preload 4 kitchen preparation keyframes cleanly
  useEffect(() => {
    let mounted = true;
    let loaded = 0;

    PREP_STAGES.forEach((stage, idx) => {
      const img = new Image();
      img.onload = () => {
        if (!mounted) return;
        imagesRef.current[idx] = img;
        loaded += 1;
        if (loaded === PREP_STAGES.length) {
          setImagesReady(true);
        }
      };
      img.onerror = () => {
        if (!mounted) return;
        loaded += 1;
        if (loaded === PREP_STAGES.length) {
          setImagesReady(true);
        }
      };
      img.src = stage.src;
    });

    return () => {
      mounted = false;
    };
  }, []);

  // Draw current frame at `timeMs` inside the 15-second seamless loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imagesReady) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stageDuration = LOOP_DURATION_MS / PREP_STAGES.length; // 3750ms each
    const fadeWindow = 650; // smooth cross-fade overlap in ms

    const drawStageFrame = (
      img: HTMLImageElement,
      stage: PrepStage,
      stageProgress: number,
      alpha: number
    ) => {
      const cw = canvas.width;
      const ch = canvas.height;
      const imgRatio = img.width / img.height || 16 / 9;
      const canvasRatio = cw / ch;

      let baseW = cw;
      let baseH = ch;
      if (imgRatio > canvasRatio) {
        baseW = ch * imgRatio;
      } else {
        baseH = cw / imgRatio;
      }

      const zoom =
        stage.zoomFrom + (stage.zoomTo - stage.zoomFrom) * stageProgress;
      const drawW = baseW * zoom;
      const drawH = baseH * zoom;
      const offsetX =
        (cw - drawW) / 2 + stage.panX * (stageProgress - 0.5) * 1.4;
      const offsetY = (ch - drawH) / 2;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
      ctx.restore();
    };

    const renderFrame = (timeMs: number) => {
      const tNorm = ((timeMs % LOOP_DURATION_MS) + LOOP_DURATION_MS) % LOOP_DURATION_MS;
      const stageIdx = Math.min(
        PREP_STAGES.length - 1,
        Math.floor(tNorm / stageDuration)
      );
      const nextIdx = (stageIdx + 1) % PREP_STAGES.length;
      const timeInStage = tNorm - stageIdx * stageDuration;
      const stageProgress = Math.min(1, Math.max(0, timeInStage / stageDuration));

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const currentImg = imagesRef.current[stageIdx];
      const nextImg = imagesRef.current[nextIdx];

      if (currentImg) {
        drawStageFrame(currentImg, PREP_STAGES[stageIdx], stageProgress, 1);
      }

      // Smooth cross-fade into the upcoming stage (including loop wrap Stage 3 -> Stage 0)
      if (timeInStage > stageDuration - fadeWindow && nextImg) {
        const fadeT = (timeInStage - (stageDuration - fadeWindow)) / fadeWindow;
        const smoothFade = fadeT * fadeT * (3 - 2 * fadeT);
        drawStageFrame(nextImg, PREP_STAGES[nextIdx], 0.02 * fadeT, smoothFade);
      }

      // Subtle rising morning steam shimmer
      const steamCount = 7;
      for (let i = 0; i < steamCount; i++) {
        const phase = ((tNorm / 3200 + i * 0.17) % 1);
        const sx = canvas.width * (0.22 + ((i * 19) % 58) / 100);
        const sy = canvas.height * (0.85 - phase * 0.45);
        const radius = 26 + phase * 32;
        const steamAlpha = Math.sin(phase * Math.PI) * 0.09;

        const rad = ctx.createRadialGradient(sx, sy, 2, sx, sy, radius);
        rad.addColorStop(0, `rgba(255, 248, 235, ${steamAlpha})`);
        rad.addColorStop(1, 'rgba(255, 248, 235, 0)');
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      if (!lastFrameTimeRef.current) lastFrameTimeRef.current = now;
      const dt = Math.min(80, now - lastFrameTimeRef.current);
      lastFrameTimeRef.current = now;

      if (isPlaying) {
        elapsedRef.current = (elapsedRef.current + dt) % LOOP_DURATION_MS;
        setProgressMs(elapsedRef.current);
      }
      renderFrame(elapsedRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };

    lastFrameTimeRef.current = 0;
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, imagesReady]);

  const activeStageIndex = Math.min(
    PREP_STAGES.length - 1,
    Math.floor(progressMs / (LOOP_DURATION_MS / PREP_STAGES.length))
  );
  const activeStage = PREP_STAGES[activeStageIndex];
  const progressSeconds = Math.min(15, Math.floor(progressMs / 1000));
  const progressPercent = (progressMs / LOOP_DURATION_MS) * 100;

  const jumpToStage = (idx: number) => {
    triggerHaptic('light');
    const targetMs = idx * (LOOP_DURATION_MS / PREP_STAGES.length) + 120;
    elapsedRef.current = targetMs;
    setProgressMs(targetMs);
    setIsPlaying(true);
  };

  const handleTogglePlay = () => {
    triggerHaptic('light');
    setIsPlaying((prev) => !prev);
  };

  const handleRestartLoop = () => {
    triggerHaptic('light');
    elapsedRef.current = 0;
    setProgressMs(0);
    setIsPlaying(true);
  };

  return (
    <div className="liquid-glass-card rounded-3xl overflow-hidden border border-amber-500/20 shadow-lg">
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: 15-Second Looping Canvas Motion Reel */}
        <div className="lg:col-span-7 relative aspect-video bg-slate-950 overflow-hidden">
          <canvas
            ref={canvasRef}
            width={960}
            height={540}
            className="w-full h-full block object-cover"
            aria-label={
              lang === 'th'
                ? 'วิดีโอลูปขั้นตอนทำปาท่องโก๋ 15 วินาที'
                : '15-second looping Pa Thong Ko breakfast preparation reel'
            }
          />

          {/* Clean edge scrim */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/40" />

          {/* Top-left subtle Loop indicator */}
          <div className="absolute top-3 left-3 flex items-center gap-2 text-white">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-950/75 backdrop-blur-md text-[11px] font-black border border-white/15 tabular-nums">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {lang === 'th' ? 'วิดีโอขั้นตอนปรุง 15 วิ (ลูป)' : '15s Prep Loop'}
              </span>
            </span>
          </div>

          {/* Top-right elapsed counter */}
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-xl bg-slate-950/75 backdrop-blur-md text-white font-mono text-[11px] font-bold border border-white/15 tabular-nums">
            00:{String(progressSeconds).padStart(2, '0')} / 00:15
          </div>

          {/* Bottom live stage caption + scrub bar */}
          <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 space-y-2.5">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-mono font-bold text-amber-300">
                  {activeStage.timeRange}
                </p>
                <h3 className="text-sm sm:text-base font-black text-white leading-snug truncate">
                  {lang === 'th' ? activeStage.titleTh : activeStage.titleEn}
                </h3>
                <p className="text-[11px] text-slate-200 line-clamp-1">
                  {lang === 'th' ? activeStage.captionTh : activeStage.captionEn}
                </p>
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={handleRestartLoop}
                  aria-label={lang === 'th' ? 'เล่นซ้ำตั้งแต่ต้น' : 'Restart loop'}
                  className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white flex items-center justify-center transition-all cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-9 h-9 rounded-xl bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-md transition-all cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 ml-0.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Interactive 15s scrub progress bar */}
            <div
              role="slider"
              aria-label="15 second loop progress"
              aria-valuemin={0}
              aria-valuemax={15}
              aria-valuenow={progressSeconds}
              tabIndex={0}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.min(
                  1,
                  Math.max(0, (e.clientX - rect.left) / rect.width)
                );
                const target = ratio * LOOP_DURATION_MS;
                elapsedRef.current = target;
                setProgressMs(target);
              }}
              className="w-full h-1.5 bg-white/25 rounded-full overflow-hidden cursor-pointer"
            >
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-rose-500 transition-[width] duration-75"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: 4-Stage Storyboard Selector & Direct Catalog Link */}
        <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4 bg-white/50 dark:bg-slate-900/50">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {lang === 'th'
                    ? 'เบื้องหลังความกรอบสูตรวันชัย'
                    : 'Behind Wanchai Morning Craft'}
                </span>
              </span>
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                <Volume2 className="w-3 h-3" />
                <span>HD Loop</span>
              </span>
            </div>

            <div className="space-y-1.5">
              {PREP_STAGES.map((stage, idx) => {
                const active = idx === activeStageIndex;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => jumpToStage(idx)}
                    className={`w-full text-left p-2.5 rounded-2xl border transition-all flex items-center gap-3 cursor-pointer ${
                      active
                        ? 'bg-rose-500/10 border-rose-500/35 shadow-xs'
                        : 'bg-white/70 dark:bg-slate-950/50 border-slate-200/70 dark:border-white/10 hover:border-rose-300'
                    }`}
                  >
                    <img
                      src={stage.src}
                      alt={lang === 'th' ? stage.titleTh : stage.titleEn}
                      className="w-14 h-9 rounded-lg object-cover flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-xs font-extrabold truncate ${
                            active
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-800 dark:text-white'
                          }`}
                        >
                          {lang === 'th' ? stage.titleTh : stage.titleEn}
                        </p>
                        <span className="text-[10px] font-mono text-slate-400 flex-shrink-0">
                          {stage.timeRange.split(' – ')[0]}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {onOrderPaThongKo && (
            <button
              type="button"
              onClick={onOrderPaThongKo}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-2xl bg-slate-900 dark:bg-white hover:opacity-90 text-white dark:text-slate-900 font-black text-xs flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer shadow-sm"
            >
              <ShoppingBag className="w-4 h-4 text-rose-500" />
              <span>
                {lang === 'th'
                  ? 'สั่งปาท่องโก๋ทอดสดหน้าร้านวันชัยทันที'
                  : 'Shop Fresh Wanchai Pa Thong Ko'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
