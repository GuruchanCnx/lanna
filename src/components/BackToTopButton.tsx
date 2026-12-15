import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { Language } from '../lib/translations';
import { triggerHaptic } from '../lib/haptics';

interface BackToTopButtonProps {
  lang: Language;
  hasFloatingCart?: boolean;
  isSimple?: boolean;
}

export const BackToTopButton: React.FC<BackToTopButtonProps> = ({
  lang,
  hasFloatingCart = false,
  isSimple = false,
}) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 320);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  const handleScrollTop = () => {
    triggerHaptic('light');
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  };

  return (
    <button
      type="button"
      onClick={handleScrollTop}
      aria-label={lang === 'th' ? 'กลับขึ้นด้านบน' : 'Back to top'}
      title={lang === 'th' ? 'กลับขึ้นด้านบน' : 'Back to top'}
      className={`fixed right-4 z-40 min-h-[44px] px-3.5 py-2.5 rounded-full liquid-glass-dock text-slate-800 dark:text-slate-100 hover:text-rose-600 dark:hover:text-rose-400 shadow-lg hover:shadow-xl transition-all duration-200 active:scale-95 cursor-pointer flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap ${
        hasFloatingCart
          ? isSimple
            ? 'bottom-44 lg:bottom-24 lg:right-6'
            : 'bottom-40 lg:bottom-24 lg:right-6'
          : 'bottom-24 lg:bottom-6 lg:right-6'
      }`}
    >
      <ArrowUp className="w-4 h-4 shrink-0" />
      <span className="hidden sm:inline">
        {lang === 'th' ? 'กลับขึ้นบน' : 'Back to Top'}
      </span>
    </button>
  );
};
