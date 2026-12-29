// [GSA-NAV-F-CM] - Ghanchi Samaj App Smart Header & Navigation Dock Component
import React, { useEffect, useState } from 'react';
import { Home, Users, Heart, Briefcase, ShieldCheck, User, CheckCircle2, GitFork } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth, isAdminRole } from '../../context/AuthContext';
import { SamajEmblem } from '../common/SamajEmblem';
import { getMemberAvatar } from '../../utils/avatarHelper';
import { useUnreadChatCount } from '../../utils/chatPhoneDb';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  openAIBot?: () => void;
  openLoginModal?: (defaultTab?: 'email' | 'whatsapp' | 'admin') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab }) => {
  // [GSA-NAV-F-CM-01: Navigation Items & Auth Identity]
  const { t, language, formatNameWithGotra } = useLanguage();
  const { user, role } = useAuth();
  const unreadChat = useUnreadChatCount(user, role);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const isHi = language === 'hi';

  useEffect(() => {
    const isTextInput = (el: Element | null) =>
      el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'date', 'file', 'button', 'submit', 'range', 'color'].includes(el.type));
    let maxH = window.visualViewport?.height || window.innerHeight;
    const sync = () => {
      const vh = window.visualViewport?.height || window.innerHeight;
      if (vh > maxH) maxH = vh;
      setKeyboardOpen(isTextInput(document.activeElement) || maxH - vh > 140);
    };
    window.addEventListener('focusin', sync);
    window.addEventListener('focusout', sync);
    window.visualViewport?.addEventListener('resize', sync);
    return () => {
      window.removeEventListener('focusin', sync);
      window.removeEventListener('focusout', sync);
      window.visualViewport?.removeEventListener('resize', sync);
    };
  }, []);

  const navItems = [
    { id: 'home', label: t('navHome'), icon: Home },
    { id: 'family', label: t('navFamily'), icon: GitFork },
    { id: 'matrimony', label: t('navMatrimony'), icon: Heart },
    { id: 'directory', label: t('navDirectory'), icon: Users },
    { id: 'business', label: t('navBusiness'), icon: Briefcase },
  ];

  const isSuperAdmin = role === 'super_admin';
  const isAnyAdmin = isAdminRole(role);
  const displayName = isSuperAdmin
    ? (isHi ? 'मुख्य व्यवस्थापक (Super Admin)' : 'Super Admin')
    : (user?.name?.trim() ? formatNameWithGotra(user.name, user?.gotra) : (isHi ? 'समाज बंधु' : 'Member'));
  const isVerified = isSuperAdmin || user?.kycStatus === 'verified';
  const liquidActivePill = 'bg-gradient-to-b from-blue-500 via-blue-600 to-indigo-600 text-white font-extrabold shadow-[0_6px_18px_rgba(37,99,235,0.34),inset_0_1px_0_rgba(255,255,255,0.45)]';

  return (
    <>
      {/* [GSA-NAV-F-CM-02: Uniform Apple Glass Header Across All Non-Admin Tabs] */}
      <header className={`${activeTab === 'admin' ? 'hidden lg:block' : ''} sticky top-0 z-40 ios-glass-nav text-slate-900 border-b border-slate-200/70 shadow-xs pt-[env(safe-area-inset-top,0px)]`}>
        <div className="max-w-7xl mx-auto px-3 sm:px-4">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-2 py-1">
            <div id="nav-header-logo" data-nav="home" onClick={() => setActiveTab('home')} className="flex items-center gap-2.5 cursor-pointer group min-w-0">
              <SamajEmblem size="sm" variant="ghani" className="group-hover:scale-105 transition-transform" />
              <div className="min-w-0">
                <div className="flex items-center gap-1 min-w-0">
                  <h2 className="font-black text-[15.5px] sm:text-lg text-slate-900 leading-tight truncate">{displayName}</h2>
                  {isVerified && <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-500 fill-emerald-100 shrink-0" />}
                </div>
                <p className="flex text-[10px] sm:text-[11px] text-slate-500 font-semibold tracking-tight truncate items-center gap-1 mt-0.5">
                  <span>{t('appTitle')}</span>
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
                  className={`px-2 py-1 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs rounded-xl font-black flex items-center gap-1 transition-all border shadow-xs ${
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
                className={`relative flex items-center gap-2 p-0.5 sm:px-2 sm:py-1 rounded-full border transition-all active:scale-95 ${
                  activeTab === 'profile' ? 'bg-amber-100/90 text-amber-950 border-amber-400 shadow-sm' : 'bg-white/95 text-slate-800 border-slate-200/90 hover:bg-slate-100 shadow-xs'
                }`}
                title={isHi ? 'मेरी प्रोफ़ाइल (KYC)' : 'My Profile (KYC)'}
              >
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-amber-500 to-amber-300 text-slate-950 flex items-center justify-center shrink-0 border border-amber-400 overflow-hidden">
                  {isSuperAdmin ? <User className="w-5 h-5 text-slate-950" /> : <img src={getMemberAvatar(user?.photoUrl, 'M')} alt={displayName} className="w-full h-full object-cover" />}
                </div>
                <span className={`absolute top-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${isVerified ? 'bg-emerald-500' : user?.kycStatus === 'rejected' ? 'bg-rose-500' : 'bg-amber-500'}`} />
                <span className="hidden md:inline text-xs font-bold text-slate-800 pr-1">{isHi ? 'प्रोफ़ाइल' : 'Profile'}</span>
              </button>
            </div>
          </div>

          <div className="hidden lg:flex items-center justify-center pb-3 border-t border-white/50 pt-2.5">
            <nav className="ios-glass-dock flex items-center gap-1 p-1.5 rounded-2xl">
              {navItems.map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button key={id} id={`nav-desktop-${id}`} data-nav={id} onClick={() => setActiveTab(id)} className={`relative flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${active ? `${liquidActivePill} scale-105` : 'text-slate-700 hover:bg-white/60 hover:text-slate-950'}`}>
                    <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-slate-500'}`} />{label}
                    {id === 'directory' && unreadChat > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[9.5px] font-black">{unreadChat}</span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      {/* [GSA-NAV-F-CM-03: Apple iOS Floating Liquid Glass Mobile Bottom Dock] */}
      {activeTab !== 'admin' && !keyboardOpen && (
        <div
          className="lg:hidden fixed left-3 right-3 z-50"
          style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
        >
          <nav className="ios-glass-dock rounded-[26px] p-1.5 grid grid-cols-5 gap-1 items-center">
            {navItems.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  id={`nav-mobile-${id}`}
                  data-nav={id}
                  onClick={() => setActiveTab(id)}
                  className={`relative flex flex-col items-center justify-center py-1.5 px-1 rounded-[20px] transition-all active:scale-95 ${
                    active ? liquidActivePill : 'text-slate-700 hover:bg-white/60 hover:text-slate-950'
                  }`}
                >
                  {id === 'directory' && unreadChat > 0 && (
                    <span className="absolute top-0.5 right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center border border-white">
                      {unreadChat > 9 ? '9+' : unreadChat}
                    </span>
                  )}
                  <Icon
                    strokeWidth={active ? 2.4 : 2}
                    className={`w-[19px] h-[19px] ${active ? 'text-white' : id === 'matrimony' ? 'text-rose-500' : 'text-slate-600'}`}
                  />
                  <span className="text-[10px] mt-0.5 tracking-tight font-bold truncate max-w-full">{label.split(' ')[0]}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </>
  );
};
