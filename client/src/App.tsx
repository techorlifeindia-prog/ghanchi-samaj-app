// [GSA-APP-F-PG] - Root Application Shell & Tab Router Component
import React, { useEffect, useState } from 'react';
import { fetchMasterLocations } from './data/locationGotraData';
import { prefetchCommunityMembers, prefetchBusinesses, prefetchFamilyTree, prefetchMatrimony, prefetchAdminMembers, prefetchAdminKyc } from './hooks/useDirectoryMembers';
import { Navbar } from './components/layout/Navbar';
import { FloatingAIBot } from './components/layout/FloatingAIBot';
import { AIAssistantModal } from './components/layout/AIAssistantModal';
import { LoginModal } from './components/auth/LoginModal';
import { LoginPage } from './pages/LoginPage';
import { Home } from './pages/Home';
import { FamilyTree } from './pages/FamilyTree';
import { Directory } from './pages/Directory';
import { Matrimony } from './pages/Matrimony';
import { Business } from './pages/Business';
import { ProfileKYC } from './pages/ProfileKYC';
import { AdminDashboard } from './pages/AdminDashboard';
import { LanguageProvider } from './context/LanguageContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { ConfirmProvider } from './context/ConfirmContext';
import { AuthProvider, useAuth, isAdminRole } from './context/AuthContext';
import { VerifiedIdPassModal } from './components/home/VerifiedIdPassModal';

