// [GSA-HOM-F-IDP] - Live QR Digital ID Verification Screen & PNG Card Exporter
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { ShieldCheck, X, PhoneCall, MessageCircle, UserPlus, Clock, AlertCircle, Lock, ArrowRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth, isAdminRole } from '../../context/AuthContext';
import { capitalizeWords, formatGotra, formatVillage, formatDistrict, formatCity } from '../../data/locationGotraData';
import { getMemberAvatar } from '../../utils/avatarHelper';

interface VerifiedIdPassModalProps {
  memberIdentifier: string;
  onClose: () => void;
}

export interface IdCardExportPayload {
  displayName: string;
  fatherLabel: string;
  memberCode: string;
  verifiedLabel: string;
  mobileLabel: string;
  photoUrl: string;
  qrUrl: string;
  fields: { label: string; value: string }[];
  headerTitle: string;
  footerTag: string;
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawFittedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, startSize: number, minSize: number, weight = 'bold') {
  let size = startSize;
  let out = String(text || '—');
  ctx.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`;
  while (size > minSize && ctx.measureText(out).width > maxWidth) {
    size -= 1;
    ctx.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`;
  }
  while (out.length > 3 && ctx.measureText(out).width > maxWidth) {
    out = `${out.slice(0, -2)}…`;
  }
  ctx.fillText(out, x, y);
}

