import React from 'react';
import { Accessibility, CheckCircle2 } from 'lucide-react';
import { translations, Language } from '../lib/translations';

interface SimpleModeToggleProps {
  isSimple: boolean;
  onChange: (simple: boolean) => void;
  lang: Language;
  className?: string;
}

export const SimpleModeToggle: React.FC<SimpleModeToggleProps> = ({
  isSimple,
  onChange,
  lang,
  className = '',
}) => {
  const t = translations[lang];

  return (
    <button
      type="button"
      aria-pressed={isSimple}
      onClick={() => onChange(!isSimple)}
      className={`min-h-[40px] flex items-center gap-1.5 py-2 px-3 rounded-xl font-black text-xs transition-all active:scale-95 whitespace-nowrap cursor-pointer ${
        isSimple
          ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/25'
          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-slate-700'
      } ${className}`}
    >
      {isSimple ? (
        <>
          <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
          <span>{t.normalMode}</span>
        </>
      ) : (
        <>
          <Accessibility className="w-4 h-4 text-amber-500 shrink-0" />
          <span>{t.seniorMode}</span>
        </>
      )}
    </button>
  );
};
