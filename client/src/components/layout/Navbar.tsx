// [GSA-NAV-F-CM] - Ghanchi Samaj App Smart Header & Navigation Dock Component
import React from 'react';
import { Home, Users, Heart, Briefcase, Bot, ShieldCheck, LogIn, User, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { SamajEmblem } from '../common/SamajEmblem';
import { getMemberAvatar } from '../../utils/avatarHelper';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  openAIBot: () => void;
  openLoginModal: (defaultTab?: 'email' | 'whatsapp' | 'admin') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, openAIBot, openLoginModal }) => {
  // [GSA-NAV-F-CM-01: Navigation Items & Auth State]
  const { t, language, formatGotra } = useLanguage();
  const { user, role, isLoggedIn } = useAuth();

  const navItems = [
    { id: 'home', label: t('navHome'), icon: Home },
    { id: 'family', label: t('navFamily'), icon: Users },
    { id: 'matrimony', label: t('navMatrimony'), icon: Heart },
    { id: 'directory', label: t('navDirectory'), icon: Users },
    { id: 'business', label: t('navBusiness'), icon: Briefcase },
  ];

  const handleAdminClick = () => {
    if (role === 'admin') {
      setActiveTab('admin');
    } else {
      openLoginModal('admin');
    }
  };

  const rawGotra = user?.gotra?.trim().toLowerCase() || '';
  const gotraName = formatGotra(user?.gotra);
  const baseName = user?.name?.trim() || (language === 'hi' ? 'समाज बंधु' : 'Member');
  const baseLower = baseName.toLowerCase();
  const alreadyHasGotra = (rawGotra && baseLower.includes(rawGotra)) || (gotraName && baseLower.includes(gotraName.toLowerCase()));
  const displayNameWithGotra = user?.name && gotraName && !alreadyHasGotra
    ? `${baseName} ${gotraName}`
    : baseName;
  const userInitial = displayNameWithGotra ? displayNameWithGotra.charAt(0).toUpperCase() : null;

  return (
    <>
      {/* [GSA-NAV-F-CM-02: iOS 18 Light Glass Smart Header Bar] */}
      <header className="sticky top-0 z-40 ios-glass-nav text-slate-900 transition-all border-b border-slate-200/70 shadow-xs">
        <div className="max-w-7xl mx-auto px-[2px]">

          {/* Top Row: Smart User Identity | Admin & Profile Avatar */}
          <div className="flex items-center justify-between h-14 sm:h-16 gap-2">

            {/* Left: Smart User Identity & Samaj Emblem */}
            <div
              id="nav-header-logo"
              data-nav="home"
              data-testid="nav-header-logo"
              aria-label="Shree Ghanchi Samaj Home"
              className="flex items-center gap-2.5 cursor-pointer group min-w-0"
              onClick={() => setActiveTab('home')}
            >
              <SamajEmblem
                size="md"
                variant="ghani"
                className="group-hover:scale-105 transition-transform"
              />

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h2 className="font-black text-sm sm:text-base text-slate-900 leading-tight truncate">
                    {displayNameWithGotra}
                  </h2>
                  {user?.kycStatus === 'verified' && (
                    <span title={language === 'hi' ? 'सत्यापित समाज सदस्य' : 'Verified Community Member'} className="flex items-center shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-500 fill-emerald-100" />
                    </span>
                  )}
                </div>
                <p className="text-[10px] sm:text-[10.5px] text-slate-500 font-semibold tracking-tight truncate flex items-center gap-1 mt-0.5">
                  <span>🚩</span>
                  <span>{t('appTitle')}</span>
                  {user?.memberId && (
                    <>
                      <span className="text-slate-300">•</span>
                      <span className="font-mono text-[9.5px] sm:text-[10px] text-amber-900/90 font-bold bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200/80">
                        {user.memberId}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Right: Admin Button + Smart Profile Avatar */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {role === 'admin' && (
                <button
                  id="nav-btn-admin"
                  data-nav="admin"
                  data-testid="nav-btn-admin"
                  aria-label="Admin Control Panel"
                  onClick={handleAdminClick}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 transition-all border shadow-xs ${activeTab === 'admin'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-amber-100/80 text-amber-950 border-amber-300 hover:bg-amber-200/80'
                    }`}
                  title="व्यवस्थापक कंट्रोल"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />
                  <span className="hidden sm:inline font-black">एडमिन</span>
                </button>
              )}

              {/* Smart Profile Avatar & KYC Status Pill */}
              <button
                id="nav-btn-profile"
                data-nav="profile"
                data-testid="nav-btn-profile"
                aria-label="Profile and KYC Page"
                onClick={() => setActiveTab('profile')}
                className={`relative flex items-center gap-2 p-1 sm:px-2.5 sm:py-1.5 rounded-2xl border transition-all active:scale-95 ${activeTab === 'profile'
                  ? 'bg-amber-100/90 text-amber-950 border-amber-400 shadow-sm'
                  : 'bg-white/90 text-slate-800 border-slate-200/90 hover:bg-slate-100 shadow-xs'
                  }`}
                title={language === 'hi' ? 'मेरी प्रोफ़ाइल (KYC)' : 'My Profile (KYC)'}
              >
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 text-slate-950 flex items-center justify-center font-black text-xs shadow-xs shrink-0 border border-amber-400 overflow-hidden">
                  <img
                    src={getMemberAvatar(user?.photoUrl, 'M')}
                    alt={displayNameWithGotra}
                    className="w-full h-full object-cover"
                  />
                </div>

                <span
                  className={`absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${user?.kycStatus === 'verified'
                    ? 'bg-emerald-500'
                    : user?.kycStatus === 'rejected'
                      ? 'bg-rose-500'
                      : 'bg-amber-500'
                    }`}
                  title={
                    user?.kycStatus === 'verified'
                      ? 'सत्यापित सदस्य (Verified)'
                      : 'सत्यापन लंबित (KYC Pending)'
                  }
                />

                <span className="hidden md:inline text-xs font-bold text-slate-800">
                  {language === 'hi' ? 'प्रोफ़ाइल' : 'Profile'}
                </span>
              </button>
            </div>

          </div>

          {/* Desktop Navigation Row */}
          <div className="hidden lg:flex items-center justify-center pb-3 border-t border-slate-200/40 pt-2.5">
            <nav className="flex items-center gap-1 bg-white/70 p-1.5 rounded-2xl border border-slate-200/80 backdrop-blur-md shadow-sm">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    id={`nav-desktop-${item.id}`}
                    data-nav={item.id}
                    data-testid={`nav-desktop-${item.id}`}
                    aria-label={item.label}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${isActive
                      ? 'ios-btn-primary shadow-md scale-105'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

        </div>
      </header>

      {/* [GSA-NAV-F-CM-03: Floating iOS 18 Light Glass Mobile Bottom Dock (5 Clean Tabs)] */}
      {activeTab !== 'admin' && (
        <div className="lg:hidden fixed bottom-2.5 left-[10px] right-[10px] z-50">
          <nav className="ios-glass-dock rounded-3xl p-2 flex justify-around items-center">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-mobile-${item.id}`}
                  data-nav={item.id}
                  data-testid={`nav-mobile-${item.id}`}
                  aria-label={item.label}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center py-1.5 px-3 rounded-2xl transition-all ${isActive ? 'bg-blue-600 text-white font-extrabold shadow-md scale-105' : 'text-slate-500 hover:text-slate-900'
                    }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span className="text-[10px] mt-0.5 tracking-tight font-bold">
                    {item.label.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </>
  );
};
