// [GSA-KYC-F-CM-01: Compact Aadhaar KYC Verification Component]
import React from 'react';
import { ShieldCheck, CheckCircle2, Clock, AlertCircle, PlusCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface AadhaarKycCardProps {
  kycState: 'incomplete' | 'pending' | 'verified';
  aadhaar?: string;
  onOpenEditModal: () => void;
}

export const AadhaarKycCard: React.FC<AadhaarKycCardProps> = ({
  kycState,
  aadhaar,
  onOpenEditModal
}) => {
  const { t, language } = useLanguage();

  return (
    <div className="ios-glass-card p-4 space-y-2 bg-white/90">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-black text-xs text-amber-700">
          <ShieldCheck className="w-4 h-4 text-amber-600" />
          {t('aadhaarKycStatus')}
        </div>
        {kycState === 'verified' && (
          <span className="ios-badge-verified text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {t('aadhaarStatusVerified')}
          </span>
        )}
        {kycState === 'pending' && (
          <span className="ios-badge-pending text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-600" /> {t('aadhaarStatusPending')}
          </span>
        )}
        {kycState === 'incomplete' && (
          <span className="ios-badge-incomplete text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 text-red-600" /> {t('aadhaarStatusNotSubmitted')}
          </span>
        )}
      </div>

      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70 flex items-center justify-between flex-wrap gap-2">
        <div>
          <p className="text-[10px] font-semibold text-slate-500">{t('maskedAadhaar')}</p>
          <p className="text-xs font-mono font-black text-slate-900 mt-0.5">
            {kycState === 'verified' && (aadhaar ? `XXXX - XXXX - ${aadhaar.slice(-4)}` : 'XXXX - XXXX - 1042')}
            {kycState === 'pending' && (aadhaar ? `XXXX - XXXX - ${aadhaar.slice(-4)} (समीक्षाधीन)` : 'XXXX - XXXX - **** (समीक्षाधीन)')}
            {kycState === 'incomplete' && (
              <span className="text-red-600 font-bold text-xs flex items-center gap-1 font-sans">
                ⚠️ {language === 'hi' ? 'कोई आधार कार्ड लिंक नहीं है (अपूर्ण)' : 'No Aadhaar Linked (Incomplete)'}
              </span>
            )}
          </p>
        </div>
        {kycState === 'incomplete' ? (
          <button
            onClick={onOpenEditModal}
            className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-[11px] shadow-sm flex items-center gap-1 transition-all"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>{language === 'hi' ? 'आधार KYC जोड़ें' : 'Add Aadhaar KYC'}</span>
          </button>
        ) : (
          <span className="text-[10px] text-slate-500 font-medium">100% Privacy Encrypted</span>
        )}
      </div>
    </div>
  );
};