export async function renderDigitalIdCardBlob(data: IdCardExportPayload): Promise<Blob | null> {
  const W = 900;
  const H = 560;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0f1f3d');
  bg.addColorStop(0.55, '#18305a');
  bg.addColorStop(1, '#112244');
  drawRoundedRect(ctx, 4, 4, W - 8, H - 8, 36);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
  ctx.stroke();

  ctx.fillStyle = '#fcd34d';
  ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(data.headerTitle, 40, 52);

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(40, 70);
  ctx.lineTo(W - 40, 70);
  ctx.stroke();

  const qrDataUrl = await QRCode.toDataURL(data.qrUrl, { width: 320, margin: 1, errorCorrectionLevel: 'L', color: { dark: '#0f172a', light: '#ffffff' } }).catch(() => '');
  const [avatarImg, qrImg] = await Promise.all([loadImg(data.photoUrl), loadImg(qrDataUrl)]);

  drawRoundedRect(ctx, 44, 88, 110, 110, 22);
  ctx.save();
  ctx.clip();
  if (avatarImg) ctx.drawImage(avatarImg, 44, 88, 110, 110);
  else {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(44, 88, 110, 110);
  }
  ctx.restore();
  drawRoundedRect(ctx, 44, 88, 110, 110, 22);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#fbbf24';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fcd34d';
  ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
  ctx.fillText(data.memberCode, 99, 220);
  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
  ctx.fillText(`✓ ${data.verifiedLabel}`, 99, 242);
  ctx.textAlign = 'left';

  const qrBoxSize = 158;
  const qrBoxX = W - 40 - qrBoxSize;
  const qrBoxY = 88;
  const infoMaxW = qrBoxX - 184 - 24;

  ctx.fillStyle = '#ffffff';
  drawFittedText(ctx, data.displayName, 184, 130, infoMaxW, 34, 24);

  let infoY = 168;
  if (data.fatherLabel) {
    ctx.fillStyle = '#e2e8f0';
    drawFittedText(ctx, data.fatherLabel, 184, infoY, infoMaxW, 22, 17, '600');
    infoY += 34;
  }
  if (data.mobileLabel) {
    ctx.fillStyle = '#fde68a';
    ctx.font = '600 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(`📞 ${data.mobileLabel}`, 184, infoY);
  }

  if (qrImg) {
    drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();
    ctx.drawImage(qrImg, qrBoxX + 9, qrBoxY + 9, qrBoxSize - 18, qrBoxSize - 18);
  }

  const cardW = (W - 96) / 2;
  data.fields.slice(0, 4).forEach((f, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 40 + col * (cardW + 16);
    const y = 274 + row * 112;
    drawRoundedRect(ctx, x, y, cardW, 96, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.stroke();

    ctx.fillStyle = 'rgba(253,230,138,0.9)';
    ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
    ctx.fillText(f.label, x + 18, y + 33);
    ctx.fillStyle = '#ffffff';
    drawFittedText(ctx, String(f.value || '—'), x + 18, y + 70, cardW - 36, 23, 16);
  });

  ctx.fillStyle = 'rgba(203,213,225,0.85)';
  ctx.font = '600 16px system-ui, -apple-system, sans-serif';
  ctx.fillText(data.footerTag, 40, H - 28);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

export const VerifiedIdPassModal: React.FC<VerifiedIdPassModalProps> = ({ memberIdentifier, onClose }) => {
  const { language } = useLanguage();
  const { user, role, isLoggedIn } = useAuth();
  const isHi = language === 'hi';
  const [pass, setPass] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    const viewerId = isLoggedIn ? (user?.id || user?.mobile || '') : '';
    fetch(`/api/members/pass/${encodeURIComponent(memberIdentifier)}${viewerId ? `?viewerId=${encodeURIComponent(viewerId)}` : ''}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.pass) setPass(d.pass);
        else setError(d.error || (isHi ? 'सदस्य ID रिकॉर्ड नहीं मिला' : 'Member ID record not found'));
      })
      .catch(() => setError(isHi ? 'सर्वर से संपर्क नहीं हो सका' : 'Unable to verify right now'))
      .finally(() => setLoading(false));
  }, [memberIdentifier, isLoggedIn, user?.id, user?.mobile]);

  const viewerVerified = isLoggedIn && (isAdminRole(role) || user?.kycStatus === 'verified');
  const visiblePhone = pass?.fullPhone || (viewerVerified ? pass?.maskedPhone : '') || '';
  const canShowDirectActions = Boolean(pass?.fullPhone) && pass?.isActive !== false;

  const handleSaveVCard = () => {
    if (!pass?.fullPhone) return;
    const name = pass.fullName || 'Ghanchi Samaj Member';
    const vcf = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${name}`,
      `ORG:Kshatriya Ghanchi Samaj${pass.occupation ? ` - ${pass.occupation}` : ''}`,
      `TEL;TYPE=CELL:+91${pass.fullPhone}`,
      pass.currentCity ? `ADR;TYPE=WORK:;;${pass.currentAddress || ''};${pass.currentCity};;;India` : '',
      `NOTE:Samaj ID ${pass.memberCode}`,
      'END:VCARD',
    ].filter(Boolean).join('\n');
    const blob = new Blob([vcf], { type: 'text/vcard;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name.replace(/\s+/g, '_')}.vcf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };

  const liveStamp = pass?.serverTimestamp
    ? new Date(pass.serverTimestamp).toLocaleString(isHi ? 'hi-IN' : 'en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '';

  return createPortal(
    <div className="fixed inset-0 z-[10010] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div className="w-full max-w-sm rounded-3xl bg-gradient-to-br from-[#0f1f3d] via-[#18305a] to-[#112244] text-white p-5 border-2 border-amber-400/80 shadow-2xl space-y-3.5 my-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/15 pb-2.5">
          <span className="text-xs font-extrabold text-amber-300 tracking-wide flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>{isHi ? 'क्षत्रिय घाँची समाज • लाइव ID सत्यापन' : 'Samaj Live ID Verification'}</span>
          </span>
          <button type="button" onClick={onClose} className="p-1 rounded-lg bg-white/15 hover:bg-white/25"><X className="w-4 h-4" /></button>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center gap-2 text-xs text-slate-200">
            <div className="w-8 h-8 border-4 border-amber-400 border-t-transparent rounded-full animate-spin" />
            <span>{isHi ? 'लाइव सत्यापन जाँच हो रही है...' : 'Verifying live pass...'}</span>
          </div>
        ) : error || !pass ? (
          <div className="py-8 text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
            <p className="text-sm font-bold text-rose-200">{error || 'Invalid ID'}</p>
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-white/15 text-xs font-bold">{isHi ? 'बंद करें' : 'Close'}</button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15 text-[10.5px]">
              <span className="flex items-center gap-1.5 font-extrabold text-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Live Verified</span>
              </span>
              <span className="text-slate-200 font-semibold flex items-center gap-1">
                <Clock className="w-3 h-3 text-amber-300" /> {liveStamp}
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="flex flex-col items-center shrink-0 w-[72px]">
                <img src={getMemberAvatar(pass.photoUrl, 'M', pass.fullName)} alt={pass.fullName} className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-400 bg-amber-100" />
                <span className="mt-1.5 text-[10.5px] font-black font-mono text-amber-300 tracking-tight leading-none whitespace-nowrap">{pass.memberCode}</span>
                {pass.isActive === false ? (
                  <span className="mt-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold leading-none bg-rose-500/20 text-rose-300 border border-rose-400/40 whitespace-nowrap">⏸️ {isHi ? 'निष्क्रिय' : 'Inactive'}</span>
                ) : pass.kycStatus === 'verified' ? (
                  <span className="mt-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold leading-none bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 whitespace-nowrap">✓ {isHi ? 'सत्यापित' : 'Verified'}</span>
                ) : (
                  <span className="mt-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold leading-none bg-amber-500/20 text-amber-200 border border-amber-400/40 whitespace-nowrap">⏳ {isHi ? 'लंबित' : 'Pending'}</span>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h4 className="text-base font-black truncate">{capitalizeWords(pass.fullName)}</h4>
                {pass.fatherName && <p className="text-[11.5px] text-slate-200 font-semibold truncate">{isHi ? 'सुपुत्र:' : 'S/o:'} {capitalizeWords(pass.fatherName)}</p>}
                {pass.guarantorName && <p className="text-[10.5px] text-amber-200/90 font-semibold truncate">🛡️ {isHi ? 'साक्ष्य:' : 'Verified by:'} {pass.guarantorName}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { label: isHi ? 'गोत्र / ननिहाल' : 'Gotra', value: [formatGotra(pass.paternalGotra, language), pass.nanihalGotra ? `(${formatGotra(pass.nanihalGotra, language)})` : ''].filter(Boolean).join(' ') || '—' },
                { label: isHi ? 'मूल गाँव' : 'Village', value: [formatVillage(pass.nativeVillage, language), formatDistrict(pass.nativeDistrict, language)].filter(Boolean).join(', ') || '—' },
                { label: isHi ? 'वर्तमान शहर' : 'City', value: formatCity(pass.currentCity, language) || '—' },
                { label: isHi ? 'व्यवसाय / कार्य' : 'Business', value: pass.occupation || '—' },
              ].map((f) => (
                <div key={f.label} className="bg-white/10 rounded-xl px-2.5 py-2 border border-white/10">
                  <span className="block text-[10px] text-amber-200/80 font-bold">{f.label}</span>
                  <span className="block text-xs text-white font-extrabold truncate mt-0.5">{f.value}</span>
                </div>
              ))}
            </div>

            {canShowDirectActions ? (
              <div className="space-y-2">
                {pass.currentAddress && <p className="text-[11px] text-slate-200 bg-white/10 rounded-xl px-3 py-1.5 border border-white/10">📍 {pass.currentAddress}</p>}
                <div className="grid grid-cols-3 gap-1.5">
                  <a href={`tel:${pass.fullPhone}`} className="py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black flex items-center justify-center gap-1">
                    <PhoneCall className="w-3.5 h-3.5" /><span>{isHi ? 'कॉल' : 'Call'}</span>
                  </a>
                  <a href={`https://wa.me/91${pass.fullPhone}`} target="_blank" rel="noreferrer" className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center justify-center gap-1">
                    <MessageCircle className="w-3.5 h-3.5" /><span>WhatsApp</span>
                  </a>
                  <button type="button" onClick={handleSaveVCard} className="py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black flex items-center justify-center gap-1">
                    <UserPlus className="w-3.5 h-3.5" /><span>{isHi ? 'सेव करें' : 'Save'}</span>
                  </button>
                </div>
              </div>
            ) : (visiblePhone || pass.maskedPhone) && (
              <div className="bg-white/10 px-3 py-2 rounded-xl border border-white/10 flex items-center justify-between text-[11px]">
                <span className="text-slate-300 flex items-center gap-1"><Lock className="w-3.5 h-3.5 text-amber-300" /> {isHi ? 'निजी ID मोड' : 'Private ID Mode'}</span>
                <span className="font-mono font-bold text-amber-200">{pass.maskedPhone}</span>
              </div>
            )}

            <button type="button" onClick={onClose} className="w-full py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 border border-white/15">
              <span>{isLoggedIn ? (isHi ? 'ऐप पर लौटें' : 'Back to App') : (isHi ? 'समाज ऐप में प्रवेश करें' : 'Enter Samaj App')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>
    </div>,
    document.body
  );
};
