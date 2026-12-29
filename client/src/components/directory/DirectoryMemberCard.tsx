// [GSA-DIR-F-CM-02: Samaj Directory Member Card Component]
import React from 'react';
import { MapPin, Briefcase, PhoneCall, Home as HomeIcon, User as UserIcon, MessageCircle, MessageSquare, Phone, CheckCircle2, Heart, ShieldCheck } from 'lucide-react';
import { FormattedDirectoryMember } from '../../hooks/useDirectoryMembers';

interface DirectoryMemberCardProps {
  member: FormattedDirectoryMember;
  language: 'hi' | 'en';
  canViewContacts?: boolean;
  onStartChat?: (member: FormattedDirectoryMember) => void;
}

export const DirectoryMemberCard: React.FC<DirectoryMemberCardProps> = ({ member, language, canViewContacts = true, onStartChat }) => {
  const detailRows = [
    { icon: Heart, color: 'text-rose-500', label: member.spouseLabel || '', value: member.spouseLine },
    { icon: UserIcon, color: 'text-amber-600', label: member.fatherLabel, value: member.fatherLine },
    { icon: HomeIcon, color: 'text-emerald-600', label: language === 'hi' ? 'मूल गाँव:' : 'Native:', value: member.nativeLine },
    { icon: MapPin, color: 'text-rose-500', label: language === 'hi' ? 'वर्तमान:' : 'Current:', value: member.cityLine },
    { icon: Briefcase, color: 'text-blue-600', label: language === 'hi' ? 'व्यवसाय:' : 'Biz:', value: member.professionLine },
  ].filter((row) => Boolean(row.value));

  const waMessage = encodeURIComponent(
    language === 'hi'
      ? 'जय श्री लिखमीदास जी! सादर प्रणाम, घाँची समाज डायरेक्टरी से संपर्क कर रहे हैं।'
      : 'Jai Shree Likhmidas Ji! Greetings from Ghanchi Samaj Directory.'
  );

  return (
    <div className="ios-list-card p-3.5 sm:p-5 flex items-center justify-between gap-2.5 sm:gap-4 hover:border-amber-300 transition-colors rounded-3xl">
      {/* [GSA-DIR-F-CM-02.A: Avatar & Honorific Identity Details] */}
      <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 border-white shadow-md shrink-0 bg-amber-50 ring-2 ring-amber-200/80">
          <img src={member.avatarUrl} alt={member.displayName} className="w-full h-full object-cover" />
        </div>

        <div className="space-y-0.5 sm:space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className="font-extrabold text-sm sm:text-base text-slate-900 leading-snug">
              {member.displayName}
            </h3>
            {member.isVerified && (
              <span
                title={language === 'hi' ? 'सत्यापित समाज सदस्य' : 'Verified Community Member'}
                className="inline-flex items-center shrink-0"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </span>
            )}
            {!member.nameHasGotra && (
              <span className="inline-flex items-center text-[9px] sm:text-[10px] font-black px-2 py-0.2 sm:py-0.5 rounded-full bg-amber-100/80 text-amber-950 border border-amber-300 shadow-2xs">
                {member.gotraDisplay}
              </span>
            )}
            {member.isAdmin && (
              <span className="inline-flex items-center gap-0.5 text-[9px] sm:text-[10px] font-black px-2 py-0.2 sm:py-0.5 rounded-full bg-amber-400/20 text-amber-950 border border-amber-400 shadow-2xs">
                <ShieldCheck className="w-3 h-3 text-amber-700" />
                {language === 'hi' ? 'एडमिन' : 'Admin'}
              </span>
            )}
          </div>

          {detailRows.map((row) => {
            const IconComponent = row.icon;
            return (
              <p key={row.label} className="text-[11px] sm:text-xs text-slate-600 flex items-center gap-1 font-medium leading-normal min-w-0">
                <IconComponent className={`w-3 h-3 ${row.color} shrink-0`} />
                <span className="text-slate-400 font-normal text-[10px] sm:text-[11px] shrink-0">{row.label}</span>
                <span className="font-semibold text-slate-800 break-words">{row.value}</span>
              </p>
            );
          })}
        </div>
      </div>

      {/* [GSA-DIR-F-CM-02.B: Compact Right-Side Contact & WhatsApp Capsule] */}
      <div className="flex flex-col items-end justify-center gap-1.5 shrink-0 self-center pl-1.5 sm:pl-3">
        {!canViewContacts && member.hasPhone ? (
          <span className="text-[9.5px] sm:text-[10px] text-amber-800 bg-amber-50 px-2.5 py-1 rounded-xl font-bold border border-amber-200/80 text-right">
            🔒 {language === 'hi' ? 'KYC बाद दिखेगा' : 'Verify to view'}
          </span>
        ) : member.hasPhone && member.displayPhone ? (
          <>
            <a
              href={`tel:${member.cleanPhone}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-blue-50/95 hover:bg-blue-100 text-blue-900 border border-blue-200/90 shadow-2xs transition-all group/phone"
              title={language === 'hi' ? 'कॉल करने के लिए क्लिक करें' : 'Click to call'}
            >
              <Phone className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-blue-600 group-hover/phone:scale-110 transition-transform" />
              <span className="font-mono text-[10px] sm:text-xs font-black tracking-tight text-blue-950">
                {member.displayPhone}
              </span>
            </a>

            <div className="flex items-center gap-1.5">
              {onStartChat && (
                <button
                  type="button"
                  onClick={() => onStartChat(member)}
                  className="p-1.5 sm:p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-all active:scale-95 hover:shadow-md flex items-center justify-center"
                  title={language === 'hi' ? 'ऐप में चैट करें' : 'In-App Chat'}
                >
                  <MessageSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                </button>
              )}
              <a
                href={`tel:${member.cleanPhone}`}
                className="p-1.5 sm:p-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-all active:scale-95 hover:shadow-md flex items-center justify-center"
                title={language === 'hi' ? 'फ़ोन कॉल करें' : 'Voice Call'}
              >
                <PhoneCall className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
              </a>
              <a
                href={`https://wa.me/91${member.cleanPhone}?text=${waMessage}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 sm:p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all active:scale-95 hover:shadow-md flex items-center justify-center"
                title="WhatsApp पर मैसेज भेजें"
              >
                <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
              </a>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-end gap-1">
            {onStartChat && (
              <button
                type="button"
                onClick={() => onStartChat(member)}
                className="px-2.5 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black flex items-center gap-1 shadow-xs active:scale-95"
              >
                <MessageSquare className="w-3 h-3" />
                <span>{language === 'hi' ? 'चैट' : 'Chat'}</span>
              </button>
            )}
            <span className="text-[9.5px] sm:text-[10px] text-slate-400 bg-slate-100/90 px-2.5 py-1 rounded-xl font-medium border border-slate-200/60">
              {language === 'hi' ? 'नंबर उपलब्ध नहीं' : 'No Phone'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
