// [GSA-MAT-F-PG] - Matrimonial Bureau & Matchmaker Page Component
import React, { useState, useEffect } from 'react';
import { Heart, Search, Plus } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BiodataModal, MatrimonyProfileItem } from '../components/matrimony/BiodataModal';
import { AddBiodataModal } from '../components/matrimony/AddBiodataModal';
import { GotraExclusionPanel } from '../components/matrimony/GotraExclusionPanel';
import { MatrimonialProfileCard } from '../components/matrimony/MatrimonialProfileCard';
import { getMemberAvatar } from '../utils/avatarHelper';
import { getCachedMatrimony, fetchMatrimony } from '../hooks/useDirectoryMembers';

export const Matrimony: React.FC = () => {
  // [GSA-MAT-F-PG-01: State Management & Auto-synced User Gotra]
  const { language, formatGotra } = useLanguage();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [shortlisted, setShortlisted] = useState<Record<string, boolean>>({});
  const [interestSent, setInterestSent] = useState<Record<string, boolean>>({});
  const [selectedProfileForBiodata, setSelectedProfileForBiodata] = useState<MatrimonyProfileItem | null>(null);
  const [isAddBiodataModalOpen, setIsAddBiodataModalOpen] = useState(false);

  // Filters State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGotra, setSelectedGotra] = useState('');
  const [selectedAge, setSelectedAge] = useState('');

  // Auto-resolve user paternal gotra from active session
  const resolveUserPaternalGotra = (): string => {
    // 1. From authenticated user session gotra
    if (user?.gotra) {
      const g = user.gotra.trim().toLowerCase();
      if (g.includes('bhati') || g.includes('भाटी')) return 'भाटी';
      if (g.includes('borana') || g.includes('बोराणा')) return 'बोराणा';
      if (g.includes('solanki') || g.includes('सोलंकी')) return 'सोलंकी';
      if (g.includes('panwar') || g.includes('पंवार')) return 'पंवार';
      if (g.includes('rathore') || g.includes('राठौड़')) return 'राठौड़';
      if (g.includes('chauhan') || g.includes('चौहान')) return 'चौहान';
      if (g.includes('sisodia') || g.includes('सिसोदिया')) return 'सिसोदिया';
      if (g.includes('parmar') || g.includes('परमार')) return 'परमार';
      if (g.includes('gehlot') || g.includes('गहलोत')) return 'गहलोत';
      return formatGotra(user.gotra) || 'भाटी';
    }
    // 2. From saved member profile
    try {
      const saved = localStorage.getItem('gsa_member_profile');
      if (saved) {
        const p = JSON.parse(saved);
        if (p.gotra) {
          const g = p.gotra.trim().toLowerCase();
          if (g.includes('bhati') || g.includes('भाटी')) return 'भाटी';
          if (g.includes('borana') || g.includes('बोराणा')) return 'बोराणा';
          if (g.includes('solanki') || g.includes('सोलंकी')) return 'सोलंकी';
          if (g.includes('panwar') || g.includes('पंवार')) return 'पंवार';
          if (g.includes('rathore') || g.includes('राठौड़')) return 'राठौड़';
          return p.gotra;
        }
      }
    } catch (e) {}

    // 3. Fallback from User's full name (e.g. "Babulal Bhati")
    if (user?.name) {
      const n = user.name.toLowerCase();
      if (n.includes('bhati') || n.includes('भाटी')) return 'भाटी';
      if (n.includes('borana') || n.includes('बोराणा')) return 'बोराणा';
      if (n.includes('solanki') || n.includes('सोलंकी')) return 'सोलंकी';
      if (n.includes('panwar') || n.includes('पंवार')) return 'पंवार';
      if (n.includes('rathore') || n.includes('राठौड़')) return 'राठौड़';
    }
    return 'भाटी';
  };

  const resolveUserMotherGotra = (): string => {
    try {
      const saved = localStorage.getItem('gsa_member_profile');
      if (saved) {
        const p = JSON.parse(saved);
        if (p.motherGotra) {
          const g = p.motherGotra.trim().toLowerCase();
          if (g.includes('solanki') || g.includes('सोलंकी')) return 'सोलंकी';
          if (g.includes('borana') || g.includes('बोराणा')) return 'बोराणा';
          if (g.includes('bhati') || g.includes('भाटी')) return 'भाटी';
          if (g.includes('panwar') || g.includes('पंवार')) return 'पंवार';
          if (g.includes('rathore') || g.includes('राठौड़')) return 'राठौड़';
          return p.motherGotra;
        }
      }
    } catch (e) {}
    return 'सोलंकी';
  };

  // Samaj Gotra Exclusion State - Auto-synced to logged in user
  const [isGotraRuleActive, setIsGotraRuleActive] = useState(true);
  const [gotraExclusionLevel, setGotraExclusionLevel] = useState<'1' | '2'>('1');
  const [userPaternalGotra, setUserPaternalGotra] = useState<string>(resolveUserPaternalGotra);
  const [userMotherGotra, setUserMotherGotra] = useState<string>(resolveUserMotherGotra);

  useEffect(() => {
    const detected = resolveUserPaternalGotra();
    if (detected && detected !== userPaternalGotra) {
      setUserPaternalGotra(detected);
    }
  }, [user?.gotra, user?.name]);

  const formatProfiles = (list: any[]): MatrimonyProfileItem[] =>
    list.map((p: any) => ({
      id: p.id,
      name: p.name || 'Unknown',
      age: p.age || 25,
      height: p.height || "5'5\"",
      education: p.education || 'N/A',
      profession: p.profession || 'N/A',
      company: p.company || '',
      city: p.city || 'Unknown',
      gotra: p.gotra || '',
      nanihal: p.nanihal || '',
      photo: getMemberAvatar(p.photo, p.gender, p.name),
      status: p.status || 'Available',
      verified: p.verified || false,
      fatherName: p.fatherName || '',
      motherName: p.motherName || '',
    }));

  const [profiles, setProfiles] = useState<MatrimonyProfileItem[]>(() => {
    const snap = getCachedMatrimony();
    return snap ? formatProfiles(snap) : [];
  });
  const [isLoading, setIsLoading] = useState(() => !getCachedMatrimony());

  useEffect(() => {
    let active = true;
    const load = (force = false) => {
      fetchMatrimony(force)
        .then((list) => { if (active && Array.isArray(list)) setProfiles(formatProfiles(list)); })
        .catch((err) => console.error('Failed to fetch matrimony profiles:', err))
        .finally(() => { if (active) setIsLoading(false); });
    };
    load(false);
    const onUpdated = () => load(true);
    window.addEventListener('gsa:members-updated', onUpdated);
    return () => { active = false; window.removeEventListener('gsa:members-updated', onUpdated); };
  }, []);

  // [GSA-MAT-F-PG-02: Gotra Exclusion Filter Logic]
  const checkGotraExcluded = (p: MatrimonyProfileItem) => {
    if (!isGotraRuleActive) return false;
    const pGotra = (p.gotra || '').toLowerCase();
    const pNanihal = (p.nanihal || '').toLowerCase();
    const selfG = (userPaternalGotra || '').toLowerCase();
    const momG = (userMotherGotra || '').toLowerCase();

    if (!selfG) return false;
    let isExcluded = selfG && pGotra.includes(selfG);

    if (gotraExclusionLevel === '2') {
      const matchesMom = momG && pGotra.includes(momG);
      const nanihalMatchesSelf = selfG && pNanihal.includes(selfG);
      const nanihalMatchesMom = momG && pNanihal.includes(momG);
      isExcluded = isExcluded || matchesMom || nanihalMatchesSelf || nanihalMatchesMom;
    }
    return isExcluded;
  };

  const filteredProfiles = profiles.filter((p) => {
    if (isGotraRuleActive && checkGotraExcluded(p)) return false;

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchName = p.name.toLowerCase().includes(q);
      const matchGotra = p.gotra.toLowerCase().includes(q);
      const matchCity = p.city.toLowerCase().includes(q);
      const matchProf = p.profession.toLowerCase().includes(q);
      if (!matchName && !matchGotra && !matchCity && !matchProf) return false;
    }

    if (selectedGotra && p.gotra !== selectedGotra) return false;
    if (selectedAge && p.age > parseInt(selectedAge)) return false;

    return true;
  });

  const toggleShortlist = (id: string) => {
    setShortlisted(prev => ({ ...prev, [id]: !prev[id] }));
    showToast(shortlisted[id] ? (language === 'hi' ? 'शॉर्टलिस्ट से हटाया' : 'Removed from shortlist') : (language === 'hi' ? '⭐ बायोडाटा शॉर्टलिस्ट किया गया!' : '⭐ Profile Shortlisted!'), 'info');
  };

  const handleSendInterest = (id: string) => {
    setInterestSent(prev => ({ ...prev, [id]: true }));
    showToast(language === 'hi' ? '💖 रुचि प्रस्ताव सफलतापूर्वक भेजा गया!' : '💖 Express Interest Request Sent!', 'success');
  };

  return (
    <div className="space-y-3 pb-20 max-w-7xl mx-auto">
      {/* Unified Compact Matrimony Header & Gotra Rule Strip */}
      <div className="ios-glass-card p-2.5 sm:p-3 bg-gradient-to-r from-rose-500/10 via-pink-500/10 to-amber-500/10 border border-rose-200/60 shadow-xs space-y-2">
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 border border-rose-200">
              <Heart className="w-3.5 h-3.5 fill-rose-600" />
            </div>
            <h1 className="text-sm sm:text-base font-black text-slate-900 tracking-tight truncate">
              {language === 'hi' ? 'वैवाहिक मंच' : 'Matrimony Portal'}
            </h1>
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100/90 text-rose-800 border border-rose-200 shrink-0">
              {filteredProfiles.length} {language === 'hi' ? 'रिश्ते' : 'Matches'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsAddBiodataModalOpen(true)}
            className="sm:order-3 px-2.5 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-black text-slate-950 bg-gradient-to-tr from-amber-400 via-amber-300 to-amber-200 hover:from-amber-500 hover:to-amber-400 border border-amber-300 shadow-xs flex items-center gap-1 active:scale-95 shrink-0"
            title={language === 'hi' ? 'नया वैवाहिक बायोडाटा जोड़ें' : 'Add Matrimonial Biodata'}
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span className="whitespace-nowrap">{language === 'hi' ? 'बायोडाटा' : 'Add Biodata'}</span>
          </button>

          <div className="relative w-full sm:w-56 sm:order-2 sm:ml-auto">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={language === 'hi' ? 'नाम, गोत्र या शहर खोजें...' : 'Search Name, Gotra, City...'}
              className="w-full bg-white/95 border border-slate-200 rounded-xl pl-8 pr-3 py-1 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500 shadow-2xs placeholder:text-slate-400 font-medium"
            />
          </div>
        </div>

        {/* 2-Gotra Samaj Rule Strip */}
        <GotraExclusionPanel
          isGotraRuleActive={isGotraRuleActive}
          setIsGotraRuleActive={setIsGotraRuleActive}
          gotraExclusionLevel={gotraExclusionLevel}
          setGotraExclusionLevel={setGotraExclusionLevel}
          userPaternalGotra={userPaternalGotra}
          setUserPaternalGotra={setUserPaternalGotra}
          userMotherGotra={userMotherGotra}
          setUserMotherGotra={setUserMotherGotra}
        />
      </div>

      {/* Profiles Grid */}
      {isLoading ? (
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full"></div>
        </div>
      ) : filteredProfiles.length === 0 ? (
        <div className="ios-glass-card p-12 text-center text-slate-500 space-y-2">
          <p className="text-base font-extrabold">
            {language === 'hi' ? 'कोई बायोडाटा फ़िल्टर से मेल नहीं खाता' : 'No profiles match your current search filters'}
          </p>
          <p className="text-xs font-medium">
            {language === 'hi' ? 'कृपया गोत्र नियम या खोज शब्द बदलकर पुनः प्रयास करें।' : 'Try relaxing 2-Gotra exclusion filters or search keywords.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProfiles.map((p) => (
            <MatrimonialProfileCard
              key={p.id}
              profile={p}
              isShortlisted={!!shortlisted[p.id]}
              isInterestSent={!!interestSent[p.id]}
              onToggleShortlist={toggleShortlist}
              onSendInterest={handleSendInterest}
              onOpenBiodata={(profile) => setSelectedProfileForBiodata(profile)}
            />
          ))}
        </div>
      )}

      {/* Printable Biodata Modal */}
      {selectedProfileForBiodata && (
        <BiodataModal
          profile={selectedProfileForBiodata}
          onClose={() => setSelectedProfileForBiodata(null)}
        />
      )}

      {/* Add Biodata Modal */}
      <AddBiodataModal
        isOpen={isAddBiodataModalOpen}
        onClose={() => setIsAddBiodataModalOpen(false)}
        onSuccess={(newProfile) => setProfiles((prev) => [newProfile, ...prev])}
        defaultGotra={userPaternalGotra}
      />
    </div>
  );
};
