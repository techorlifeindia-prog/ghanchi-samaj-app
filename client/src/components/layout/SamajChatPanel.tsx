// [GSA-CHT-F-PNL: Phone-First Member-to-Member Smart Chat Panel]
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Loader2, Lock, PhoneCall, Search, Send, Smartphone, Trash2 } from 'lucide-react';
import { prepareBilingualQuery, scoreBilingualFields } from '@shared/types';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth, getActorHeaders, isAdminRole } from '../../context/AuthContext';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { ActionMenu } from '../common/ActionMenu';
import { fetchCommunityMembers } from '../../hooks/useDirectoryMembers';
import { formatGotra, formatVillage } from '../../data/locationGotraData';
import { getMemberAvatar } from '../../utils/avatarHelper';
import {
  PhoneChatMessage,
  clearPhoneThread,
  countUnreadMessages,
  getChatReadMap,
  loadPhoneMessages,
  markThreadRead,
  savePhoneMessages,
  syncChatInboxFromServer,
} from '../../utils/chatPhoneDb';

export interface ChatContact {
  id: string;
  name: string;
  gotra?: string;
  village?: string;
  city?: string;
  phone?: string;
  avatar: string;
  guardianName?: string;
  isHelpdesk?: boolean;
}

interface SamajChatPanelProps {
  initialPeer?: ChatContact | null;
  onUnreadChange?: (count: number) => void;
}