export function MainAppContent() {
  // [GSA-APP-F-PG-01: Navigation Tab Router & Auth State]
  const { isLoggedIn, role } = useAuth();

  // Helper to determine initial main active tab from hash or localStorage
  const getInitialTab = () => {
    try {
      const fullHash = window.location.hash.replace('#', '');
      const mainHash = fullHash.split('/')[0];
      if (['home', 'family', 'directory', 'matrimony', 'business', 'profile', 'admin'].includes(mainHash)) {
        return mainHash;
      }
      const saved = localStorage.getItem('gsa_active_tab');
      if (saved && ['home', 'family', 'directory', 'matrimony', 'business', 'profile', 'admin'].includes(saved)) {
        return saved;
      }
    } catch (e) { }
    return 'home';
  };

  const [activeTab, setActiveTabState] = useState<string>(getInitialTab);
  const [adminTreeTarget, setAdminTreeTarget] = useState<{ id: string; name: string } | null>(null);
  const [aiAdminDraft, setAiAdminDraft] = useState<any>(null);
  const [quickSearch, setQuickSearch] = useState<{ tab: string; query: string } | null>(null);

  useEffect(() => {
    const handleOpenAdminForm = (e: any) => {
      setAiAdminDraft(e.detail || {});
      setActiveTab('admin');
    };
    window.addEventListener('gsa:open-admin-member-form', handleOpenAdminForm);
    return () => window.removeEventListener('gsa:open-admin-member-form', handleOpenAdminForm);
  }, []);

  useEffect(() => {
    fetchMasterLocations().catch(() => { });
    if (isLoggedIn) {
      prefetchCommunityMembers();
      prefetchBusinesses();
      prefetchFamilyTree();
      prefetchMatrimony();
      if (isAdminRole(role)) {
        prefetchAdminMembers();
        prefetchAdminKyc();
      }
    }
  }, [isLoggedIn, role]);

  const setActiveTab = (tab: string) => {
    if (tab !== 'family') setAdminTreeTarget(null);
    setActiveTabState(tab);
    try {
      localStorage.setItem('gsa_active_tab', tab);
      if (tab === 'admin') {
        const sub = localStorage.getItem('gsa_admin_subtab') || 'overview';
        window.location.hash = `admin/${sub}`;
      } else {
        window.location.hash = tab;
      }
    } catch (e) {
      console.error('Failed to save active tab in localStorage', e);
    }
  };

  React.useEffect(() => {
    const handleHashChange = () => {
      const fullHash = window.location.hash.replace('#', '');
      const mainHash = fullHash.split('/')[0];
      if (['home', 'family', 'directory', 'matrimony', 'business', 'profile', 'admin'].includes(mainHash)) {
        setActiveTabState(mainHash);
        localStorage.setItem('gsa_active_tab', mainHash);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  React.useEffect(() => {
    if (isLoggedIn) setActiveTabState(getInitialTab());
  }, [isLoggedIn]);

  const [isAIOpen, setIsAIOpenState] = useState<boolean>(() => {
    try { return sessionStorage.getItem('gsa_ai_open') === '1'; } catch { return false; }
  });
  const setIsAIOpen = (open: boolean) => {
    setIsAIOpenState(open);
    try { sessionStorage.setItem('gsa_ai_open', open ? '1' : '0'); } catch { }
  };
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [loginDefaultTab, setLoginDefaultTab] = useState<'email' | 'whatsapp' | 'admin'>('email');
  const [scannedPassMid, setScannedPassMid] = useState<string | null>(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      return p.get('qr') === 'id' && p.get('mid') ? p.get('mid') : null;
    } catch { }
    return null;
  });

  const closeScannedPass = () => {
    setScannedPassMid(null);
    try {
      if (window.location.search.includes('qr=id')) {
        window.history.replaceState({}, '', `${window.location.pathname}${window.location.hash || ''}`);
      }
    } catch { }
  };

  const { showToast } = useToast();

  useEffect(() => {
    const syncSystemBars = () => {
      const bridge = (window as any).AndroidSystemBar;
      if (!bridge) return;
      const overlays = Array.from(document.querySelectorAll('div.fixed.inset-0'));
      const isFullWhiteMobile = (el: Element) => {
        const cls = el.firstElementChild?.className || '';
        return (cls.includes('bg-white') || cls.includes('bg-slate-100')) && (cls.includes('h-full') || cls.includes('h-[100dvh]')) && window.innerWidth < 1024;
      };
      const hasDarkScrim = overlays.some((el) => {
        const cls = el.className || '';
        return (cls.includes('bg-slate-900') || cls.includes('bg-black')) && !isFullWhiteMobile(el);
      });
      bridge.setLightStatus?.(!hasDarkScrim);
      bridge.setStatusBarVisible?.(isLoggedIn && !hasDarkScrim);
    };
    syncSystemBars();
    const obs = new MutationObserver(syncSystemBars);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, [isLoggedIn, activeTab, isAIOpen]);

  // 🔴 Mandatory First-Load Authentication Check
  if (!isLoggedIn) {
    return (
      <>
        <LoginPage />
        {scannedPassMid && <VerifiedIdPassModal memberIdentifier={scannedPassMid} onClose={closeScannedPass} />}
      </>
    );
  }

  const handleOpenLoginModal = (tab: 'email' | 'whatsapp' | 'admin' = 'email') => {
    setLoginDefaultTab(tab);
    setIsLoginOpen(true);
  };

  const handleUpdateStatus = (memberName: string, newStatus: string) => {
    const statusText = newStatus === 'engaged' ? 'सगाई / Engaged' : 'विवाहित / Married';
    showToast(`✨ Success! ${memberName} updated to ${statusText}.`, 'success');
  };

  return (
    <div className={`min-h-screen bg-slate-100 text-slate-900 flex flex-col ${activeTab === 'admin' ? 'pb-2' : 'pb-20'} lg:pb-0 selection:bg-amber-400 selection:text-slate-950 font-sans`}>
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        openAIBot={() => setIsAIOpen(true)}
        openLoginModal={handleOpenLoginModal}
      />

      <main className={`flex-1 max-w-7xl w-full mx-auto px-1 sm:px-3 ${activeTab === 'admin' ? 'pt-[calc(0.5rem+env(safe-area-inset-top,0px))] lg:pt-2 pb-2' : 'pt-2 pb-28'} lg:pb-10`}>
        {activeTab === 'home' && (
          <Home
            setActiveTab={setActiveTab}
            openAIBot={() => setIsAIOpen(true)}
            onQuickSearch={(tab, query) => { setQuickSearch({ tab, query }); setActiveTab(tab); }}
          />
        )}
        {activeTab === 'family' && (
          <FamilyTree
            targetMember={adminTreeTarget}
            onBackToAdmin={() => { setAdminTreeTarget(null); setActiveTab('admin'); }}
          />
        )}
        {activeTab === 'directory' && <Directory initialSearch={quickSearch?.tab === 'directory' ? quickSearch.query : ''} />}
        {activeTab === 'matrimony' && <Matrimony />}
        {activeTab === 'business' && <Business initialSearch={quickSearch?.tab === 'business' ? quickSearch.query : ''} />}
        {activeTab === 'profile' && <ProfileKYC />}
        {activeTab === 'admin' && (
          isAdminRole(role) ? (
            <AdminDashboard
              onNavigate={setActiveTab}
              onManageFamily={(member) => { setAdminTreeTarget({ id: member.id, name: member.name }); setActiveTab('family'); }}
              aiMemberDraft={aiAdminDraft}
              onClearAiDraft={() => setAiAdminDraft(null)}
            />
          ) : (
            <div className="ios-glass-card p-8 text-center space-y-4 max-w-md mx-auto my-12">
              <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-3xl flex items-center justify-center mx-auto border border-amber-300">🔒</div>
              <h2 className="text-xl font-extrabold text-slate-900">एडमिन अधिकार आवश्यक है</h2>
              <p className="text-xs text-slate-600 font-medium">केवल अधिकृत एडमिन या सुपर एडमिन ही यह डैशबोर्ड खोल सकते हैं।</p>
              <button onClick={() => setActiveTab('home')} className="ios-btn-gold px-6 py-3 rounded-2xl text-xs font-black shadow-md border border-amber-300 w-full">
                🏠 होम पेज पर लौटें
              </button>
            </div>
          )
        )}
      </main>

      {/* Floating Smart AI Bot (WhatsApp Engine Style) */}
      <FloatingAIBot onClick={() => setIsAIOpen(true)} />

      <AIAssistantModal
        isOpen={isAIOpen}
        onClose={() => setIsAIOpen(false)}
        onUpdateStatus={handleUpdateStatus}
      />

      <LoginModal
        isOpen={isLoginOpen}
        onClose={() => setIsLoginOpen(false)}
        defaultTab={loginDefaultTab}
      />
      {scannedPassMid && <VerifiedIdPassModal memberIdentifier={scannedPassMid} onClose={closeScannedPass} />}
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <LanguageProvider>
        <ConfirmProvider>
          <AuthProvider>
            <MainAppContent />
          </AuthProvider>
        </ConfirmProvider>
      </LanguageProvider>
    </ToastProvider>
  );
}

export default App;

