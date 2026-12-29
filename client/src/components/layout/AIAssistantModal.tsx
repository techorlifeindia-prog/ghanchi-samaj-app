// [GSA-BOT-F-CM: Live DB AI Voice & Chat Assistant Modal Component]
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, FileText, Loader2, Mic, Pencil, RotateCcw, Send, Sparkles, UserPlus, X } from 'lucide-react';
import { SarthiOrb } from './FloatingAIBot';
import { AIAssistantMessage } from '@shared/types';
import { useCompactViewport } from '../../utils/chatPhoneDb';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth, isAdminRole, getActorHeaders } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

interface AIAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdateStatus?: (memberName: string, newStatus: string) => void;
}

export const AIAssistantModal: React.FC<AIAssistantModalProps> = ({ isOpen, onClose, onUpdateStatus }) => {
  // [GSA-BOT-F-CM-01: State, Auth Role & Initial Greeting]
  const { t, language } = useLanguage();
  const { user, role } = useAuth();
  const { showToast } = useToast();
  const isHi = language === 'hi';
  const isAdmin = isAdminRole(role);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const chatStorageKey = `gsa_ai_chat_v1_${user?.id || user?.mobile || 'guest'}`;
  const CHAT_TTL_MS = 48 * 60 * 60 * 1000;
  const MAX_SAVED_MESSAGES = 50;
  const defaultGreeting = (): AIAssistantMessage => ({
    id: '1',
    sender: 'assistant',
    text: isHi
      ? 'जय साँवलाजी री! मैं आपका AI सहायक **"सारथी"** हूँ। आप मुझसे सदस्य, परिवार, व्यापार, गाँव-गोत्र गिनती व रिश्ते पूछ सकते हैं।'
      : 'Jai Sanwlaji Ri! I am **Sarthi**, your AI Samaj Assistant. Ask me about members, family, business, villages/gotras, or matrimony.',
    timestamp: 'Just now',
  });

  const loadSavedMessages = (): AIAssistantMessage[] => {
    try {
      const raw = localStorage.getItem(chatStorageKey);
      if (!raw) return [defaultGreeting()];
      const parsed = JSON.parse(raw);
      if (parsed?.savedAt && Date.now() - Number(parsed.savedAt) < CHAT_TTL_MS && Array.isArray(parsed.items) && parsed.items.length > 0) {
        return parsed.items.slice(-MAX_SAVED_MESSAGES);
      }
      localStorage.removeItem(chatStorageKey);
    } catch {}
    return [defaultGreeting()];
  };

  const [messages, setMessages] = useState<AIAssistantMessage[]>(loadSavedMessages);
  const [inputQuery, setInputQuery] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [micDeniedHint, setMicDeniedHint] = useState(false);
  const [completedCards, setCompletedCards] = useState<Record<string, boolean>>({});
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [cardDrafts, setCardDrafts] = useState<Record<string, any>>({});
  const { isCompact, vpRect } = useCompactViewport();

  useEffect(() => {
    setMessages(loadSavedMessages());
  }, [chatStorageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(chatStorageKey, JSON.stringify({ savedAt: Date.now(), items: messages.slice(-MAX_SAVED_MESSAGES) }));
    } catch {}
  }, [messages, chatStorageKey]);

  const handleClearChat = () => {
    try { localStorage.removeItem(chatStorageKey); } catch {}
    setMessages([defaultGreeting()]);
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  useEffect(() => {
    if (isOpen) chatEndRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && messages.length > 1) chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!isOpen) return;
    if (!window.history.state?.gsaAiModal) window.history.pushState({ gsaAiModal: true }, '');
    const onPop = () => onClose();
    window.addEventListener('popstate', onPop);
    return () => { window.removeEventListener('popstate', onPop); };
  }, [isOpen]);

  const handleCloseModal = () => {
    if (window.history.state?.gsaAiModal) window.history.back();
    else onClose();
  };

  if (!isOpen) return null;

  const nowTime = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // [GSA-BOT-F-CM-02: Send Query to Live /api/ai/chat]
  const handleSend = async (textToSend?: string) => {
    const text = (textToSend ?? inputQuery).trim();
    if (!text || isSending) return;

    setMessages((prev) => [...prev, { id: String(Date.now()), sender: 'user', text, timestamp: nowTime() }]);
    if (!textToSend) setInputQuery('');
    setIsSending(true);

    try {
      const history = messages.slice(-6).map((m) => ({ sender: m.sender, text: m.text }));
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, actorRole: role, actorUserId: user?.id, actorPhone: user?.mobile, language, history }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          sender: 'assistant',
          text: data.text || (isHi ? 'जानकारी उपलब्ध नहीं हो सकी।' : 'Could not fetch answer.'),
          timestamp: nowTime(),
          actionCard: data.actionCard,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: String(Date.now() + 1), sender: 'assistant', text: isHi ? '❌ सर्वर से जुड़ने में समस्या आई।' : '❌ Failed to connect to server.', timestamp: nowTime() },
      ]);
    } finally {
      setIsSending(false);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  };

  // [GSA-BOT-F-CM-03: Native Android Speech Bridge + Web Speech API Fallback]
  const toggleMic = () => {
    const androidSpeech = (window as any).AndroidSpeech;
    if (androidSpeech?.startListening) {
      const cbId = `sp_${Date.now()}`;
      setIsListening(true);
      setMicDeniedHint(false);
      (window as any).__gsaResolveSpeech = (id: string, res: { status?: string; text?: string }) => {
        if (id !== cbId) return;
        delete (window as any).__gsaResolveSpeech;
        setIsListening(false);
        if (res?.status === 'ok' && res.text?.trim()) {
          handleSend(res.text.trim());
        } else if (res?.status === 'denied' || res?.status === 'denied_permanent') {
          setMicDeniedHint(true);
          showToast(isHi ? 'माइक की अनुमति आवश्यक है — नीचे से अनुमति दें।' : 'Microphone permission required.', 'error');
        } else if (res?.status === 'unavailable') {
          showToast(isHi ? 'इस फ़ोन में वॉइस सेवा उपलब्ध नहीं है — कृपया टाइप करें।' : 'Voice input unavailable on this device.', 'info');
        }
      };
      androidSpeech.startListening(cbId, isHi ? 'hi-IN' : 'en-IN');
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast(isHi ? 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है — कृपया टाइप करें।' : 'Voice input is unavailable in this browser.', 'info');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = isHi ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.onstart = () => { setIsListening(true); setMicDeniedHint(false); };
    rec.onend = () => setIsListening(false);
    rec.onerror = (ev: any) => {
      setIsListening(false);
      if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
        setMicDeniedHint(true);
        showToast(isHi ? 'कृपया ब्राउज़र सेटिंग्स से माइक की अनुमति दें।' : 'Please allow microphone access in browser settings.', 'error');
      } else if (ev?.error !== 'no-speech' && ev?.error !== 'aborted') {
        showToast(isHi ? 'आवाज़ साफ़ नहीं सुनाई दी — पुनः प्रयास करें।' : 'Could not hear clearly — try again.', 'info');
      }
    };
    rec.onresult = (e: any) => {
      const spoken = e.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) handleSend(spoken);
    };
    rec.start();
  };

  const setCardStatus = (msgId: string, cardStatus?: AIAssistantMessage['cardStatus']) => {
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, cardStatus } : m)));
  };

  // [GSA-BOT-F-CM-04: Confirmed Add / Update Action Executor]
  const handleConfirmCard = async (msgId: string, card: NonNullable<AIAssistantMessage['actionCard']>) => {
    setCompletedCards((prev) => ({ ...prev, [msgId]: true }));
    setCardStatus(msgId, 'confirmed');
    setEditingCardId(null);
    const action = card.type === 'ADD_MEMBER_CONFIRMATION'
      ? 'ADD_MEMBER'
      : card.type === 'UPDATE_PROFILE_CONFIRMATION'
        ? 'UPDATE_PROFILE'
        : 'UPDATE_STATUS';
    const payload = card.type === 'ADD_MEMBER_CONFIRMATION'
      ? { ...(card.payload || {}), ...(cardDrafts[msgId] || {}) }
      : card.type === 'UPDATE_PROFILE_CONFIRMATION'
        ? { memberId: card.memberId, memberName: card.memberName, ...(card.payload || {}) }
        : { memberId: card.memberId, memberName: card.memberName, targetStatus: card.targetStatus };

    try {
      const res = await fetch('/api/ai/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getActorHeaders(user, role) },
        body: JSON.stringify({ action, payload }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed');
      window.dispatchEvent(new CustomEvent('gsa:members-updated', { detail: data.data }));
      if (action === 'UPDATE_STATUS' && onUpdateStatus) {
        onUpdateStatus(card.memberName || '', String(card.targetStatus || 'engaged'));
      } else {
        showToast(data.message, 'success');
      }
      setMessages((prev) => [...prev, { id: String(Date.now()), sender: 'assistant', text: data.message, timestamp: nowTime() }]);
    } catch (err: any) {
      setCompletedCards((prev) => ({ ...prev, [msgId]: false }));
      setCardStatus(msgId, undefined);
      setMessages((prev) => [...prev, { id: String(Date.now()), sender: 'assistant', text: `❌ ${err?.message || 'Action failed'}`, timestamp: nowTime() }]);
    }
  };

  const chips = [
    ...(role !== 'guest' ? [{ label: isHi ? '👤 मेरी पूरी जानकारी' : '👤 My Profile', cmd: isHi ? 'मेरी पूरी जानकारी बताओ' : 'Show my full profile' }] : []),
    { label: isHi ? '📊 कुल सदस्य कितने हैं?' : '📊 Total Members', cmd: isHi ? 'अभी कितने सदस्य हैं?' : 'How many members?' },
    { label: isHi ? '📢 ताज़ा सूचनाएँ' : '📢 Notices', cmd: isHi ? 'ताज़ा सूचनाएँ बताओ' : 'Latest notices' },
    { label: isHi ? '💍 उपलब्ध रिश्ते' : '💍 Available Matches', cmd: isHi ? 'कितने रिश्ते उपलब्ध हैं?' : 'Available matrimony profiles?' },
    ...(isAdmin
      ? [{ label: isHi ? '➕ सदस्य जोड़ें' : '➕ Add Member', cmd: isHi ? 'नया सदस्य जोड़ो' : 'Add member' }]
      : role !== 'guest'
        ? [{ label: isHi ? '➕ परिवार जोड़ें' : '➕ Add Family', cmd: isHi ? 'मेरे परिवार का नया सदस्य जोड़ो' : 'Add my family member' }]
        : []),
  ];

  const renderFormattedText = (text: string) =>
    text.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4
        ? <strong key={idx} className="font-extrabold">{part.slice(2, -2)}</strong>
        : <React.Fragment key={idx}>{part}</React.Fragment>
    );

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 lg:backdrop-blur-md lg:p-4">
      <div
        style={isCompact && vpRect ? { top: `${vpRect.top}px`, height: `${vpRect.height}px` } : undefined}
        className={isCompact
          ? `fixed inset-x-0 top-0 ${vpRect ? '' : 'bottom-0'} bg-slate-100 flex flex-col overflow-hidden`
          : 'w-full h-[90dvh] max-w-3xl rounded-3xl bg-slate-100/95 shadow-2xl flex flex-col border border-white overflow-hidden'}
      >
        <div className="px-3 pb-2.5 pt-[max(0.75rem,env(safe-area-inset-top,0px))] bg-white/95 border-b border-slate-200/80 flex items-center justify-between shrink-0 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button type="button" onClick={handleCloseModal} className="p-1.5 -ml-1 rounded-xl bg-slate-100/80 hover:bg-slate-200 text-slate-700 active:scale-95 transition-all shrink-0" title={isHi ? 'वापस जाएं' : 'Back'} aria-label={isHi ? 'वापस जाएं' : 'Back'}>
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>
            <div className="w-10 h-10 rounded-full bg-slate-50 border border-slate-200/80 flex items-center justify-center shadow-2xs shrink-0">
              <SarthiOrb size={34} />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-[14px] text-slate-900 flex items-center gap-1 truncate">
                {t('aiAssistantTitle')} <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              </h3>
              <p className="text-[11px] text-slate-500 truncate">{isAdmin ? (isHi ? 'लाइव DB + Admin ऐड/अपडेट सक्रिय' : 'Live DB + Admin Actions Ready') : (isHi ? 'लाइव DB • अपने परिवार के सदस्य जोड़ें/पूछें' : 'Live DB • Family & Samaj Help')}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button type="button" onClick={handleClearChat} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors" title={isHi ? 'चैट साफ़ करें' : 'Clear Chat'}>
              <RotateCcw className="w-4 h-4" />
            </button>
            <button type="button" onClick={handleCloseModal} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors">
              <X className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
          {messages.map((msg) => {
            const card = msg.actionCard;
            const isDone = Boolean(completedCards[msg.id] || msg.cardStatus);
            return (
              <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 shadow-2xs text-[13px] ${msg.sender === 'user' ? 'ios-btn-primary rounded-br-sm' : 'bg-white/95 text-slate-900 border border-slate-200/80 rounded-bl-sm'}`}>
                  <div className="leading-snug font-medium whitespace-pre-line flow-root">
                    {renderFormattedText(msg.text)}
                    <span className={`text-[9.5px] font-mono float-right ml-2.5 mt-1 ${msg.sender === 'user' ? 'text-blue-100/90' : 'text-slate-400'}`}>{msg.timestamp}</span>
                  </div>

                  {card && (card.type === 'UPDATE_STATUS_CONFIRMATION' || card.type === 'ADD_MEMBER_CONFIRMATION' || card.type === 'UPDATE_PROFILE_CONFIRMATION') && (() => {
                    const draft = { ...(card.payload || {}), ...(cardDrafts[msg.id] || {}) };
                    const isEditing = editingCardId === msg.id && card.type === 'ADD_MEMBER_CONFIRMATION';
                    const editFields = [
                      { key: 'name', label: isHi ? 'नाम' : 'Name' },
                      { key: 'guardianName', label: isHi ? 'पिता' : 'Father' },
                      { key: 'age', label: isHi ? 'आयु' : 'Age', type: 'number' },
                      { key: 'gender', label: isHi ? 'लिंग (M/F)' : 'Gender (M/F)' },
                      { key: 'gotra', label: isHi ? 'गोत्र' : 'Gotra' },
                      { key: 'village', label: isHi ? 'गाँव' : 'Village' },
                      { key: 'city', label: isHi ? 'शहर' : 'City' },
                      { key: 'phone', label: isHi ? 'मोबाइल' : 'Phone' },
                      { key: 'motherGotra', label: isHi ? 'ननिहाल गोत्र' : 'Nanihal Gotra' },
                      { key: 'nanihalPlace', label: isHi ? 'ननिहाल गाँव' : 'Nanihal Village' },
                      { key: 'occupation', label: isHi ? 'व्यापार/पेशा' : 'Business/Work' },
                    ];
                    return (
                    <div className="mt-3 bg-amber-50 border border-amber-300/80 rounded-2xl p-3 text-slate-900 space-y-2 shadow-2xs">
                      <div className="flex items-center justify-between gap-2 font-extrabold text-xs text-amber-900">
                        <span className="flex items-center gap-1.5">
                          {card.type === 'ADD_MEMBER_CONFIRMATION' ? <UserPlus className="w-4 h-4 text-blue-600" /> : <AlertCircle className="w-4 h-4 text-amber-600" />}
                          {isHi ? 'पुष्टि आवश्यक है' : 'Confirmation Required'}
                        </span>
                        {card.type === 'ADD_MEMBER_CONFIRMATION' && !isDone && !draft.duplicateOf && (
                          <button type="button" onClick={() => setEditingCardId(isEditing ? null : msg.id)} className="text-[11px] bg-white border border-amber-300 px-2 py-0.5 rounded-lg flex items-center gap-1 text-amber-900 hover:bg-amber-100">
                            <Pencil className="w-3 h-3" /> {isEditing ? (isHi ? 'हो गया' : 'Done') : (isHi ? 'बदलें' : 'Edit')}
                          </button>
                        )}
                      </div>
                      {card.type === 'ADD_MEMBER_CONFIRMATION' ? (
                        isEditing ? (
                          <div className="grid grid-cols-2 gap-1.5 text-xs">
                            {editFields.map((f) => (
                              <label key={f.key} className="flex flex-col gap-0.5 font-semibold text-slate-700">
                                <span className="text-[10px] text-slate-500">{f.label}</span>
                                {f.key === 'gender' ? (
                                  <select value={draft.gender || 'M'} onChange={(e) => setCardDrafts((p) => ({ ...p, [msg.id]: { ...draft, gender: e.target.value } }))} className="bg-white border border-amber-300 rounded-lg px-2 py-1 text-xs">
                                    <option value="M">{isHi ? 'पुरुष (M)' : 'Male (M)'}</option>
                                    <option value="F">{isHi ? 'महिला (F)' : 'Female (F)'}</option>
                                  </select>
                                ) : (
                                  <input type={f.type || 'text'} value={draft[f.key] ?? ''} onChange={(e) => setCardDrafts((p) => ({ ...p, [msg.id]: { ...draft, [f.key]: e.target.value } }))} className="bg-white border border-amber-300 rounded-lg px-2 py-1 text-xs font-medium" />
                                )}
                              </label>
                            ))}
                          </div>
                        ) : (
                        <div className="text-xs text-slate-700 space-y-0.5 font-semibold">
                          <div><b>{isHi ? 'नाम:' : 'Name:'}</b> {draft.name}{draft.age ? ` (${draft.age} ${isHi ? 'वर्ष' : 'yrs'})` : ''} • {draft.gender === 'F' ? (isHi ? 'महिला' : 'Female') : (isHi ? 'पुरुष' : 'Male')}</div>
                          {draft.guardianName && <div><b>{isHi ? 'पिता:' : 'Father:'}</b> {draft.guardianName}</div>}
                          {draft.spouseName && <div><b>{isHi ? 'जीवनसाथी:' : 'Spouse:'}</b> {draft.spouseName}</div>}
                          <div><b>{isHi ? 'गोत्र:' : 'Gotra:'}</b> {draft.gotra || '—'}{draft.village ? ` • ${draft.village}` : ''}{draft.district ? `, ${draft.district}` : ''}</div>
                          {(draft.city || draft.phone) && <div>{draft.city && <><b>{isHi ? 'शहर:' : 'City:'}</b> {draft.city} </>}{draft.phone && <><b>{isHi ? 'मोबाइल:' : 'Phone:'}</b> {draft.phone}</>}</div>}
                          {(draft.motherGotra || draft.nanihalPlace) && <div><b>{isHi ? 'ननिहाल:' : 'Nanihal:'}</b> {draft.motherGotra || ''}{draft.nanihalPlace ? ` (${draft.nanihalPlace})` : ''}</div>}
                          {draft.occupation && <div><b>{isHi ? 'व्यापार:' : 'Work:'}</b> {draft.occupation}</div>}
                          {draft.duplicateOf && (
                            <div className="mt-1.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-2.5 py-1.5 text-[11px] font-bold">
                              ⚠️ {isHi ? `पहले से मौजूद: ${draft.duplicateOf.name}` : `Already exists: ${draft.duplicateOf.name}`}
                              {draft.duplicateOf.guardianName ? ` (${draft.duplicateOf.guardianName})` : ''}
                            </div>
                          )}
                        </div>
                        )
                      ) : card.type === 'UPDATE_PROFILE_CONFIRMATION' ? (
                        <div className="text-xs text-slate-700 space-y-0.5 font-semibold">
                          <div><b>{isHi ? 'सदस्य:' : 'Member:'}</b> {card.memberName}</div>
                          {draft.age && <div><b>{isHi ? 'उम्र:' : 'Age:'}</b> {draft.age} {isHi ? 'वर्ष' : 'yrs'}</div>}
                          {draft.bloodGroup && <div><b>{isHi ? 'ब्लड ग्रुप:' : 'Blood Group:'}</b> {draft.bloodGroup}</div>}
                          {draft.education && <div><b>{isHi ? 'शिक्षा:' : 'Education:'}</b> {draft.education}</div>}
                          {draft.city && <div><b>{isHi ? 'शहर:' : 'City:'}</b> {draft.city}</div>}
                          {draft.motherGotra && <div><b>{isHi ? 'ननिहाल गोत्र:' : 'Nanihal Gotra:'}</b> {draft.motherGotra}</div>}
                          {draft.occupation && <div><b>{isHi ? 'व्यापार:' : 'Work:'}</b> {draft.occupation}</div>}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-700 font-semibold">
                          <strong>{card.memberName}</strong> → <strong>{card.targetStatus}</strong>
                        </p>
                      )}
                      {!isDone ? (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {!draft.duplicateOf && (
                            <button onClick={() => handleConfirmCard(msg.id, card)} className="ios-btn-gold text-slate-950 text-xs font-extrabold px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 shadow-xs">
                              <CheckCircle2 className="w-3.5 h-3.5" /> {isHi ? 'पुष्टि करें' : 'Confirm'}
                            </button>
                          )}
                          {isAdmin && card.type === 'ADD_MEMBER_CONFIRMATION' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCardId(null);
                                setCompletedCards((p) => ({ ...p, [msg.id]: true }));
                                setCardStatus(msg.id, 'opened_edit');
                                window.dispatchEvent(new CustomEvent('gsa:open-admin-member-form', { detail: draft }));
                                onClose();
                              }}
                              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl flex items-center gap-1 shadow-xs"
                            >
                              <FileText className="w-3.5 h-3.5" /> {draft.duplicateOf ? (isHi ? 'मौजूदा एडिट करें' : 'Edit Existing') : (isHi ? 'पूरा फॉर्म खोलें' : 'Open Full Form')}
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setEditingCardId(null);
                              setCompletedCards((p) => ({ ...p, [msg.id]: true }));
                              setCardStatus(msg.id, 'cancelled');
                            }}
                            className="bg-white border border-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-xl"
                          >
                            {isHi ? 'रद्द' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <div className="pt-1 text-[11px] font-bold">
                          {msg.cardStatus === 'cancelled' ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-slate-200/80 text-slate-600">
                              ✕ {isHi ? 'रद्द किया गया' : 'Cancelled'}
                            </span>
                          ) : msg.cardStatus === 'opened_edit' ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-blue-100 text-blue-800">
                              📝 {isHi ? 'एडिट फॉर्म खोला गया' : 'Opened in Editor'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800">
                              ✓ {isHi ? 'पूर्ण किया गया' : 'Completed'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    );
                  })()}
                </div>
              </div>
            );
          })}

          {messages.length <= 1 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {chips.map((c) => (
                <button key={c.label} onClick={() => handleSend(c.cmd)} className="bg-white hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded-full text-[11.5px] font-bold border border-slate-200/90 shadow-2xs transition-colors">
                  {c.label}
                </button>
              ))}
            </div>
          )}

          {isSending && (
            <div className="flex items-center gap-2 text-xs text-slate-500 font-bold px-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" /> {isHi ? 'लाइव डेटा जाँच रहा है...' : 'Checking live data...'}
            </div>
          )}
          {micDeniedHint && (
            <div className="flex items-center justify-between gap-2 text-xs text-rose-900 bg-rose-50 px-3 py-2 rounded-2xl border border-rose-200 font-semibold">
              <span>{isHi ? '🎙️ माइक अनुमति बंद है — बोलकर पूछने के लिए अनुमति दें।' : '🎙️ Microphone permission is off.'}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                {(window as any).AndroidSpeech?.openAppSettings && (
                  <button type="button" onClick={() => (window as any).AndroidSpeech.openAppSettings()} className="bg-rose-600 text-white px-2.5 py-1 rounded-xl text-[11px] font-bold">
                    {isHi ? '⚙️ अनुमति दें' : 'Settings'}
                  </button>
                )}
                <button type="button" onClick={() => setMicDeniedHint(false)} className="text-rose-500 px-1 font-bold">✕</button>
              </div>
            </div>
          )}
          {isListening && (
            <div className="flex items-center gap-2 text-xs text-amber-900 bg-amber-100/90 p-3 rounded-2xl border border-amber-300 animate-pulse font-medium">
              <Mic className="w-4 h-4 text-amber-600 animate-bounce" /> {t('listeningStatus')} - {isHi ? 'अभी बोलें...' : 'Speak now...'}
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className={`px-3 pt-2.5 bg-white/95 border-t border-slate-200/80 flex items-center gap-2 shrink-0 ${isCompact && vpRect?.kbUp ? 'pb-2' : 'pb-[max(0.65rem,env(safe-area-inset-bottom,0px))]'}`}>
          <button onClick={toggleMic} className={`p-3 rounded-2xl transition-all shadow-md shrink-0 ${isListening ? 'bg-rose-500 text-white ring-4 ring-rose-400/40 animate-pulse' : 'ios-btn-gold text-slate-950'}`} title={t('btnMicStart')}>
            <Mic className="w-5 h-5" />
          </button>
          <input
            ref={inputRef}
            type="text"
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={isHi ? 'जैसे: अभी कितने सदस्य हैं? या आकोली गाँव...' : t('voiceInstruction')}
            className="flex-1 bg-slate-100/90 border border-slate-200 text-slate-900 placeholder-slate-400 rounded-2xl px-4 py-2.5 text-[16px] sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
          />
          <button onMouseDown={(e) => e.preventDefault()} onClick={() => handleSend()} disabled={isSending} className="ios-btn-primary p-3 rounded-2xl shadow-md hover:scale-105 active:scale-95 transition-all disabled:opacity-50 shrink-0">
            <Send className="w-4.5 h-4.5 text-white" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
