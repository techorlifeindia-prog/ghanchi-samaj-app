// [GSA-COM-F-QR] - Reusable Offline-Ready Scannable Smart QR Renderer
import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

interface SmartQrBoxProps {
  value: string;
  size?: number;
  className?: string;
  downloadName?: string;
  downloadLabel?: string;
}

export const SmartQrBox: React.FC<SmartQrBoxProps> = ({
  value,
  size = 180,
  className = '',
  downloadName,
  downloadLabel = 'QR डाउनलोड',
}) => {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    if (!value) return;
    let active = true;
    QRCode.toDataURL(value, {
      width: Math.max(size * 2, 240),
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => { if (active) setDataUrl(url); })
      .catch(() => {});
    return () => { active = false; };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-xl bg-slate-100 animate-pulse border border-slate-200 ${className}`}
      />
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-2">
      <img
        src={dataUrl}
        alt="Smart QR"
        style={{ width: size, height: size }}
        className={`rounded-xl bg-white p-1 border border-slate-200 shadow-xs block ${className}`}
      />
      {downloadName && (
        <a
          href={dataUrl}
          download={downloadName}
          className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black inline-flex items-center gap-1.5 shadow-xs"
        >
          <Download className="w-3.5 h-3.5 text-amber-400" />
          <span>{downloadLabel}</span>
        </a>
      )}
    </div>
  );
};
