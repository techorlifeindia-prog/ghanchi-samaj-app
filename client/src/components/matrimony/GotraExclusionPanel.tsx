// [GSA-MAT-F-CM: Gotra Exclusion Panel] - Samaj 2-Gotra Marriage Exclusion Component
import React, { useState } from 'react';
import { ShieldCheck, ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface GotraExclusionPanelProps {
  isGotraRuleActive: boolean;
  setIsGotraRuleActive: (active: boolean) => void;
  gotraExclusionLevel: '1' | '2';
  setGotraExclusionLevel: (level: '1' | '2') => void;
  userPaternalGotra: string;
  setUserPaternalGotra: (gotra: string) => void;
  userMotherGotra: string;
  setUserMotherGotra: (gotra: string) => void;
}

export const GotraExclusionPanel: React.FC<GotraExclusionPanelProps> = ({
  isGotraRuleActive,
  setIsGotraRuleActive,
  gotraExclusionLevel,
  setGotraExclusionLevel,
  userPaternalGotra,
  setUserPaternalGotra,
  userMotherGotra,
  setUserMotherGotra,
}) => {
  // [GSA-MAT-F-CM-01: Language Context & Accordion State]
  const { t, language } = useLanguage();
  const [isExpanded, setIsExpanded] = useState(false);

  const gotraOptions = [
    'बोराणा', 'सोलंकी', 'पंवार', 'राठौड़', 'भाटी', 'चौहान', 'सिसोदिया', 'परमार', 'गहलोत'
  ];

  return (
    // [GSA-MAT-F-CM-02: Smart Compact Gotra Strip with Accordion Drawer]
    <div className="bg-gradient-to-r from-amber-50/95 via-orange-50/80 to-amber-50/95 p-2.5 sm:p-3 rounded-2xl border border-amber-200/90 shadow-2xs transition-all">
      {/* Micro Status Summary Row */}
      <div className="flex items-center justify-between gap-2 flex-nowrap">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 border border-amber-200">
            <ShieldCheck className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-black text-amber-950 truncate block">
              {isGotraRuleActive 
                ? (language === 'hi' 
                    ? `${gotraExclusionLevel}-गोत्र परिहार: ${userPaternalGotra}${gotraExclusionLevel === '2' ? ` + ${userMotherGotra}` : ''}`
                    : `${gotraExclusionLevel}-Gotra Rule: ${userPaternalGotra}${gotraExclusionLevel === '2' ? ` + ${userMotherGotra}` : ''}`)
                : (language === 'hi' ? 'गोत्र नियम: बंद (सभी रिश्ते दिख रहे हैं)' : 'Gotra Filter: OFF (Showing all)')}
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsGotraRuleActive(!isGotraRuleActive)}
            className={`text-[10px] font-black px-2.5 py-1 rounded-xl border transition-all active:scale-95 ${
              isGotraRuleActive 
                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-2xs font-extrabold' 
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {isGotraRuleActive ? (language === 'hi' ? 'सक्रिय' : 'ON') : (language === 'hi' ? 'बंद' : 'OFF')}
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-[10px] font-black text-amber-900 bg-amber-100/90 hover:bg-amber-200 px-2.5 py-1 rounded-xl border border-amber-300 transition-all flex items-center gap-1 active:scale-95"
            title={language === 'hi' ? 'गोत्र नियम बदलें' : 'Change Gotra Settings'}
          >
            <SlidersHorizontal className="w-3 h-3 text-amber-800" />
            <span>{isExpanded ? (language === 'hi' ? 'कम करें ▲' : 'Hide ▲') : (language === 'hi' ? 'बदलें ▾' : 'Edit ▾')}</span>
          </button>
        </div>
      </div>

      {/* Expandable Gotra Configuration Drawer */}
      {isExpanded && (
        <div className="mt-2.5 pt-2.5 border-t border-amber-200/70 space-y-2.5">
          <p className="text-[11px] text-amber-900 font-medium">
            {t('gotraRuleDesc')}
          </p>

          <div className="pt-0.5">
            <label className="block text-[10px] font-black text-amber-900 uppercase tracking-wider mb-1">
              {language === 'hi' ? 'परिहार का स्तर (Strictness)' : 'Exclusion Strictness'}
            </label>
            <select
              value={gotraExclusionLevel}
              onChange={(e) => setGotraExclusionLevel(e.target.value as '1' | '2')}
              className="w-full bg-white border border-amber-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 font-bold focus:ring-2 focus:ring-amber-500 shadow-2xs"
            >
              <option value="1">{t('level1Gotra')}</option>
              <option value="2">{t('level2Gotra')}</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">{t('mySelfGotra')}</label>
              <select 
                value={userPaternalGotra} 
                onChange={(e) => setUserPaternalGotra(e.target.value)}
                className="w-full bg-white border border-amber-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 font-bold focus:ring-2 focus:ring-amber-500 shadow-2xs"
              >
                {gotraOptions.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">{t('myMotherGotra')}</label>
              <select 
                value={userMotherGotra} 
                onChange={(e) => setUserMotherGotra(e.target.value)}
                className="w-full bg-white border border-amber-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 font-bold focus:ring-2 focus:ring-amber-500 shadow-2xs"
              >
                {gotraOptions.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
