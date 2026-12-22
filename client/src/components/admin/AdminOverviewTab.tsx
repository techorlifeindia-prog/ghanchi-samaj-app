// [GSA-ADM-F-CM-01: Admin Overview Statistics & Demographics Component]
import React, { useEffect, useState, useMemo } from 'react';
import { Users, ShieldCheck, Heart, MapPin, QrCode } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { formatVillage, formatDistrict, formatCity } from '../../data/locationGotraData';
import { AdminMember } from '../../pages/AdminDashboard';
import { SmartQrBox } from '../common/SmartQrBox';
import { LIVE_ORIGIN } from '../../lib/apiBase';

export const AdminOverviewTab: React.FC<{ membersList: AdminMember[] }> = ({ membersList }) => {
  const { language } = useLanguage();
  const isHi = language === 'hi';
  const [matrimonyList, setMatrimonyList] = useState<{ memberId?: string }[]>([]);

  useEffect(() => {
    fetch('/api/matrimony')
      .then((r) => r.json())
      .then((d) => { if (d.success && Array.isArray(d.data)) setMatrimonyList(d.data); })
      .catch(() => {});
  }, []);

  const { kpis, locationCensus } = useMemo(() => {
    const matIds = new Set(matrimonyList.map((p) => p.memberId).filter(Boolean));
    const map = new Map<string, { label: string; sub: string; total: number; verified: number; matrimony: number }>();

    membersList.forEach((m) => {
      const v = formatVillage(m.village, language);
      const d = formatDistrict(m.district, language);
      const c = formatCity(m.city, language);
      const label = v || c || d || (isHi ? 'दर्ज नहीं' : 'Not Specified');
      const sub = v ? (d || c) : d;
      const key = label.toLowerCase();
      if (!map.has(key)) map.set(key, { label, sub, total: 0, verified: 0, matrimony: 0 });
      const row = map.get(key)!;
      row.total++;
      if (m.status === 'verified') row.verified++;
      if (matIds.has(m.id)) row.matrimony++;
    });

    const rows = Array.from(map.values()).sort((a, b) => b.total - a.total);
    const activePlaces = rows.filter((r) => r.label !== (isHi ? 'दर्ज नहीं' : 'Not Specified')).length;

    return {
      locationCensus: rows,
      kpis: [
        { label: isHi ? 'कुल सदस्य' : 'Total Members', val: membersList.length, icon: Users, cls: 'bg-blue-50 text-blue-600 border-blue-100' },
        { label: isHi ? 'सत्यापित सदस्य' : 'Verified', val: membersList.filter((m) => m.status === 'verified').length, icon: ShieldCheck, cls: 'bg-amber-50 text-amber-600 border-amber-100' },
        { label: isHi ? 'वैवाहिक बायोडाटा' : 'Matrimony', val: matrimonyList.length, icon: Heart, cls: 'bg-rose-50 text-rose-600 border-rose-100', fill: true },
        { label: isHi ? 'मूल गाँव / शहर' : 'Villages', val: activePlaces, icon: MapPin, cls: 'bg-emerald-50 text-emerald-600 border-emerald-100' },
      ],
    };
  }, [membersList, matrimonyList, language, isHi]);

  return (
    <div className="flex-1 overflow-y-auto space-y-3 sm:space-y-4 p-2.5 sm:p-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
        {kpis.map(({ label, val, icon: Icon, cls, fill }) => (
          <div key={label} className="ios-glass-card p-3 flex items-center gap-2.5">
            <div className={`w-9 h-9 shrink-0 rounded-xl flex items-center justify-center border ${cls}`}>
              <Icon className={`w-4.5 h-4.5 ${fill ? 'fill-rose-600' : ''}`} />
            </div>
            <div className="min-w-0">
              <span className="block text-lg sm:text-xl font-black text-slate-900 leading-none mb-0.5">{val.toLocaleString()}</span>
              <span className="text-[10.5px] text-slate-500 font-bold leading-tight block truncate">{label}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="ios-glass-card p-3.5 sm:p-5 space-y-3">
        <h3 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
          <MapPin className="w-4.5 h-4.5 text-blue-600 shrink-0" />
          <span>{isHi ? 'मूल गाँव अनुसार सदस्य आंकड़े' : 'Village & City Demographics'}</span>
        </h3>

        <table className="w-full text-xs text-left text-slate-700">
          <thead className="text-[10.5px] font-extrabold uppercase bg-slate-100 text-slate-700">
            <tr>
              <th className="p-2.5 rounded-l-lg">{isHi ? 'गाँव / शहर' : 'Village'}</th>
              <th className="p-2.5 text-center">{isHi ? 'सदस्य' : 'Members'}</th>
              <th className="p-2.5 text-center">{isHi ? 'सत्यापित' : 'Verified'}</th>
              <th className="p-2.5 text-center rounded-r-lg">{isHi ? 'विवाह' : 'Match'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-semibold">
            {locationCensus.length > 0 ? locationCensus.map((row) => (
              <tr key={row.label}>
                <td className="p-2.5">
                  <div className="font-extrabold text-slate-900">{row.label}</div>
                  {row.sub && row.sub !== row.label && <div className="text-[10px] text-slate-400">{row.sub}</div>}
                </td>
                <td className="p-2.5 text-center font-bold text-slate-900">{row.total}</td>
                <td className="p-2.5 text-center font-bold text-emerald-700">{row.verified}</td>
                <td className="p-2.5 text-center font-bold text-rose-600">{row.matrimony}</td>
              </tr>
            )) : (
              <tr>
                <td colSpan={4} className="p-6 text-center text-slate-400 text-xs">{isHi ? 'कोई डेटा उपलब्ध नहीं है' : 'No data available'}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Official Samaj Poster / Sabha Smart QR (Pending Safe Registration) */}
      <div className="ios-glass-card p-3.5 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 bg-gradient-to-r from-amber-50/70 via-white to-blue-50/60 border-amber-200/80">
        <div className="space-y-1.5 text-center sm:text-left">
          <h3 className="font-extrabold text-sm text-slate-900 flex items-center justify-center sm:justify-start gap-1.5">
            <QrCode className="w-4 h-4 text-amber-700" />
            <span>{isHi ? 'समाज सभा / पोस्टर स्मार्ट QR (Pending सुरक्षा सहित)' : 'Official Samaj Sabha / Poster Smart QR'}</span>
          </h3>
          <p className="text-[11px] text-slate-600 font-medium max-w-md leading-relaxed">
            {isHi
              ? 'इस QR को आमंत्रण पत्रिका, बैनर या व्हाट्सएप ग्रुप में लगाएँ। स्कैन करने वाले नए सदस्य अपने OTP से जुड़ेंगे और Admin/गवाह के सत्यापन (Pending Approval) तक संपर्क नंबर सुरक्षित रहेंगे।'
              : 'Print on event banners or share cleanly. New signups enter Pending KYC until verified by an Admin or guarantor.'}
          </p>
        </div>
        <div className="shrink-0">
          <SmartQrBox
            value={`${LIVE_ORIGIN}/?qr=join`}
            size={120}
            downloadName="ghanchi-samaj-sabha-qr.png"
            downloadLabel={isHi ? 'पोस्टर QR डाउनलोड' : 'Download QR'}
          />
        </div>
      </div>
    </div>
  );
};