export const SamajChatPanel: React.FC<SamajChatPanelProps> = ({ initialPeer, onUnreadChange }) => {
  // [GSA-CHT-F-PNL-01: Identity, Phone IndexedDB & Relay Sync]
  const { language } = useLanguage();
  const { user, role } = useAuth();
  const { confirmAction } = useConfirm();
  const { showToast } = useToast();
  const isHi = language === 'hi';

  const fallbackOwnerId = user?.memberId || user?.id || '';
  const [ownerId, setOwnerId] = useState(fallbackOwnerId);
  const [contacts, setContacts] = useState<ChatContact[]>([]);
  const [messages, setMessages] = useState<PhoneChatMessage[]>([]);
  const [search, setSearch] = useState('');
  const [activePeer, setActivePeer] = useState<ChatContact | null>(null);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCompact, setIsCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth < 1024);
  const [vpRect, setVpRect] = useState<{ top: number; height: number; kbUp: boolean } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    let maxH = window.visualViewport?.height || window.innerHeight;
    const sync = () => {
      setIsCompact(mq.matches);
      const vv = window.visualViewport;
      if (!vv) { setVpRect(null); return; }
      if (vv.height > maxH) maxH = vv.height;
      setVpRect({ top: Math.max(0, vv.offsetTop), height: vv.height, kbUp: maxH - vv.height > 120 });
    };
    sync();
    mq.addEventListener('change', sync);
    window.visualViewport?.addEventListener('resize', sync);
    window.visualViewport?.addEventListener('scroll', sync);
    return () => {
      mq.removeEventListener('change', sync);
      window.visualViewport?.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('scroll', sync);
    };
  }, []);
  const activePeerRef = useRef<ChatContact | null>(null);
  activePeerRef.current = activePeer;

  const actorHeaders = useMemo(() => getActorHeaders(user, role), [user, role]);

  const reloadLocal = async (resolvedId: string) => {
    if (!resolvedId) return;
    const all = await loadPhoneMessages(resolvedId);
    setMessages(all);
    const curPeer = activePeerRef.current;
    if (curPeer) {
      const peerMax = all.filter((m) => m.peerId === curPeer.id).reduce((acc, m) => Math.max(acc, m.createdAt), 0);
      if (peerMax > (getChatReadMap(resolvedId)[curPeer.id] || 0)) {
        markThreadRead(resolvedId, curPeer.id, Math.max(Date.now(), peerMax));
      }
    }
    onUnreadChange?.(countUnreadMessages(resolvedId, all, curPeer?.id));
  };

  useEffect(() => {
    if (!user || role === 'guest') return;
    let alive = true;
    let currentOwnerId = fallbackOwnerId;

    const runSync = async (showSpin = false) => {
      if (showSpin) setIsSyncing(true);
      const { myChatId } = await syncChatInboxFromServer(actorHeaders, fallbackOwnerId);
      if (!alive) return;
      currentOwnerId = myChatId || fallbackOwnerId;
      setOwnerId(currentOwnerId);
      await reloadLocal(currentOwnerId);
      if (showSpin) setIsSyncing(false);
    };

    runSync(true);
    const tId = setInterval(() => runSync(false), 4500);
    const onUpdated = () => reloadLocal(currentOwnerId);
    window.addEventListener('gsa:chat-updated', onUpdated);
    return () => { alive = false; clearInterval(tId); window.removeEventListener('gsa:chat-updated', onUpdated); };
  }, [user?.id, role, fallbackOwnerId]);

  useEffect(() => {
    fetchCommunityMembers().then((rows) => {
      const canSeePhone = isAdminRole(role) || user?.kycStatus === 'verified';
      const mapped: ChatContact[] = rows.map((r: any) => ({
        id: r.id,
        name: r.fullName || r.name || 'Samaj Member',
        gotra: r.paternalGotra || r.gotra || '',
        village: r.nativeVillage || r.village || '',
        city: r.currentCity || r.city || '',
        phone: canSeePhone ? (r.phone || '').replace(/\D/g, '').slice(-10) : '',
        avatar: getMemberAvatar(r.photoUrl, r.gender),
        guardianName: r.fatherName || r.guardianName || '',
      }));
      const helpdesk: ChatContact = {
        id: 'admin-1',
        name: isHi ? 'मुख्य व्यवस्थापक (सहायता)' : 'Super Admin (Helpdesk)',
        gotra: '',
        village: isHi ? 'समाज केंद्र' : 'Samaj Center',
        avatar: getMemberAvatar('', 'M'),
        isHelpdesk: true,
      };
      setContacts([helpdesk, ...mapped]);
    });
  }, [isHi, role, user?.kycStatus]);

  useEffect(() => {
    if (initialPeer && initialPeer.id !== ownerId) setActivePeer(initialPeer);
  }, [initialPeer?.id, ownerId]);

  useEffect(() => {
    if (activePeer && ownerId) {
      const maxTs = messages.filter((m) => m.peerId === activePeer.id).reduce((acc, m) => Math.max(acc, m.createdAt), Date.now());
      markThreadRead(ownerId, activePeer.id, maxTs);
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activePeer?.id, messages.length, ownerId]);

  // [GSA-CHT-F-PNL-02: Thread Summaries & Bilingual Contact Search]
  const { threadSummaries, filteredContacts, activeThread } = useMemo(() => {
    const readMap = ownerId ? getChatReadMap(ownerId) : {};
    const byPeer = new Map<string, { peerId: string; peerName: string; peerAvatar?: string; lastMsg: PhoneChatMessage; unread: number }>();

    for (const m of messages) {
      const cur = byPeer.get(m.peerId);
      const isUnread = m.senderId !== ownerId && m.createdAt > (readMap[m.peerId] || 0);
      if (!cur) {
        byPeer.set(m.peerId, { peerId: m.peerId, peerName: m.peerName, peerAvatar: m.peerAvatar, lastMsg: m, unread: isUnread ? 1 : 0 });
      } else {
        if (m.createdAt >= cur.lastMsg.createdAt) cur.lastMsg = m;
        if (m.peerName && cur.peerName === 'Samaj Member') cur.peerName = m.peerName;
        if (isUnread) cur.unread += 1;
      }
    }

    const contactById = new Map(contacts.map((c) => [c.id, c]));
    const threads = Array.from(byPeer.values())
      .map((t) => ({ ...t, contact: contactById.get(t.peerId) || { id: t.peerId, name: t.peerName, avatar: t.peerAvatar || getMemberAvatar('', 'M') } }))
      .sort((a, b) => b.lastMsg.createdAt - a.lastMsg.createdAt);

    const others = contacts.filter((c) => c.id !== ownerId);
    const pq = prepareBilingualQuery(search);
    const list = (pq
      ? others
          .map((c) => ({ c, s: scoreBilingualFields(pq, { primary: [c.name], secondary: [c.guardianName, c.village, formatVillage(c.village, 'hi')], meta: [c.gotra, formatGotra(c.gotra, 'hi'), c.city] }) }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s)
          .map((x) => x.c)
      : others.filter((c) => !byPeer.has(c.id))
    ).slice(0, 35);

    const threadMsgs = activePeer ? messages.filter((m) => m.peerId === activePeer.id) : [];
    return { threadSummaries: threads, filteredContacts: list, activeThread: threadMsgs };
  }, [messages, contacts, ownerId, search, activePeer]);

  // [GSA-CHT-F-PNL-03: Optimistic Phone Save -> Ephemeral Relay Send]
  const handleSend = async () => {
    const body = draft.trim();
    if (!body || !activePeer || !ownerId || isSending) return;
    const clientMsgId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const localMsg: PhoneChatMessage = {
      storageKey: `${ownerId}:${activePeer.id}:${clientMsgId}`,
      ownerId,
      peerId: activePeer.id,
      peerName: activePeer.name,
      peerAvatar: activePeer.avatar,
      senderId: ownerId,
      body,
      clientMsgId,
      createdAt: now,
      status: 'sending',
    };

    setDraft('');
    setIsSending(true);
    setMessages((prev) => [...prev, localMsg]);
    await savePhoneMessages(ownerId, [localMsg]);
    markThreadRead(ownerId, activePeer.id, now);

    try {
      const res = await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...actorHeaders },
        body: JSON.stringify({ receiverId: activePeer.id, body, clientMsgId }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed');
      const sentMsg = { ...localMsg, status: 'sent' as const };
      await savePhoneMessages(ownerId, [sentMsg]);
      setMessages((prev) => prev.map((m) => (m.storageKey === localMsg.storageKey ? sentMsg : m)));
    } catch (err: any) {
      showToast(err.message || (isHi ? 'संदेश नहीं जा सका' : 'Failed to send'), 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleClearThread = async () => {
    if (!activePeer || !ownerId) return;
    const ok = await confirmAction({
      variant: 'delete',
      title: isHi ? 'फ़ोन से चैट साफ़ करें?' : 'Clear Local Chat?',
      message: isHi ? `"${activePeer.name}" के साथ आपकी फ़ोन मेमोरी वाली चैट हटा दी जाएगी।` : `Remove chat history with "${activePeer.name}" from this phone?`,
      confirmText: isHi ? 'हाँ, साफ़ करें' : 'Clear',
    });
    if (!ok) return;
    await clearPhoneThread(ownerId, activePeer.id);
    setMessages((prev) => prev.filter((m) => m.peerId !== activePeer.id));
    showToast(isHi ? '🗑️ फ़ोन चैट साफ़ हो गई' : 'Cleared local chat', 'info');
  };

  if (!user || role === 'guest') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600"><Lock className="w-6 h-6" /></div>
        <h4 className="font-extrabold text-sm text-slate-900">{isHi ? 'समाज चैट के लिए लॉगिन करें' : 'Login Required for Member Chat'}</h4>
        <p className="text-xs text-slate-500 max-w-xs">{isHi ? 'सदस्यों से सुरक्षित संवाद करने के लिए अपने मोबाइल या ईमेल से लॉगिन करें।' : 'Please log in to message community members privately.'}</p>
      </div>
    );
  }

  if (activePeer) {
    const peerPhone = activePeer.phone || contacts.find((c) => c.id === activePeer.id)?.phone || '';
    const threadView = (
      <div
        style={isCompact && vpRect ? { top: `${vpRect.top}px`, height: `${vpRect.height}px` } : undefined}
        className={isCompact ? `fixed inset-x-0 top-0 ${vpRect ? '' : 'bottom-0'} z-[9990] bg-slate-100 flex flex-col overflow-hidden` : 'flex-1 min-h-0 flex flex-col overflow-hidden'}
      >
        <div className={`px-3 pb-2 bg-white/95 border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0 ${isCompact ? 'pt-[max(0.65rem,env(safe-area-inset-top,0px))]' : 'pt-2'}`}>
          <div className="flex items-center gap-2 min-w-0">
            <button type="button" onClick={() => setActivePeer(null)} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <img src={activePeer.avatar} alt={activePeer.name} className="w-8 h-8 rounded-full object-cover border border-blue-200 shrink-0" />
            <div className="min-w-0">
              <p className="font-extrabold text-xs text-slate-900 truncate">{activePeer.name}</p>
              <p className="text-[10px] text-slate-500 truncate">
                {[activePeer.village && formatVillage(activePeer.village, language), activePeer.gotra && formatGotra(activePeer.gotra, language)].filter(Boolean).join(' • ') || (isHi ? 'समाज सदस्य' : 'Member')}
              </p>
            </div>
          </div>
          <ActionMenu
            size="sm"
            title={isHi ? 'अन्य विकल्प' : 'More options'}
            items={[
              ...(peerPhone.length === 10 ? [{ label: isHi ? 'फ़ोन कॉल करें' : 'Voice Call', icon: <PhoneCall className="w-3.5 h-3.5 text-blue-600" />, onClick: () => { window.location.href = `tel:${peerPhone}`; } }] : []),
              { label: isHi ? 'चैट साफ़ करें' : 'Clear Chat', icon: <Trash2 className="w-3.5 h-3.5" />, variant: 'danger' as const, onClick: handleClearThread },
            ]}
          />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
          <div className="text-center">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800">
              <Smartphone className="w-3 h-3" /> {isHi ? 'चैट आपके फ़ोन में सेव है (डिलीवरी के बाद सर्वर से हट जाती है)' : 'Saved on your phone only (auto-deleted from server on delivery)'}
            </span>
          </div>
          {activeThread.length === 0 ? (
            <p className="text-center text-xs text-slate-400 font-semibold py-8">{isHi ? 'नमस्ते लिखकर बातचीत शुरू करें 🙏' : 'Say hello to start chatting 🙏'}</p>
          ) : activeThread.map((m) => {
            const mine = m.senderId === ownerId;
            return (
              <div key={m.storageKey} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[82%] rounded-2xl px-3 py-2 text-[13px] shadow-2xs ${mine ? 'ios-btn-primary rounded-br-sm' : 'bg-white text-slate-900 border border-slate-200/80 rounded-bl-sm'}`}>
                  <div className="leading-snug font-medium whitespace-pre-line flow-root">
                    {m.body}
                    <span className={`text-[9.5px] font-mono float-right ml-2.5 mt-1 ${mine ? 'text-blue-100/90' : 'text-slate-400'}`}>
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{mine ? (m.status === 'sending' ? ' •' : ' ✓') : ''}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        <div className={`px-3 pt-2 bg-white/95 border-t border-slate-200/80 flex items-center gap-2 shrink-0 ${isCompact && vpRect?.kbUp ? 'pb-2' : 'pb-[max(0.65rem,env(safe-area-inset-bottom,0px))]'}`}>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={isHi ? 'संदेश लिखें...' : 'Write a message...'}
            className="flex-1 bg-slate-100 border border-slate-200 text-slate-900 rounded-2xl px-4 py-2.5 text-[16px] sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
          />
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={handleSend} disabled={isSending || !draft.trim()} className="ios-btn-primary p-3 rounded-2xl shadow-md disabled:opacity-50 shrink-0">
            <Send className="w-4.5 h-4.5 text-white" />
          </button>
        </div>
      </div>
    );
    return isCompact ? createPortal(threadView, document.body) : threadView;
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="p-2.5 bg-white/80 border-b border-slate-200/70 space-y-2 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isHi ? 'सदस्य का नाम, गाँव या गोत्र खोजें...' : 'Search member to chat...'}
            className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-8 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {isSyncing && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 absolute right-3 top-1/2 -translate-y-1/2" />}
        </div>
        <div className="text-[10px] font-bold text-emerald-800 bg-emerald-50/90 border border-emerald-200 rounded-xl px-2.5 py-1 flex items-center gap-1.5">
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{isHi ? 'ज़ीरो सर्वर लोड: चैट हिस्ट्री केवल आपके फ़ोन में सेव होती है।' : 'Phone-First: Chat history is stored only on your device.'}</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
        {!search.trim() && threadSummaries.length > 0 && (
          <div className="space-y-1">
            <p className="px-1 text-[10.5px] font-extrabold text-slate-500 uppercase">{isHi ? 'ताज़ा बातचीत (फ़ोन पर सुरक्षित)' : 'Recent Chats (On Device)'}</p>
            {threadSummaries.map((t) => (
              <button key={t.peerId} type="button" onClick={() => setActivePeer(t.contact)} className="w-full text-left bg-white hover:bg-blue-50/60 border border-slate-200/80 rounded-2xl p-2.5 flex items-center justify-between gap-2.5 shadow-2xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img src={t.contact.avatar} alt={t.contact.name} className="w-9 h-9 rounded-full object-cover border border-blue-200 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-extrabold text-xs text-slate-900 truncate">{t.contact.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{t.lastMsg.senderId === ownerId ? `${isHi ? 'आप' : 'You'}: ` : ''}{t.lastMsg.body}</p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-[9.5px] text-slate-400 font-mono">{new Date(t.lastMsg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  {t.unread > 0 && <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black">{t.unread}</span>}
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="space-y-1">
          <p className="px-1 text-[10.5px] font-extrabold text-slate-500 uppercase">{search.trim() ? (isHi ? 'खोज परिणाम' : 'Matches') : (isHi ? 'नया सदस्य चुनें' : 'Start New Chat')}</p>
          {filteredContacts.map((c) => (
            <button key={c.id} type="button" onClick={() => setActivePeer(c)} className="w-full text-left bg-white/90 hover:bg-slate-50 border border-slate-200/70 rounded-2xl px-2.5 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img src={c.avatar} alt={c.name} className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0" />
                <div className="min-w-0">
                  <p className="font-bold text-xs text-slate-900 truncate">{c.name}</p>
                  <p className="text-[10px] text-slate-500 truncate">{[c.guardianName, c.village && formatVillage(c.village, language), c.gotra && formatGotra(c.gotra, language)].filter(Boolean).join(' • ')}</p>
                </div>
              </div>
              <span className={`px-2 py-1 rounded-xl text-[10px] font-black shrink-0 ${c.isHelpdesk ? 'bg-amber-100 text-amber-900' : 'bg-blue-50 text-blue-700'}`}>
                {isHi ? 'चैट' : 'Chat'}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
