// [GSA-NAV-F-FAB] - Floating Smart Sarthi AI Assistant Button & Shared Meta-Ribbon Orb
import React, { useEffect, useId, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';

export const SarthiOrb: React.FC<{ size?: number; className?: string; spin?: boolean }> = ({ size = 42, className = '', spin = true }) => {
  const uid = useId().replace(/:/g, '');
  const gPetal = `sarthiPetal_${uid}`;
  const angles = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      style={spin ? { animation: 'spin 8s linear infinite' } : undefined}
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={gPetal} x1="10%" y1="10%" x2="90%" y2="90%">
          <stop offset="0%" stopColor="#06B6D4" />
          <stop offset="38%" stopColor="#2563EB" />
          <stop offset="72%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      {angles.map((deg) => (
        <g key={deg} transform={`rotate(${deg} 50 50)`}>
          <path
            d="M50 4 C59 12 60 25 50 33 C40 25 41 12 50 4 Z"
            fill={`url(#${gPetal})`}
            fillOpacity="0.94"
            transform="rotate(24 50 18.5)"
          />
        </g>
      ))}
      <path d="M50 38 Q50 50 62 50 Q50 50 50 62 Q50 50 38 50 Q50 50 50 38 Z" fill={`url(#${gPetal})`} />
    </svg>
  );
};

export const FloatingAIBot: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const { language } = useLanguage();
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const onVis = (e: Event) => setVisible((e as CustomEvent<boolean>).detail !== false);
    window.addEventListener('gsa:fab-visible', onVis);
    return () => window.removeEventListener('gsa:fab-visible', onVis);
  }, []);
  if (!visible) return null;
  return (
    <div className="fixed bottom-[calc(86px+env(safe-area-inset-bottom,0px))] right-3.5 sm:bottom-[calc(94px+env(safe-area-inset-bottom,0px))] sm:right-6 lg:bottom-8 lg:right-8 z-40 select-none">
      <button
        id="floating-ai-btn"
        data-testid="floating-ai-btn"
        aria-label={language === 'hi' ? 'सारथी AI खोलें' : 'Open Sarthi AI'}
        onClick={onClick}
        title={language === 'hi' ? 'सारथी AI सहायक' : 'Sarthi AI Assistant'}
        className="relative group w-14 h-14 sm:w-15 sm:h-15 rounded-full flex items-center justify-center bg-white/95 backdrop-blur-xl shadow-[0_8px_26px_rgba(37,99,235,0.24)] border border-slate-200/80 hover:scale-105 active:scale-95 transition-transform duration-200 cursor-pointer"
      >
        <SarthiOrb size={44} />
        <span className="hidden lg:inline-flex items-center absolute right-14 top-1/2 -translate-y-1/2 bg-slate-900/90 text-white text-[11px] font-black px-3 py-1 rounded-xl shadow-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          {language === 'hi' ? 'सारथी AI' : 'Sarthi AI'}
        </span>
      </button>
    </div>
  );
};
