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
    <div className="ios-glass-card p-3 space-y-1.5 bg-white/95">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-black text-xs text-amber-800 truncate">
          <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span className="truncate">{language === 'hi' ? 'आधार KYC स्थिति' : t('aadhaarKycStatus')}</span>
        </div>
        {kycState === 'verified' && (
          <span className="ios-badge-verified text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> {t('aadhaarStatusVerified')}
          </span>
        )}
        {kycState === 'pending' && (
          <span className="ios-badge-pending text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
            <Clock className="w-3 h-3 text-amber-600" /> {t('aadhaarStatusPending')}
          </span>
        )}
        {kycState === 'incomplete' && (
          <span className="ios-badge-incomplete text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
            <AlertCircle className="w-3 h-3 text-red-600" /> {t('aadhaarStatusNotSubmitted')}
          </span>
        )}
      </div>

      <div className="bg-slate-50 px-2.5 py-2 rounded-xl border border-slate-200/70 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11.5px] font-mono font-black text-slate-900 truncate">
            {kycState === 'verified' && (aadhaar ? `XXXX - XXXX - ${aadhaar.slice(-4)}` : 'XXXX - XXXX - 1042')}
            {kycState === 'pending' && (aadhaar ? `XXXX - XXXX - ${aadhaar.slice(-4)} (समीक्षाधीन)` : 'XXXX - XXXX - **** (समीक्षाधीन)')}
            {kycState === 'incomplete' && (
              <span className="text-red-600 font-bold text-[11px] font-sans">
                ⚠️ {language === 'hi' ? 'आधार लिंक नहीं है (अपूर्ण)' : 'No Aadhaar Linked'}
              </span>
            )}
          </p>
        </div>
        {kycState === 'incomplete' ? (
          <button
            onClick={onOpenEditModal}
            className="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-[11px] shadow-xs flex items-center gap-1 shrink-0"
          >
            <PlusCircle className="w-3 h-3" />
            <span>{language === 'hi' ? 'जोड़ें' : 'Add'}</span>
          </button>
        ) : (
          <span className="text-[10px] text-slate-500 font-semibold shrink-0">100% Encrypted</span>
        )}
      </div>
    </div>
  );
};
