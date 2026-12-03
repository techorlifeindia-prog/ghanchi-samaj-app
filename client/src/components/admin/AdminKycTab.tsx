// [GSA-ADM-F-CM-02: Admin KYC Verification Queue Tab Component]
import React from 'react';
import { ShieldCheck, CheckCircle2, XCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { formatGotra, formatVillage, formatDistrict, formatCity } from '../../data/locationGotraData';

interface AdminKycTabProps {
  kycQueue: any[];
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

export const AdminKycTab: React.FC<AdminKycTabProps> = ({ kycQueue, onApprove, onReject }) => {
  const { language } = useLanguage();
  const isHi = language === 'hi';

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200/60 p-3 sm:p-4 bg-white/40">
        <div className="min-w-0">
          <h3 className="font-extrabold text-sm sm:text-lg text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0" />
            <span className="truncate">{isHi ? 'KYC सत्यापन कतार' : 'Pending KYC Queue'}</span>
          </h3>
          <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
            {isHi ? 'सदस्य पहचान व विवरण जांचकर स्वीकृत करें' : 'Review member details & Aadhaar submissions'}
          </p>
        </div>
        <span className="ios-badge-gotra text-xs font-bold px-3 py-1 rounded-full shrink-0">
          {kycQueue.length} {isHi ? 'लंबित' : 'Pending'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4">
        {kycQueue.length === 0 ? (
          <div className="p-8 text-center text-slate-500 font-medium text-xs">
            ✅ {isHi ? 'सभी लंबित KYC आवेदन स्वीकृत हो चुके हैं!' : 'All pending KYC applications approved!'}
          </div>
        ) : (
          <div className="space-y-3">
            {kycQueue.map((item) => {
              const loc = [
                formatVillage(item.village, language),
                formatDistrict(item.district, language),
                formatCity(item.city, language),
              ].filter((v, i, a) => v && a.indexOf(v) === i).join(', ');
              const meta = [
                item.phone && `📱 ${item.phone}`,
                loc && `📍 ${loc}`,
                `🕒 ${item.submittedDate || (isHi ? 'लंबित' : 'Pending')}`,
              ].filter(Boolean).join(' • ');

              return (
                <div key={item.id} className="bg-white/90 p-3.5 sm:p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="font-extrabold text-slate-900 text-sm">{item.name}</h4>
                      {item.gotra && (
                        <span className="ios-badge-gotra text-[10px] font-extrabold px-2 py-0.5 rounded-md">
                          {formatGotra(item.gotra, language)}
                        </span>
                      )}
                      <span className={`text-[10px] px-2 py-0.5 rounded border font-bold ${item.aadhaarMasked ? 'font-mono bg-slate-100 text-slate-700 border-slate-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                        {item.aadhaarMasked || (isHi ? 'आधार संलग्न नहीं' : 'No Aadhaar')}
                      </span>
                    </div>
                    {item.fatherName && (
                      <p className="text-[11px] text-slate-600 font-semibold">
                        {isHi ? `पिता: ${item.fatherName}` : `Father: ${item.fatherName}`}
                      </p>
                    )}
                    <p className="text-xs text-slate-500 font-medium">{meta}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => onApprove(item.id)} className="ios-btn-primary text-xs px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 shadow-sm">
                      <CheckCircle2 className="w-4 h-4" />{isHi ? 'स्वीकार करें' : 'Approve'}
                    </button>
                    <button onClick={() => onReject(item.id)} className="bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 border border-rose-200">
                      <XCircle className="w-4 h-4" />{isHi ? 'अस्वीकार करें' : 'Reject'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
