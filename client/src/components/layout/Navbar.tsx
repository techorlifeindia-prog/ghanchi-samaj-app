// [GSA-NAV-F-CM] - Ghanchi Samaj App Smart Header & Navigation Dock Component
import React from 'react';
import { Home, Users, Heart, Briefcase, ShieldCheck, User, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth, isAdminRole } from '../../context/AuthContext';
import { SamajEmblem } from '../common/SamajEmblem';
import { getMemberAvatar } from '../../utils/avatarHelper';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  openAIBot?: () => void;
  openLoginModal?: (defaultTab?: 'email' | 'whatsapp' | 'admin') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab }) => {
  // [GSA-NAV-F-CM-01: Navigation Items & Auth Identity]
  const { t, language, formatGotra } = useLanguage();
  const { user, role } = useAuth();
  const isHi = language === 'hi';

  const navItems = [
    { id: 'home', label: t('navHome'), icon: Home },
    { id: 'family', label: t('navFamily'), icon: Users },
    { id: 'matrimony', label: t('navMatrimony'), icon: Heart },
    { id: 'directory', label: t('navDirectory'), icon: Users },
    { id: 'business', label: t('navBusiness'), icon: Briefcase },
  ];

  const isSuperAdmin = role === 'super_admin';
  const isAnyAdmin = isAdminRole(role);
  const gotraName = formatGotra(user?.gotra);
  const baseName = user?.name?.trim() || (isHi ? 'समाज बंधु' : 'Member');
  const hasGotra = [user?.gotra?.trim().toLowerCase(), gotraName.toLowerCase()].some((g) => g && baseName.toLowerCase().includes(g));
  const displayName = isSuperAdmin
    ? (isHi ? 'मुख्य व्यवस्थापक (Super Admin)' : 'Super Admin')
    : (user?.name && gotraName && !hasGotra ? `${baseName} ${gotraName}` : baseName);
  const isVerified = isSuperAdmin || user?.kycStatus === 'verified';

  const isHome = activeTab === 'home';

  return (
    <>
      {/* [GSA-NAV-F-CM-02: Smart Compact Header (Rich on Home, Slim on Inner Mobile Tabs)] */}
      <header className={`${activeTab === 'admin' ? 'hidden lg:block' : ''} sticky top-0 z-40 ios-glass-nav text-slate-900 border-b border-slate-200/70 shadow-xs`}>
        <div className="max-w-7xl mx-auto px-1.5 sm:px-2">
          <div className={`flex items-center justify-between ${isHome ? 'h-12 sm:h-14' : 'h-10 sm:h-14'} gap-2`}>
            <div id="nav-header-logo" data-nav="home" onClick={() => setActiveTab('home')} className="flex items-center gap-2 cursor-pointer group min-w-0">
              <SamajEmblem size="sm" variant="ghani" className={`group-hover:scale-105 transition-transform ${!isHome ? 'scale-90 sm:scale-100' : ''}`} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h2 className={`font-black ${isHome ? 'text-sm sm:text-base' : 'text-xs sm:text-base'} text-slate-900 leading-normal truncate`}>{displayName}</h2>
                  {isVerified && <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-500 fill-emerald-100 shrink-0" />}
                </div>
                <p className={`${isHome ? 'flex' : 'hidden sm:flex'} text-[10px] sm:text-[10.5px] text-slate-500 font-semibold tracking-tight truncate items-center gap-1 mt-0.5`}>
                  <span>🚩</span><span>{t('appTitle')}</span>
                  {user?.memberId && (
                    <>
                      <span className="text-slate-300">•</span>
                      <span className="font-mono text-[9.5px] sm:text-[10px] text-amber-900/90 font-bold bg-amber-50 px-1.5 rounded border border-amber-200/80">{user.memberId}</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {isAnyAdmin && (
                <button
                  id="nav-btn-admin"
                  data-nav="admin"
                  onClick={() => setActiveTab(activeTab === 'admin' ? 'home' : 'admin')}
                  className={`${isHome ? 'px-2.5 py-1.5 text-xs' : 'px-2 py-1 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs'} rounded-xl font-black flex items-center gap-1 transition-all border shadow-xs ${
                    activeTab === 'admin' ? 'bg-blue-600 text-white border-blue-600' : 'bg-amber-100/80 text-amber-950 border-amber-300 hover:bg-amber-200/80'
                  }`}
                >
                  {activeTab === 'admin' ? (
                    <><Home className="w-3.5 h-3.5 text-white" /><span className="font-black">{isHi ? 'होम' : 'Home'}</span></>
                  ) : (
                    <><ShieldCheck className="w-3.5 h-3.5 text-amber-700" /><span className="font-black">{isHi ? 'डैशबोर्ड' : 'Admin'}</span></>
                  )}
                </button>
              )}

              <button
                id="nav-btn-profile"
                data-nav="profile"
                onClick={() => setActiveTab('profile')}
                className={`relative flex items-center gap-2 ${isHome ? 'p-1' : 'p-0.5 sm:p-1'} sm:px-2.5 sm:py-1.5 rounded-2xl border transition-all active:scale-95 ${
                  activeTab === 'profile' ? 'bg-amber-100/90 text-amber-950 border-amber-400 shadow-sm' : 'bg-white/90 text-slate-800 border-slate-200/90 hover:bg-slate-100 shadow-xs'
                }`}
                title={isHi ? 'मेरी प्रोफ़ाइल (KYC)' : 'My Profile (KYC)'}
              >
                <div className={`${isHome ? 'w-9 h-9' : 'w-7 h-7 sm:w-9 sm:h-9'} sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 text-slate-950 flex items-center justify-center shrink-0 border border-amber-400 overflow-hidden`}>
                  {isSuperAdmin ? <User className="w-5 h-5 text-slate-950" /> : <img src={getMemberAvatar(user?.photoUrl, 'M')} alt={displayName} className="w-full h-full object-cover" />}
                </div>
                <span className={`absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${isVerified ? 'bg-emerald-500' : user?.kycStatus === 'rejected' ? 'bg-rose-500' : 'bg-amber-500'}`} />
                <span className="hidden md:inline text-xs font-bold text-slate-800">{isHi ? 'प्रोफ़ाइल' : 'Profile'}</span>
              </button>
            </div>
          </div>

          <div className="hidden lg:flex items-center justify-center pb-3 border-t border-slate-200/40 pt-2.5">
            <nav className="flex items-center gap-1 bg-white/70 p-1.5 rounded-2xl border border-slate-200/80 backdrop-blur-md shadow-sm">
              {navItems.map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button key={id} id={`nav-desktop-${id}`} data-nav={id} onClick={() => setActiveTab(id)} className={`flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${active ? 'ios-btn-primary shadow-md scale-105' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>
                    <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-slate-500'}`} />{label}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      {/* [GSA-NAV-F-CM-03: Floating Glass Mobile Bottom Dock] */}
      {activeTab !== 'admin' && (
        <div className="lg:hidden fixed bottom-2.5 left-[10px] right-[10px] z-50">
          <nav className="ios-glass-dock rounded-3xl p-2 flex justify-around items-center">
            {navItems.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button key={id} id={`nav-mobile-${id}`} data-nav={id} onClick={() => setActiveTab(id)} className={`flex flex-col items-center py-1.5 px-3 rounded-2xl transition-all ${active ? 'bg-blue-600 text-white font-extrabold shadow-md scale-105' : 'text-slate-500 hover:text-slate-900'}`}>
                  <Icon className={`w-5 h-5 ${active ? 'text-white' : 'text-slate-400'}`} />
                  <span className="text-[10px] mt-0.5 tracking-tight font-bold">{label.split(' ')[0]}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </>
  );
};
