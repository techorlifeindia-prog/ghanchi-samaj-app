// [GSA-ATH-F-CM-02: Reusable Smart Glassmorphism Auth Tabs Component (WhatsApp & Email OTP Only)]
import React, { useState } from 'react';
import { Mail, MessageSquare } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { EmailAuthForm } from './EmailAuthForm';
import { WhatsAppAuthForm } from './WhatsAppAuthForm';

export const AuthFormBody: React.FC<{ defaultTab?: 'whatsapp' | 'email' | 'admin'; onSuccess?: () => void }> = ({
  defaultTab = 'whatsapp', onSuccess,
}) => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'whatsapp' | 'email'>(defaultTab === 'email' ? 'email' : 'whatsapp');

  const tabs = [
    { id: 'whatsapp' as const, label: t('loginTabWhatsApp'), icon: MessageSquare, active: 'bg-emerald-600 text-white shadow-md font-black', ic: 'text-emerald-600' },
    { id: 'email' as const, label: t('loginTabEmail'), icon: Mail, active: 'bg-blue-600 text-white shadow-md font-black', ic: 'text-blue-600' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1.5 bg-slate-100/90 p-1.5 rounded-2xl text-xs font-bold border border-slate-200/80">
        {tabs.map(({ id, label, icon: Icon, active, ic }) => (
          <button key={id} type="button" onClick={() => setActiveTab(id)} className={`py-2.5 px-1.5 rounded-xl flex items-center justify-center gap-1.5 transition-all ${activeTab === id ? active : 'text-slate-600 hover:bg-white/60'}`}>
            <Icon className={`w-3.5 h-3.5 ${activeTab === id ? 'text-white' : ic}`} />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>
      <div className="pt-1">
        {activeTab === 'whatsapp' ? <WhatsAppAuthForm onSuccess={onSuccess} /> : <EmailAuthForm onSuccess={onSuccess} />}
      </div>
    </div>
  );
};
