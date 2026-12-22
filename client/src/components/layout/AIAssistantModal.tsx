// [GSA-BOT-F-CM: Live DB AI Voice & Chat Assistant Modal Component]
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Bot, CheckCircle2, FileText, Loader2, Mic, Pencil, Send, Sparkles, UserPlus, X } from 'lucide-react';
import { AIAssistantMessage } from '@shared/types';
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

  const [messages, setMessages] = useState<AIAssistantMessage[]>(() => [
    {
      id: '1',
      sender: 'assistant',
      text: isHi
        ? 'जय साँवलाजी री! मैं आपका "श्री घाँची समाज AI सहायक" हूँ। आप मुझसे कुल सदस्य, गाँव-गोत्र गिनती, रिश्ते व सूचनाएँ पूछ सकते हैं।'
        : 'Jai Sanwlaji Ri! Ask me live member stats, village/gotra counts, notices, or matrimony updates.',
      timestamp: 'Just now',
    },
  ]);
  const [inputQuery, setInputQuery] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [completedCards, setCompletedCards] = useState<Record<string, boolean>>({});
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [cardDrafts, setCardDrafts] = useState<Record<string, any>>({});

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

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
    }
  };

  // [GSA-BOT-F-CM-03: Real Web Speech Recognition Voice Input]
  const toggleMic = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast(isHi ? 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है — कृपया टाइप करें।' : 'Voice input is unavailable in this browser.', 'info');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = isHi ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.onstart = () => setIsListening(true);
    rec.onend = () => setIsListening(false);
    rec.onerror = () => { setIsListening(false); showToast(isHi ? 'माइक की अनुमति नहीं मिली।' : 'Mic permission denied.', 'error'); };
    rec.onresult = (e: any) => {
      const spoken = e.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) handleSend(spoken);
    };
    rec.start();
  };

  // [GSA-BOT-F-CM-04: Confirmed Add / Update Action Executor]
  const handleConfirmCard = async (msgId: string, card: NonNullable<AIAssistantMessage['actionCard']>) => {
    setCompletedCards((prev) => ({ ...prev, [msgId]: true }));
    setEditingCardId(null);
    const action = card.type === 'ADD_MEMBER_CONFIRMATION' ? 'ADD_MEMBER' : 'UPDATE_STATUS';
    const payload = card.type === 'ADD_MEMBER_CONFIRMATION'
      ? { ...(card.payload || {}), ...(cardDrafts[msgId] || {}) }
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
      setMessages((prev) => [...prev, { id: String(Date.now()), sender: 'assistant', text: `❌ ${err?.message || 'Action failed'}`, timestamp: nowTime() }]);
    }
  };

  const chips = [
    { label: isHi ? '📊 कुल सदस्य कितने हैं?' : '📊 Total Members', cmd: isHi ? 'अभी कितने सदस्य हैं?' : 'How many members?' },
    { label: isHi ? '💍 उपलब्ध रिश्ते' : '💍 Available Matches', cmd: isHi ? 'कितने रिश्ते उपलब्ध हैं?' : 'Available matrimony profiles?' },
    { label: isHi ? '📢 ताज़ा सूचनाएँ' : '📢 Notices', cmd: isHi ? 'ताज़ा सूचनाएँ बताओ' : 'Latest notices' },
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
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 backdrop-blur-md p-4 overflow-y-auto">
      <div className="ios-glass-card w-full max-w-lg shadow-2xl flex flex-col h-[85vh] max-h-[650px] border border-white overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-auto">
        <div className="p-4 bg-white/70 border-b border-slate-200/80 flex items-center justify-between backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl ios-btn-gold flex items-center justify-center shadow-md border border-amber-300">
              <Bot className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-1.5">
                {t('aiAssistantTitle')} <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
              </h3>
              <p className="text-xs text-slate-500">{isAdmin ? (isHi ? 'लाइव DB + Admin ऐड/अपडेट सक्रिय' : 'Live DB + Admin Actions Ready') : (isHi ? 'लाइव DB • अपने परिवार के सदस्य जोड़ें/अपडेट करें' : 'Live DB • Own Family Add/Update')}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-2 bg-white/40 border-b border-slate-200/60 flex items-center gap-1.5 overflow-x-auto text-[11px]">
          {chips.map((c) => (
            <button key={c.label} onClick={() => handleSend(c.cmd)} className="bg-white hover:bg-slate-50 text-slate-800 px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border border-slate-200 shadow-2xs shrink-0">
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {messages.map((msg) => {
            const card = msg.actionCard;
            const isDone = Boolean(completedCards[msg.id]);
            return (
              <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[88%] rounded-3xl p-3.5 shadow-sm text-sm ${msg.sender === 'user' ? 'ios-btn-primary rounded-br-none' : 'bg-white/95 text-slate-900 border border-slate-200/80 rounded-bl-none'}`}>
                  <p className="leading-relaxed font-medium whitespace-pre-line">{renderFormattedText(msg.text)}</p>

                  {card && (card.type === 'UPDATE_STATUS_CONFIRMATION' || card.type === 'ADD_MEMBER_CONFIRMATION') && (() => {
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
                        {card.type === 'ADD_MEMBER_CONFIRMATION' && !isDone && (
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
                      ) : (
                        <p className="text-xs text-slate-700 font-semibold">
                          <strong>{card.memberName}</strong> → <strong>{card.targetStatus}</strong>
                        </p>
                      )}
                      {!isDone && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {!draft.duplicateOf && (
                            <button onClick={() => handleConfirmCard(msg.id, card)} className="ios-btn-gold text-slate-950 text-xs font-extrabold px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 shadow-xs">
                              <CheckCircle2 className="w-3.5 h-3.5" /> {isHi ? 'पुष्टि करें' : 'Confirm'}
                            </button>
                          )}
                          {isAdmin && card.type === 'ADD_MEMBER_CONFIRMATION' && (
                            <button
                              type="button"
                              onClick={() => { window.dispatchEvent(new CustomEvent('gsa:open-admin-member-form', { detail: draft })); onClose(); }}
                              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl flex items-center gap-1 shadow-xs"
                            >
                              <FileText className="w-3.5 h-3.5" /> {draft.duplicateOf ? (isHi ? 'मौजूदा एडिट करें' : 'Edit Existing') : (isHi ? 'पूरा फॉर्म खोलें' : 'Open Full Form')}
                            </button>
                          )}
                          <button onClick={() => { setEditingCardId(null); setCompletedCards((p) => ({ ...p, [msg.id]: true })); }} className="bg-white border border-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-xl">
                            {isHi ? 'रद्द' : 'Cancel'}
                          </button>
                        </div>
                      )}
                    </div>
                    );
                  })()}
                  <span className={`block text-[10px] mt-1.5 text-right font-mono ${msg.sender === 'user' ? 'text-blue-100' : 'text-slate-400'}`}>{msg.timestamp}</span>
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="flex items-center gap-2 text-xs text-slate-500 font-bold px-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" /> {isHi ? 'लाइव डेटा जाँच रहा है...' : 'Checking live data...'}
            </div>
          )}
          {isListening && (
            <div className="flex items-center gap-2 text-xs text-amber-900 bg-amber-100/90 p-3 rounded-2xl border border-amber-300 animate-pulse font-medium">
              <Mic className="w-4 h-4 text-amber-600 animate-bounce" /> {t('listeningStatus')} - {isHi ? 'अभी बोलें...' : 'Speak now...'}
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="p-3 bg-white/80 border-t border-slate-200/80 flex items-center gap-2 backdrop-blur-md">
          <button onClick={toggleMic} className={`p-3 rounded-2xl transition-all shadow-md ${isListening ? 'bg-rose-500 text-white ring-4 ring-rose-400/40 animate-pulse' : 'ios-btn-gold text-slate-950'}`} title={t('btnMicStart')}>
            <Mic className="w-5 h-5" />
          </button>
          <input
            type="text"
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={isHi ? 'जैसे: अभी कितने सदस्य हैं? या आकोली गाँव...' : t('voiceInstruction')}
            className="flex-1 bg-slate-100/80 border border-slate-200 text-slate-900 placeholder-slate-400 rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
          />
          <button onClick={() => handleSend()} disabled={isSending} className="ios-btn-primary p-3 rounded-2xl shadow-md hover:scale-105 active:scale-95 transition-all disabled:opacity-50">
            <Send className="w-4.5 h-4.5 text-white" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
