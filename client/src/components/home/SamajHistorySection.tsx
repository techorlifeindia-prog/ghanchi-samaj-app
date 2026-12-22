// [GSA-HOM-F-HIS] - Kshatriya Ghanchi Samaj Heritage & 10-Gotra History Component
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Crown, BookOpen, MapPin, Shield, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const GOTRAS_HI = ['चौहान', 'रणबंका राठौड़', 'जस्सा भाटी', 'सोलंकी', 'प्रतिहार (परिहार)', 'परमार', 'पंवार', 'देवड़ा', 'बोराणा (तंवर)', 'गेहलोत'];
const GOTRAS_EN = ['Chauhan', 'Rathore', 'Bhati', 'Solanki', 'Parihar', 'Parmar', 'Panwar', 'Deora', 'Borana (Tanwar)', 'Gehlot'];
const REGIONS_HI = ['जोधपुर', 'पाली', 'जालोर', 'सुमेरपुर', 'सिरोही', 'बालोतरा'];
const REGIONS_EN = ['Jodhpur', 'Pali', 'Jalore', 'Sumerpur', 'Sirohi', 'Balotra'];

export const SamajHistorySection: React.FC = () => {
  const { language } = useLanguage();
  const isHi = language === 'hi';
  const [open, setOpen] = useState(false);

  const gotras = isHi ? GOTRAS_HI : GOTRAS_EN;
  const regions = isHi ? REGIONS_HI : REGIONS_EN;

  return (
    <>
      <div className="bg-gradient-to-r from-amber-50/90 via-white/95 to-orange-50/60 backdrop-blur-md p-3 rounded-2xl border border-amber-200/80 shadow-xs space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-100/90 border border-amber-300/80 text-amber-800 flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-xs sm:text-sm text-slate-900 truncate">
                {isHi ? 'गौरवशाली क्षत्रिय विरासत' : 'Kshatriya Royal Heritage'}
              </h3>
              <p className="text-[11px] text-amber-900/90 font-semibold truncate">
                {isHi ? 'पाटण राजवंश • 10 क्षत्रिय गोत्र' : 'Patan Dynasty • 10 Kshatriya Gotras'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="apple-gradient-gold px-2.5 py-1 rounded-xl text-[11px] flex items-center gap-1 shrink-0"
          >
            <BookOpen className="w-3 h-3" />
            <span>{isHi ? 'इतिहास' : 'History'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap">
          {gotras.map((g) => (
            <span key={g} className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-white/95 border border-amber-200/80 text-amber-950 shrink-0">
              {g}
            </span>
          ))}
        </div>
      </div>

      {open && createPortal(
        <div className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-amber-200 overflow-hidden max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-amber-100 bg-amber-50/80">
              <div className="flex items-center gap-2 font-black text-sm text-slate-900">
                <Crown className="w-4 h-4 text-amber-700" />
                <span>{isHi ? 'क्षत्रिय घाँची समाज इतिहास एवं विरासत' : 'Kshatriya Ghanchi Samaj History'}</span>
              </div>
              <button onClick={() => setOpen(false)} className="p-1.5 rounded-xl hover:bg-amber-100 text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 text-xs text-slate-700 leading-relaxed">
              <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-3 space-y-1.5">
                <p className="font-black text-amber-950 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-amber-700" />
                  <span>{isHi ? 'पाटण राजवंश एवं वेलागिरि प्रतिज्ञा (11वीं शताब्दी)' : 'Patan Dynasty & Velagiri Code (11th Century)'}</span>
                </p>
                <p className="font-medium">
                  {isHi
                    ? 'क्षत्रिय घाँची समाज गुजरात के पाटण के महान शासक सिद्धराज राजा जयसिंह सोलंकी के वंशज हैं। उनके भाई कुमारपाल सिंह एवं वेलसिंह भाटी के नेतृत्व में 10 प्रमुख क्षत्रिय गोत्रों के 189 सरदारों ने वेलागिरि में एकत्रित होकर राजकुल गुरुओं के सान्निध्य में हवन कर समाज के नियम बनाए तथा माँस व मदिरा का पूर्ण त्याग कर सात्विक क्षत्रिय जीवन अपनाया।'
                    : 'Kshatriya Ghanchi Samaj traces its noble lineage to King Siddharaj Jaisingh Solanki of Patan (Gujarat). Under Kumarpal Singh and Welsingh Bhati, 189 chieftains across 10 Kshatriya gotras established community ethics at Velagiri, pledging pure sattvic living.'}
                </p>
              </div>

              <div>
                <p className="font-black text-slate-900 mb-1.5">{isHi ? '10 मूल क्षत्रिय गोत्र:' : '10 Core Kshatriya Gotras:'}</p>
                <div className="flex flex-wrap gap-1.5">
                  {gotras.map((g) => (
                    <span key={g} className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">🚩 {g}</span>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-black text-slate-900 mb-1.5 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  <span>{isHi ? 'मारवाड़ के प्रमुख संभाग एवं क्षेत्र:' : 'Core Marwar Regions:'}</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {regions.map((r) => (
                    <span key={r} className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-blue-50 border border-blue-200 text-blue-900">{r}</span>
                  ))}
                </div>
              </div>

              <p className="font-medium bg-slate-50 border border-slate-200 rounded-2xl p-3">
                {isHi
                  ? 'राजस्थान के जोधपुर, पाली, जालोर, सिरोही, बालोतरा और सुमेरपुर क्षेत्र में बसी हमारी परंपरागत वेशभूषा गुजरात व मारवाड़ की राजपूती संस्कृति का संगम है। आइए, अपनी वंशावली और गौरवशाली "क्षत्रिय घाँची" पहचान को हमेशा संजोकर रखें।'
                  : 'Settled across Jodhpur, Pali, Jalore, Sirohi, Balotra, and Sumerpur, our attire and traditions blend Gujarati and Marwari Rajput heritage. Together we preserve our lineage and proud Kshatriya Ghanchi identity.'}
              </p>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
