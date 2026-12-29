// [GSA-DIR-F-PG: Samaj 2-in-1 Directory & Member Chat Orchestrator]
import React, { useEffect, useRef, useState } from 'react';
import { Search, Users, Loader2, X, ChevronDown, ShieldCheck, MessageCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth, isAdminRole } from '../context/AuthContext';
import { useDirectoryMembers } from '../hooks/useDirectoryMembers';
import { DirectoryMemberCard } from '../components/directory/DirectoryMemberCard';
import { SamajChatPanel, ChatContact } from '../components/layout/SamajChatPanel';
import { useUnreadChatCount } from '../utils/chatPhoneDb';

export const Directory: React.FC<{ initialSearch?: string }> = ({ initialSearch = '' }) => {
  // [GSA-DIR-F-PG-01: Unified Directory Hook, 2-in-1 Tab & Filter State]
  const { t, language } = useLanguage();
  const { user, role } = useAuth();
  const isHi = language === 'hi';
  const [subTab, setSubTab] = useState<'directory' | 'chat'>('directory');
  const [chatPeer, setChatPeer] = useState<ChatContact | null>(null);
  const unreadChat = useUnreadChatCount(user, role, false);
  const [panelUnread, setPanelUnread] = useState(0);
  const badgeCount = subTab === 'chat' ? panelUnread : unreadChat;
  const myId = user?.memberId || user?.id || '';
  const canViewContacts = isAdminRole(role) || user?.kycStatus === 'verified';
  const {
    isLoading,
    totalCount,
    formattedMembers,
    hasMore,
    loadMore,
    searchTerm,
    setSearchTerm,
    selectedGotra,
    setSelectedGotra,
    selectedVillage,
    setSelectedVillage,
    onlyAdmins,
    toggleOnlyAdmins,
    adminCount,
    availableGotras,
    availableVillages,
    hasActiveFilter,
    resetFilters,
  } = useDirectoryMembers(language, initialSearch);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('gsa:fab-visible', { detail: subTab !== 'chat' }));
    return () => { window.dispatchEvent(new CustomEvent('gsa:fab-visible', { detail: true })); };
  }, [subTab]);

  useEffect(() => {
    if (!hasMore || !sentinelRef.current) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) loadMore();
    }, { rootMargin: '250px' });
    io.observe(sentinelRef.current);
    return () => io.disconnect();
  }, [hasMore, loadMore]);

  return (
    <div className="space-y-3 sm:space-y-3.5 max-w-6xl mx-auto pb-24 sm:pb-8">
      {/* [GSA-DIR-F-PG-01.A: 2-in-1 Samaj Directory & Member Chat Switcher] */}
      <div className="ios-glass-card p-1.5 bg-white/85">
        <div className="grid grid-cols-2 gap-1 bg-slate-100 p-0.5 rounded-2xl border border-slate-200/80">
          {[
            { id: 'directory' as const, label: isHi ? `डायरेक्टरी (${totalCount})` : `Directory (${totalCount})`, icon: <Users className="w-4 h-4" />, badge: 0 },
            { id: 'chat' as const, label: isHi ? 'समाज चैट' : 'Samaj Chat', icon: <MessageCircle className="w-4 h-4" />, badge: badgeCount },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                subTab === tab.id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${subTab === tab.id ? 'bg-white text-blue-700' : 'bg-rose-600 text-white'}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'chat' ? (
        <div className="ios-glass-card bg-slate-100/95 h-[calc(100dvh-14.5rem)] lg:h-[calc(100dvh-15rem)] min-h-[240px] flex flex-col overflow-hidden">
          <SamajChatPanel initialPeer={chatPeer} onUnreadChange={setPanelUnread} />
        </div>
      ) : (<>
      {/* [GSA-DIR-F-PG-02: Compact Inline Search & Filter Panel] */}
      <div className="ios-glass-card p-3.5 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shrink-0">
              <Users className="w-4.5 h-4.5" />
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 whitespace-nowrap">
              {language === 'hi' ? 'डायरेक्टरी' : 'Directory'}
            </h2>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-black bg-blue-100/80 text-blue-900 border border-blue-200/80 shrink-0">
              {totalCount} {language === 'hi' ? 'सदस्य' : 'Members'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(adminCount > 0 || onlyAdmins) && (
              <button
                type="button"
                onClick={toggleOnlyAdmins}
                className={`text-[10.5px] font-black px-2 py-1 rounded-xl border flex items-center gap-1 transition-all whitespace-nowrap ${
                  onlyAdmins ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-xs' : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{language === 'hi' ? `एडमिन (${adminCount})` : `Admins (${adminCount})`}</span>
              </button>
            )}
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                title={language === 'hi' ? 'फ़िल्टर हटाएँ' : 'Reset filters'}
                aria-label={language === 'hi' ? 'फ़िल्टर हटाएँ' : 'Reset filters'}
                className="text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 p-1.5 rounded-xl border border-rose-200/80 flex items-center justify-center transition-all shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="col-span-2 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full bg-white/80 border border-slate-200 rounded-xl pl-9 pr-8 py-1.5 text-[11px] sm:text-xs placeholder:text-[10.5px] sm:placeholder:text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={selectedGotra}
            onChange={(e) => setSelectedGotra(e.target.value)}
            className="col-span-1 bg-white/80 border border-slate-200 text-slate-700 rounded-xl px-2.5 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs truncate"
          >
            <option value="">{t('allGotra')}</option>
            {availableGotras.map((g) => (
              <option key={g.value} value={g.value}>
                {language === 'hi' ? g.hi : g.en}
              </option>
            ))}
          </select>

          <select
            value={selectedVillage}
            onChange={(e) => setSelectedVillage(e.target.value)}
            className="col-span-1 bg-white/80 border border-slate-200 text-slate-700 rounded-xl px-2.5 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs truncate"
          >
            <option value="">{language === 'hi' ? 'सभी गाँव' : 'All Villages'}</option>
            {availableVillages.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>
      </div>

      {/* [GSA-DIR-F-PG-03: Directory Cards Grid] */}
      {isLoading ? (
        <div className="ios-glass-card p-12 text-center flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          <p className="text-xs text-slate-500 font-medium">डेटा लोड हो रहा है... (Loading Directory)</p>
        </div>
      ) : totalCount === 0 ? (
        <div className="ios-glass-card p-10 text-center flex flex-col items-center justify-center gap-2">
          <Users className="w-10 h-10 text-slate-300 mb-1" />
          <h3 className="font-bold text-slate-700 text-sm">
            {language === 'hi' ? 'कोई सदस्य नहीं मिला' : 'No Members Found'}
          </h3>
          <p className="text-xs text-slate-400">
            {language === 'hi' ? 'कृपया अन्य गोत्र, गाँव या नाम से खोजें।' : 'Please search with another gotra, village or name.'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4">
            {formattedMembers.map((member) => (
              <DirectoryMemberCard
                key={member.id}
                member={member}
                language={language}
                canViewContacts={canViewContacts}
                onStartChat={member.id !== myId ? (m) => {
                  setChatPeer({ id: m.id, name: m.displayName, gotra: m.gotraDisplay, village: m.nativeLine, city: m.cityLine, avatar: m.avatarUrl, guardianName: m.fatherLine });
                  setSubTab('chat');
                } : undefined}
              />
            ))}
          </div>
          {hasMore && (
            <div ref={sentinelRef} className="flex justify-center pt-2">
              <button
                type="button"
                onClick={loadMore}
                className="px-4 py-2 rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-xs font-extrabold text-blue-700 shadow-2xs flex items-center gap-1.5"
              >
                <ChevronDown className="w-4 h-4" />
                <span>{language === 'hi' ? `और सदस्य दिखाएँ (${formattedMembers.length}/${totalCount})` : `Load More (${formattedMembers.length}/${totalCount})`}</span>
              </button>
            </div>
          )}
        </>
      )}
      </>)}
    </div>
  );
};
