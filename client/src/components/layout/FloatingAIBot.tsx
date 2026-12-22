// [GSA-NAV-F-FAB] - Floating Smart AI Assistant Button Component (WhatsApp Business Assistant AI Style)
import React from 'react';
import { Sparkles, MessageCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface FloatingAIBotProps {
  onClick: () => void;
}

export const FloatingAIBot: React.FC<FloatingAIBotProps> = ({ onClick }) => {
  const { t, language } = useLanguage();

  return (
    // [GSA-NAV-F-FAB-01: WhatsApp Business Meta AI Style Smart Floating Button]
    <div className="fixed bottom-[calc(86px+env(safe-area-inset-bottom,0px))] right-4 sm:bottom-[calc(96px+env(safe-area-inset-bottom,0px))] sm:right-6 lg:bottom-8 lg:right-8 z-40 select-none">
      <button
        id="floating-ai-btn"
        data-testid="floating-ai-btn"
        aria-label="Open WhatsApp AI Assistant"
        onClick={onClick}
        className="relative group w-14 h-14 sm:w-15 sm:h-15 rounded-full flex items-center justify-center bg-white/95 backdrop-blur-xl shadow-[0_8px_30px_rgba(0,119,255,0.22)] border border-slate-100 hover:shadow-[0_12px_35px_rgba(138,43,226,0.35)] hover:scale-110 active:scale-95 transition-all duration-300 cursor-pointer"
        title="WhatsApp Business AI Assistant"
      >
        {/* Ambient Meta AI Aura Ping Ring */}
        <span className="absolute -inset-1 rounded-full bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 opacity-30 animate-ping pointer-events-none" />

        {/* Authentic Meta AI / WhatsApp Assistant Iridescent Donut Ring */}
        <div className="w-9 h-9 sm:w-10 sm:h-10 relative flex items-center justify-center group-hover:rotate-45 transition-transform duration-700 ease-out">
          <svg className="w-full h-full" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="metaAIGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#00E5FF" />
                <stop offset="25%" stopColor="#0077FF" />
                <stop offset="55%" stopColor="#8A2BE2" />
                <stop offset="85%" stopColor="#FF1493" />
                <stop offset="100%" stopColor="#FF8C00" />
              </linearGradient>
              <radialGradient id="metaAICenterGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#0077FF" stopOpacity="0.25" />
                <stop offset="60%" stopColor="#8A2BE2" stopOpacity="0.15" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
            </defs>
            {/* Center soft glow */}
            <circle cx="50" cy="50" r="28" fill="url(#metaAICenterGlow)" />
            {/* Outer signature Meta AI Ring */}
            <circle
              cx="50"
              cy="50"
              r="36"
              stroke="url(#metaAIGradient)"
              strokeWidth="11"
              strokeLinecap="round"
            />
          </svg>

          {/* Micro Sparkle in center */}
          <Sparkles className="w-3.5 h-3.5 text-blue-600 absolute animate-pulse pointer-events-none" />
        </div>

        {/* WhatsApp Signature Green Badge (Bottom-Right Corner) */}
        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-[#25D366] rounded-full border-2 border-white flex items-center justify-center shadow-xs">
          <MessageCircle className="w-2.5 h-2.5 text-white fill-white" />
        </span>

        {/* Floating Tooltip Pill (Desktop Hover & Mobile Accessible) */}
        <span className="hidden sm:inline-flex items-center gap-1.5 absolute right-17 top-1/2 -translate-y-1/2 bg-slate-950/90 text-cyan-300 text-xs font-black px-3.5 py-1.5 rounded-2xl shadow-xl backdrop-blur-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none border border-cyan-400/30">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-spin" style={{ animationDuration: '3s' }} />
          <span>{language === 'hi' ? 'WhatsApp AI समाज सहायक' : 'WhatsApp AI Assistant'}</span>
        </span>
      </button>
    </div>
  );
};
