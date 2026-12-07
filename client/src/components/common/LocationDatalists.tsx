// [GSA-LOC-F-CM-01: Shared Datalists & Bilingual Village Combobox Component]
import React, { useState, useEffect } from 'react';
import {
  VILLAGE_OPTIONS, DISTRICT_OPTIONS, STATE_OPTIONS, CITY_OPTIONS,
  formatVillage, fetchMasterLocations, getMasterLocationsSnapshot, MasterPatti, MasterVillage,
} from '../../data/locationGotraData';

const FALLBACK_PAIRS = VILLAGE_OPTIONS.en.map((en, i) => ({ en, hi: VILLAGE_OPTIONS.hi[i] || en, district: '', pattiId: null as string | null }));

interface VillageInputProps {
  value: string;
  onChange: (value: string) => void;
  language: 'hi' | 'en';
  placeholder?: string;
  className?: string;
}

export const VillageInput: React.FC<VillageInputProps> = ({ value, onChange, language, placeholder, className }) => {
  const [text, setText] = useState(() => formatVillage(value, language) || value);
  const [open, setOpen] = useState(false);
  const [live, setLive] = useState<{ pattis: MasterPatti[]; villages: MasterVillage[] }>(() => getMasterLocationsSnapshot());

  useEffect(() => {
    fetchMasterLocations().then(setLive).catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) setText(formatVillage(value, language) || value);
  }, [value, language, open, live.villages.length]);

  const pairs = live.villages.length > 0
    ? live.villages.map((v) => ({ en: v.nameEn, hi: v.nameHi, district: v.district, pattiId: v.pattiId || null }))
    : FALLBACK_PAIRS;
  const pattiMap = new Map(live.pattis.map((p) => [p.id, p]));

  const q = text.trim().toLowerCase();
  const matches = q
    ? pairs.filter((v) => v.en.toLowerCase().includes(q) || v.hi.includes(text.trim()))
    : pairs;

  return (
    <div className="relative">
      <input
        type="text"
        value={text}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onChange={(e) => { setText(e.target.value); onChange(e.target.value); setOpen(true); }}
        placeholder={placeholder}
        className={`${className || ''} pr-7`}
      />
      {open && text && (
        <button
          type="button"
          onMouseDown={(e) => { e.preventDefault(); setText(''); onChange(''); }}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold px-1"
          aria-label="Clear"
        >
          ✕
        </button>
      )}
      {open && matches.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1 z-50 max-h-44 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100">
          {matches.map((item) => {
            const patti = item.pattiId ? pattiMap.get(item.pattiId) : undefined;
            const sub = patti ? (language === 'hi' ? patti.nameHi : patti.nameEn) : (language === 'hi' ? item.en : item.hi);
            return (
              <button
                key={`${item.en}-${item.hi}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setText(language === 'hi' ? item.hi : item.en);
                  onChange(item.en);
                  setOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-amber-50 flex items-center justify-between gap-2"
              >
                <span className="truncate">{language === 'hi' ? item.hi : item.en}</span>
                <span className="text-[10px] font-medium text-slate-400 truncate shrink-0">{sub}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const LocationDatalists: React.FC<{ prefix: string; language: 'hi' | 'en' }> = ({ prefix, language }) => {
  const lists = [
    ['village', VILLAGE_OPTIONS],
    ['district', DISTRICT_OPTIONS],
    ['state', STATE_OPTIONS],
    ['city', CITY_OPTIONS],
  ] as const;

  return (
    <>
      {lists.map(([key, opts]) => (
        <datalist key={key} id={`${prefix}-${key}-options`}>
          {opts[language].map((v) => <option key={v} value={v} />)}
        </datalist>
      ))}
    </>
  );
};
