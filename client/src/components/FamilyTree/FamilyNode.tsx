// [GSA-FAM-F-CM-01: Family Node Component]
import React from 'react';
import { Edit3 } from 'lucide-react';
import { FamilyMember, calculateAgeFromDob, formatLifeSpanLabel } from '../../types/family';
import { useLanguage } from '../../context/LanguageContext';
import { getMemberAvatar } from '../../utils/avatarHelper';

interface FamilyNodeProps {
  node: FamilyMember;
  isClickable?: boolean;
  isFocus?: boolean;
  onClick?: (id: string) => void;
  onEdit?: (node: FamilyMember) => void;
}

export const FamilyNode: React.FC<FamilyNodeProps> = ({ node, isClickable = true, isFocus = false, onClick, onEdit }) => {
  const { language } = useLanguage();
  const isFemale = node.gender === 'F';
  
  let borderColor = 'border-slate-200';
  let tagBg = isFemale ? 'bg-pink-500 text-white' : 'bg-blue-600 text-white';
  let extraClasses = '';
  
  if (isFocus) {
    borderColor = 'border-amber-400 ring-4 ring-amber-400/40 bg-gradient-to-br from-amber-500/15 via-amber-100/40 to-white';
    tagBg = 'ios-btn-gold text-slate-900 font-black shadow-sm';
    extraClasses = 'scale-105 z-10 shadow-xl';
  } else if (node.isDeceased) {
    borderColor = 'border-stone-300 bg-stone-50/90';
  } else if (isClickable) {
    borderColor = 'border-amber-200 border-dashed hover:border-amber-400 hover:shadow-md';
  } else {
    borderColor = isFemale ? 'border-pink-300' : 'border-blue-300';
  }

  const avatarSrc = getMemberAvatar(node.avatarUrl, node.gender, node.roleHi || node.roleEn);
  const displayAge = node.isDeceased ? null : (calculateAgeFromDob(node.dob) ?? (node.age ? Number(node.age) : null));
  const deceasedAge = node.isDeceased ? ((node.dob && node.deathDate ? calculateAgeFromDob(node.dob, node.deathDate) : null) ?? (node.age ? Number(node.age) : null)) : null;
  const lifeLabel = node.isDeceased ? formatLifeSpanLabel(node.dob, node.deathDate) : '';
  const cleanDigits = (node.phone || '').replace(/[^0-9]/g, '').slice(-10);
  const formattedPhone =
    cleanDigits.length === 10
      ? `📞 ${cleanDigits.slice(0, 5)}-${cleanDigits.slice(5)}`
      : node.phone
        ? `📞 ${node.phone}`
        : null;
  const fallbackDetail =
    (language === 'hi' ? node.detailsHi : node.detailsEn)?.includes('वर्ष')
      ? null
      : (language === 'hi' ? node.detailsHi : node.detailsEn);

  return (
    <div 
      onClick={() => isClickable && onClick && onClick(node.id)}
      className={`relative bg-white/95 backdrop-blur-md ${isFocus ? 'py-3 px-3.5 w-[148px] sm:w-[172px]' : 'py-2.5 px-2.5 w-[132px] sm:w-[152px]'} shrink-0 snap-start rounded-2xl border text-center flex flex-col items-center justify-center transition-all duration-300 ${isClickable ? 'cursor-pointer hover:scale-[1.03] hover:shadow-lg' : ''} ${borderColor} ${extraClasses} group`}
    >
      {/* Quick Edit Pencil Icon */}
      {onEdit && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit(node);
          }}
          className="absolute top-1.5 right-1.5 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-slate-100 hover:bg-amber-100 text-slate-500 hover:text-amber-900 flex items-center justify-center transition-all opacity-80 group-hover:opacity-100 shadow-2xs z-20 border border-slate-200/80"
          title={language === 'hi' ? 'विवरण बदलें' : 'Edit Member'}
        >
          <Edit3 className="w-3 h-3" />
        </button>
      )}

      {/* Profile Avatar Container - Enhanced Size & Clarity */}
      <div className="relative mb-1.5">
        <img 
          src={avatarSrc} 
          alt={node.nameEn} 
          className={`${isFocus ? 'w-14 h-14 sm:w-16 sm:h-16 ring-3 ring-amber-400/80' : 'w-11 h-11 sm:w-12 sm:h-12 ring-2 ring-amber-200/90'} rounded-full object-cover mx-auto border-2 border-white shadow-md transition-transform duration-300 group-hover:scale-105`} 
        />
        <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1 whitespace-nowrap z-10">
          <span className={`${isFocus ? 'text-[8px] sm:text-[9px] px-2 py-0.5' : 'text-[7.5px] sm:text-[8px] px-1.5 py-0.5'} font-black rounded-full shadow-sm leading-none ${tagBg}`}>
            {language === 'hi' ? node.roleHi : node.roleEn}
          </span>
          {displayAge !== null && displayAge > 0 && (
            <span className="text-[7.5px] sm:text-[8px] font-black px-1.5 py-0.5 rounded-full bg-amber-100/95 text-amber-950 border border-amber-300 shadow-sm leading-none">
              {displayAge} {language === 'hi' ? 'वर्ष' : 'Yr'}
            </span>
          )}
          {node.isDeceased && (
            <span className="text-[7.5px] sm:text-[8px] font-black px-1.5 py-0.5 rounded-full bg-stone-700 text-amber-200 border border-stone-500 shadow-sm leading-none">
              🕯️ {lifeLabel || (language === 'hi' ? 'स्वर्गीय' : 'Late')}{deceasedAge && deceasedAge > 0 ? ` • ${deceasedAge} ${language === 'hi' ? 'वर्ष' : 'Yr'}` : ''}
            </span>
          )}
        </div>
      </div>

      <h4 className={`font-black ${isFocus ? 'text-xs sm:text-sm' : 'text-[11px] sm:text-xs'} text-slate-900 mt-1 leading-tight truncate w-full`}>
        {node.isDeceased && !/^(स्व\.|late\s)/i.test(node.nameHi || '') ? (language === 'hi' ? 'स्व. ' : 'Late ') : ''}{language === 'hi' ? node.nameHi : node.nameEn}
      </h4>
      {formattedPhone ? (
        <a
          href={`tel:${cleanDigits || node.phone}`}
          onClick={(e) => e.stopPropagation()}
          className="text-[8.5px] sm:text-[9.5px] text-blue-700 hover:underline mt-0.5 font-mono font-bold leading-none truncate w-full"
          title={language === 'hi' ? 'कॉल करें' : 'Call'}
        >
          {formattedPhone}
        </a>
      ) : fallbackDetail ? (
        <p className="text-[8px] sm:text-[9px] text-slate-500 mt-0.5 font-semibold leading-none truncate w-full">
          {fallbackDetail}
        </p>
      ) : null}
      {(node.statusHi || node.statusEn) &&
        !((node.statusHi === 'विवाहित' || node.statusEn === 'Married') &&
          ['माता', 'पिता', 'दादाजी', 'दादीजी', 'पति', 'पत्नी', 'पति/पत्नी', 'स्वयं', 'मुखिया', 'सदस्य', 'परिवार सदस्य'].includes(node.roleHi)) && (
        <span className={`inline-block mt-1 text-[7.5px] sm:text-[8px] font-bold px-1.5 py-0.2 rounded shadow-2xs leading-tight ${node.statusColor}`}>
          {language === 'hi' ? node.statusHi : node.statusEn}
        </span>
      )}
      {node.spouseName && (['बेटा', 'बेटी'].includes(node.roleHi) || node.statusEn === 'Engaged') && (
        <span className="inline-block mt-0.5 text-[7.5px] font-extrabold text-rose-800 bg-rose-50 border border-rose-200 px-1.5 py-0.2 rounded-full max-w-full truncate">
          {node.statusEn === 'Engaged' ? '💍' : '💑'} {node.spouseName}
        </span>
      )}
    </div>
  );
};
