// [GSA-ADM-F-CM-06: Super Admin Spreadsheet Bulk Member Manager Modal]
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDownToLine, CheckCircle2, Download, Grid3X3, Loader2, Plus, Trash2, Upload, Users, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import {
  DISTRICT_OPTIONS, GOTRA_OPTIONS, VILLAGE_OPTIONS, formatDistrict, formatGotra, formatVillage,
  getMasterLocationsSnapshot, toCanonicalGotra,
} from '../../data/locationGotraData';
import { AdminMember } from '../../pages/AdminDashboard';

export interface SheetRow {
  id?: string;
  name?: string;
  guardianName?: string;
  gender?: 'M' | 'F';
  gotra?: string;
  village?: string;
  district?: string;
  phone?: string;
  city?: string;
  age?: string;
  occupation?: string;
}

interface AdminBulkSpreadsheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingMembers: AdminMember[];
  actorRole: string;
  onSynced: () => Promise<void> | void;
}

const makeBlankRows = (count = 25): SheetRow[] => Array.from({ length: count }, () => ({}));

const cleanCellStr = (raw: any): string =>
  String(raw ?? '').replace(/^["']|["']$/g, '').normalize('NFC').replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ').replace(/\s+/g, ' ').trim();

const normalizeValue = (field: keyof SheetRow, raw: string): string => {
  const v = cleanCellStr(raw);
  if (!v) return '';
  if (field === 'gender') return /^(f|female|महिला|स्त्री|पुत्री)/i.test(v) ? 'F' : 'M';
  if (field === 'gotra') return toCanonicalGotra(v) || formatGotra(v, 'en') || v;
  if (field === 'village') return formatVillage(v, 'en') || v;
  if (field === 'district') return formatDistrict(v, 'en') || v;
  if (field === 'phone') {
    let digits = v.replace(/\D/g, '');
    if (digits.length > 10 && (digits.startsWith('91') || digits.startsWith('0'))) digits = digits.slice(-10);
    if (digits.length > 15) digits = digits.slice(-10);
    return digits.length >= 6 ? digits : '';
  }
  return v;
};

type HeaderField = keyof SheetRow | 'cityAlt';
const detectHeaderMapping = (matrix: string[][]): { headerRow: number; colMap: Array<{ idx: number; key: HeaderField }> } | null => {
  const matchKey = (h: string): HeaderField | null => {
    if (/^(पूरा\s*)?नाम|full\s*name|member\s*name/i.test(h)) return 'name';
    if (/पिता|पति|father|guardian/i.test(h)) return 'guardianName';
    if (/लिंग|gender|sex/i.test(h)) return 'gender';
    if (/ग[ोौ]त्र|gotra/i.test(h)) return 'gotra';
    if (/गाँव|गांव|मूल\s*गाँव|village/i.test(h)) return 'village';
    if (/जिला|ज़िला|district/i.test(h)) return 'district';
    if (/मोबाइल|फोन|mobile|phone|contact/i.test(h)) return 'phone';
    if (/हाल|शहर|city/i.test(h)) return 'city';
    if (/क\.?\s*स\.?|s\.?\s*no/i.test(h)) return 'cityAlt';
    if (/आयु|उम्र|age/i.test(h)) return 'age';
    if (/व्यापार|व्यवसाय|दुकान|occupation|business|shop/i.test(h)) return 'occupation';
    return null;
  };
  for (let r = 0; r < Math.min(6, matrix.length); r++) {
    const row = matrix[r] || [];
    const colMap: Array<{ idx: number; key: HeaderField }> = [];
    row.forEach((cell, idx) => {
      const k = matchKey(cleanCellStr(cell));
      if (k) colMap.push({ idx, key: k });
    });
    if (colMap.some((c) => c.key === 'name') && colMap.length >= 2) {
      return { headerRow: r, colMap };
    }
  }
  return null;
};

const COLS: Array<{ key: keyof SheetRow; labelHi: string; labelEn: string; width: string; type?: 'text' | 'select' | 'village' | 'number'; fillDown?: boolean; sticky?: boolean; required?: boolean }> = [
  { key: 'name', labelHi: 'पूरा नाम*', labelEn: 'FULL NAME*', width: 'min-w-[180px]', sticky: true, required: true },
  { key: 'guardianName', labelHi: 'पिता / पति नाम', labelEn: 'FATHER / GUARDIAN', width: 'min-w-[155px]' },
  { key: 'gender', labelHi: 'लिंग', labelEn: 'GENDER', width: 'min-w-[95px]', type: 'select', fillDown: true },
  { key: 'gotra', labelHi: 'गोत्र', labelEn: 'GOTRA', width: 'min-w-[120px]', type: 'select', fillDown: true },
  { key: 'village', labelHi: 'मूल गाँव', labelEn: 'VILLAGE', width: 'min-w-[135px]', type: 'village', fillDown: true },
  { key: 'district', labelHi: 'जिला', labelEn: 'DISTRICT', width: 'min-w-[115px]', type: 'select', fillDown: true },
  { key: 'phone', labelHi: 'मोबाइल', labelEn: 'MOBILE', width: 'min-w-[115px]' },
  { key: 'city', labelHi: 'शहर', labelEn: 'CITY', width: 'min-w-[115px]', fillDown: true },
  { key: 'age', labelHi: 'आयु', labelEn: 'AGE', width: 'min-w-[70px]', type: 'number' },
  { key: 'occupation', labelHi: 'व्यवसाय', labelEn: 'OCCUPATION', width: 'min-w-[135px]', fillDown: true },
];

export const AdminBulkSpreadsheetModal: React.FC<AdminBulkSpreadsheetModalProps> = ({
  isOpen, onClose, existingMembers, actorRole, onSynced,
}) => {
  // [GSA-ADM-F-CM-06.A: State, Mode & File Import]
  const { language } = useLanguage();
  const { showToast } = useToast();
  const isHi = language === 'hi';
  const fileRef = useRef<HTMLInputElement>(null);

  const [rows, setRows] = useState<SheetRow[]>(() => makeBlankRows(25));
  const [includeExisting, setIncludeExisting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [page, setPage] = useState(0);
  const [progress, setProgress] = useState<{ current: number; total: number; msg: string } | null>(null);
  const PAGE_SIZE = 100;

  useEffect(() => {
    if (!isOpen) return;
    if (includeExisting) {
      const mapped: SheetRow[] = existingMembers.map((m) => ({
        id: m.id,
        name: m.name || '',
        guardianName: m.guardianName || '',
        gender: m.gender || 'M',
        gotra: toCanonicalGotra(m.gotra) || m.gotra || '',
        village: formatVillage(m.village, 'en') || m.village || '',
        district: formatDistrict(m.district, 'en') || m.district || '',
        phone: m.phone || '',
        city: m.city || '',
        age: m.age ? String(m.age) : '',
        occupation: m.occupation || '',
      }));
      setRows([...mapped, ...makeBlankRows(10)]);
    } else {
      setRows(makeBlankRows(25));
    }
  }, [isOpen, includeExisting]);

  if (!isOpen) return null;

  const readyRows = rows.filter((r) => (r.name || '').trim().length > 0);
  const liveSnap = getMasterLocationsSnapshot();
  const villageOpts = liveSnap.villages.length > 0
    ? liveSnap.villages.map((v) => ({ en: v.nameEn, hi: v.nameHi }))
    : VILLAGE_OPTIONS.en.map((en, i) => ({ en, hi: VILLAGE_OPTIONS.hi[i] || en }));
  const districtOpts = DISTRICT_OPTIONS.en.map((en, i) => ({ en, hi: DISTRICT_OPTIONS.hi[i] || en }));

  // [GSA-ADM-F-CM-06.B: Cell Edit, Fill Down, Keyboard & Excel Multi-Cell Paste]
  const updateCell = (rowIndex: number, key: keyof SheetRow, val: string) => {
    setRows((prev) => prev.map((r, i) => (i === rowIndex ? { ...r, [key]: val } : r)));
  };

  const applyGridData = (startRow: number, startCol: number, matrix: string[][]) => {
    const cleaned = matrix.filter((r) => r.some((c) => cleanCellStr(c)));
    if (cleaned.length === 0) return;

    const detected = startCol === 0 ? detectHeaderMapping(cleaned) : null;
    const jaloreVillages = new Set(VILLAGE_OPTIONS.en.map((v) => v.toLowerCase()));
    const mappedRows: SheetRow[] = [];

    if (detected) {
      for (const rawRow of cleaned.slice(detected.headerRow + 1)) {
        const item: SheetRow = {};
        let cityAlt = '';
        for (const m of detected.colMap) {
          const val = cleanCellStr(rawRow[m.idx]);
          if (!val) continue;
          if (m.key === 'cityAlt') cityAlt = val;
          else (item as any)[m.key] = normalizeValue(m.key, val);
        }
        if (!item.name || item.name.length < 2) continue;
        if (!item.city && cityAlt && !/^\d+$/.test(cityAlt) && cityAlt.length > 1) item.city = cityAlt;
        if (!item.gender) {
          item.gender = /(श्रीमती|श्रीमति|देवी|बाई|कुमारी|सुश्री|बेन|कंवर|\bSmt\.?|\bMiss\b|\bMrs\.?)/i.test(item.name) ? 'F' : 'M';
        }
        if (!item.district && item.village && jaloreVillages.has(item.village.toLowerCase())) {
          item.district = 'Jalore';
        }
        mappedRows.push(item);
      }
    } else {
      const firstCell = cleanCellStr(cleaned[0]?.[0] || '').toLowerCase();
      const startIdx = ['name', 'full name', 'पूरा नाम', 'पूरा नाम*', 'नाम'].includes(firstCell) ? 1 : 0;
      for (const pRow of cleaned.slice(startIdx)) {
        const updated: SheetRow = {};
        pRow.forEach((cellVal, cOffset) => {
          const col = COLS[startCol + cOffset];
          if (col && cellVal !== undefined) (updated as any)[col.key] = normalizeValue(col.key, cellVal);
        });
        if (Object.values(updated).some(Boolean)) mappedRows.push(updated);
      }
    }

    if (mappedRows.length === 0) {
      showToast(isHi ? 'फाइल में कोई मान्य सदस्य पंक्ति नहीं मिली' : 'No valid member rows found', 'info');
      return;
    }

    setRows((prev) => {
      const base = detected && startRow === 0 ? [] : [...prev];
      mappedRows.forEach((mr, i) => {
        const targetIdx = startRow + i;
        while (targetIdx >= base.length) base.push({});
        base[targetIdx] = { ...base[targetIdx], ...mr };
      });
      return base;
    });
    setPage(0);
    showToast(isHi ? `📋 ${mappedRows.length} सदस्य शीट में लोड हुए` : `📋 Loaded ${mappedRows.length} rows`, 'success');
  };

  const handlePaste = (e: React.ClipboardEvent, rowIndex: number, colIndex: number) => {
    const text = e.clipboardData.getData('text');
    if (!text.includes('\t') && !text.includes('\n')) return;
    e.preventDefault();
    const matrix = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').map((line) => line.split('\t'));
    applyGridData(rowIndex, colIndex, matrix);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const firstEmpty = Math.max(0, rows.findIndex((r) => !(r.name || '').trim()));
      if (/\.xlsx?$/i.test(file.name)) {
        const XLSX = await import('xlsx');
        const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
        const bestSheetName = wb.SheetNames.find((n) => /चोवियोरी|patti|member|directory/i.test(n)) || wb.SheetNames[0];
        const ws = wb.Sheets[bestSheetName];
        const matrix = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: '', raw: false }).map((r) => r.map((c) => String(c ?? '')));
        applyGridData(firstEmpty, 0, matrix);
      } else {
        const text = await file.text();
        const lines = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');
        const matrix = lines.map((l) => l.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/));
        applyGridData(firstEmpty, 0, matrix);
      }
    } catch {
      showToast(isHi ? 'फाइल पढ़ने में त्रुटि आई' : 'Failed to read spreadsheet file', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const downloadSampleCsv = () => {
    const headers = COLS.map((c) => c.labelHi.replace('*', '')).join(',');
    const sample1 = 'रमेश कुमार,मगारामजी,M,Bhati,Akoli,Jalore,9876543210,Jodhpur,28,व्यापार';
    const sample2 = 'गीता देवी,मांगीलाल जी,F,Solanki,Bagra,Jalore,,Ahmedabad,25,गृहणी';
    const blob = new Blob([`\uFEFF${headers}\n${sample1}\n${sample2}\n`], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ghanchi_samaj_bulk_template.csv';
    a.click();
  };

  const fillDown = (key: keyof SheetRow) => {
    const firstVal = rows[0]?.[key];
    if (!firstVal) {
      showToast(isHi ? 'पहले पहली पंक्ति (Row 1) में मान चुनें' : 'Select a value in Row 1 first', 'info');
      return;
    }
    setRows((prev) => prev.map((r, i) => (i === 0 || (r.name || '').trim() || !includeExisting ? { ...r, [key]: firstVal } : r)));
    showToast(isHi ? '⬇️ पहली पंक्ति से नीचे सभी में भर दिया गया' : 'Filled down column', 'success');
  };

  const handleKeyDown = (e: React.KeyboardEvent, rowIdx: number, colIdx: number) => {
    const k = e.key;
    if (!['Tab', 'Enter', 'ArrowUp', 'ArrowDown'].includes(k)) return;
    e.preventDefault();
    let r = rowIdx;
    let c = colIdx;
    if (k === 'ArrowUp') r = Math.max(0, rowIdx - 1);
    else if (k === 'ArrowDown' || k === 'Enter') r = Math.min(rows.length - 1, rowIdx + 1);
    else if (k === 'Tab' && e.shiftKey) {
      if (c > 0) c--;
      else if (r > 0) { r--; c = COLS.length - 1; }
    } else if (k === 'Tab') {
      if (c < COLS.length - 1) c++;
      else if (r < rows.length - 1) { r++; c = 0; }
    }
    const next = document.getElementById(`gsa-cell-${r}-${c}`) as HTMLInputElement | HTMLSelectElement | null;
    if (next) {
      next.focus();
      if (next instanceof HTMLInputElement) next.select();
    }
  };

  // [GSA-ADM-F-CM-06.C: Chunked Sync Everything Handler]
  const handleSyncEverything = async () => {
    if (readyRows.length === 0) return;
    setIsSyncing(true);
    const CHUNK = 100;
    let totalCreated = 0;
    let totalUpdated = 0;
    const allErrors: any[] = [];
    try {
      for (let i = 0; i < readyRows.length; i += CHUNK) {
        const chunk = readyRows.slice(i, i + CHUNK);
        setProgress({
          current: i,
          total: readyRows.length,
          msg: isHi ? `${i + 1}–${Math.min(i + CHUNK, readyRows.length)} / ${readyRows.length} सिंक हो रहा है...` : `Syncing ${i + 1}–${Math.min(i + CHUNK, readyRows.length)}...`,
        });
        const res = await fetch('/api/admin/members/bulk-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-actor-role': actorRole },
          body: JSON.stringify({ items: chunk }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Bulk sync failed');
        totalCreated += data.created || 0;
        totalUpdated += data.updated || 0;
        if (Array.isArray(data.errors)) allErrors.push(...data.errors);
      }
      await onSynced();
      showToast(
        isHi
          ? `✅ सिंक पूरा: ${totalCreated} नए, ${totalUpdated} अपडेट${allErrors.length ? ` (${allErrors.length} त्रुटि)` : ''}`
          : `✅ Synced: ${totalCreated} created, ${totalUpdated} updated`,
        allErrors.length ? 'info' : 'success'
      );
      if (allErrors.length === 0) onClose();
    } catch (err: any) {
      showToast(err?.message || 'Bulk sync error', 'error');
    } finally {
      setIsSyncing(false);
      setProgress(null);
    }
  };

  const cellCls = 'w-full h-9 px-2 text-xs font-bold text-slate-900 bg-transparent outline-none';

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center sm:p-3">
      <div className="w-full h-full sm:w-[98vw] sm:h-[94vh] bg-white sm:rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden relative">
        {/* Top Header */}
        <div className="p-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] sm:p-3.5 sm:px-5 bg-gradient-to-r from-blue-50 via-amber-50/40 to-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="font-black text-base sm:text-xl text-blue-700 flex items-center gap-2 truncate">
              <Grid3X3 className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
              <span className="truncate">{isHi ? 'Spreadsheet Bulk Member Manager' : 'Spreadsheet Bulk Member Manager'}</span>
            </h3>
            <p className="text-[11px] text-slate-500 font-semibold truncate">
              {isHi ? 'सीधे Excel (.xlsx) या CSV अपलोड करें — चोवियोरी पट्टी के कॉलम अपने-आप मैप हो जाएँगे।' : 'Upload Excel (.xlsx) or CSV directly — headers auto-map cleanly.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-1 rounded-xl bg-white border border-blue-200 text-blue-700 text-xs font-black">
              {readyRows.length} {isHi ? 'तैयार' : 'Ready'}
            </span>
            <button type="button" onClick={onClose} className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"><X className="w-5 h-5" /></button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => setRows((p) => [...p, ...makeBlankRows(25)])} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-extrabold text-slate-700 flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> {isHi ? '25 पंक्तियाँ जोड़ें' : 'Add 25 Rows'}
            </button>
            <button
              type="button"
              onClick={() => setIncludeExisting((v) => !v)}
              className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold flex items-center gap-1 ${includeExisting ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'}`}
            >
              <Users className="w-3.5 h-3.5" /> {includeExisting ? (isHi ? `सभी लोड (${existingMembers.length})` : `Loaded (${existingMembers.length})`) : (isHi ? 'मौजूदा सदस्य लोड करें' : 'Load Existing')}
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={downloadSampleCsv} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1">
              <Download className="w-3.5 h-3.5" /> {isHi ? 'Sample CSV' : 'Sample CSV'}
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className="px-2.5 py-1 rounded-lg bg-amber-100 border border-amber-300 hover:bg-amber-200 text-xs font-extrabold text-amber-950 flex items-center gap-1">
              <Upload className="w-3.5 h-3.5" /> {isHi ? 'Excel / CSV अपलोड' : 'Upload Excel / CSV'}
            </button>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.txt" onChange={handleFileUpload} className="hidden" />
          </div>
        </div>

        {/* Spreadsheet Grid */}
        <div className="flex-1 overflow-auto bg-white">
          <datalist id="gsa-bulk-villages">
            {villageOpts.map((v) => <option key={v.en} value={v.en}>{`${v.hi} (${v.en})`}</option>)}
          </datalist>
          <table className="w-max min-w-full border-collapse text-left">
            <thead className="sticky top-0 z-30 bg-slate-100 border-b border-slate-300 text-[10.5px] font-black uppercase text-slate-600">
              <tr>
                <th className="w-12 px-2 py-2 border-r border-slate-200 text-center sticky left-0 z-40 bg-slate-100">#</th>
                {COLS.map((col) => (
                  <th
                    key={col.key}
                    className={`${col.width} px-2 py-2 border-r border-slate-200 ${col.sticky ? 'sticky left-12 z-40 bg-slate-100 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)]' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span>{isHi ? col.labelHi : col.labelEn}</span>
                      {col.fillDown && (
                        <button type="button" onClick={() => fillDown(col.key)} className="p-0.5 rounded bg-white border border-slate-200 text-blue-600 hover:bg-blue-50" title={isHi ? 'पहली पंक्ति सभी में भरें' : 'Fill Down from Row 1'}>
                          <ArrowDownToLine className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </th>
                ))}
                <th className="w-10 px-1 py-2 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((row, localIdx) => {
                const rIdx = page * PAGE_SIZE + localIdx;
                return (
                <tr key={rIdx} className="hover:bg-blue-50/30">
                  <td className="px-1.5 text-center text-[10px] font-extrabold text-slate-400 border-r border-slate-200 sticky left-0 z-20 bg-slate-50">
                    <span className={row.id ? 'text-blue-600' : (row.name || '').trim() ? 'text-emerald-600' : ''}>{rIdx + 1}</span>
                  </td>
                  {COLS.map((col, cIdx) => (
                    <td
                      key={col.key}
                      className={`p-0 border-r border-slate-200 focus-within:ring-2 focus-within:ring-blue-500 ${
                        col.sticky ? 'sticky left-12 z-20 bg-white shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)]' : ''
                      }`}
                    >
                      {col.type === 'select' ? (
                        <select
                          id={`gsa-cell-${rIdx}-${cIdx}`}
                          value={String(row[col.key] || '')}
                          onChange={(e) => updateCell(rIdx, col.key, e.target.value)}
                          onKeyDown={(e) => handleKeyDown(e, rIdx, cIdx)}
                          className={cellCls}
                        >
                          <option value="">--</option>
                          {col.key === 'gender' && (<><option value="M">{isHi ? 'पुरुष (M)' : 'Male (M)'}</option><option value="F">{isHi ? 'महिला (F)' : 'Female (F)'}</option></>)}
                          {col.key === 'gotra' && GOTRA_OPTIONS.map((g) => <option key={g.value} value={g.value}>{isHi ? `${g.hi} (${g.en})` : g.en}</option>)}
                          {col.key === 'district' && districtOpts.map((d) => <option key={d.en} value={d.en}>{isHi ? `${d.hi} (${d.en})` : d.en}</option>)}
                        </select>
                      ) : (
                        <input
                          id={`gsa-cell-${rIdx}-${cIdx}`}
                          type={col.type === 'number' ? 'number' : 'text'}
                          list={col.type === 'village' ? 'gsa-bulk-villages' : undefined}
                          value={String(row[col.key] || '')}
                          placeholder={col.required ? (isHi ? 'नाम...' : 'Name...') : ''}
                          onChange={(e) => updateCell(rIdx, col.key, e.target.value)}
                          onKeyDown={(e) => handleKeyDown(e, rIdx, cIdx)}
                          onPaste={(e) => handlePaste(e, rIdx, cIdx)}
                          className={cellCls}
                        />
                      )}
                    </td>
                  ))}
                  <td className="text-center p-0">
                    <button type="button" onClick={() => setRows((p) => p.filter((_, i) => i !== rIdx))} className="p-1.5 text-slate-400 hover:text-rose-600" title="Remove row">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-3 sm:px-5 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 text-[10.5px] font-bold text-slate-500">
            {rows.length > PAGE_SIZE ? (
              <div className="flex items-center gap-1.5">
                <button type="button" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))} className="px-2 py-1 bg-white border border-slate-200 rounded-lg disabled:opacity-40">←</button>
                <span className="text-slate-700">{page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, rows.length)} / {rows.length}</span>
                <button type="button" disabled={(page + 1) * PAGE_SIZE >= rows.length} onClick={() => setPage((p) => p + 1)} className="px-2 py-1 bg-white border border-slate-200 rounded-lg disabled:opacity-40">→</button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded">TAB / ENTER</span> Next Cell
                <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded">SHIFT+TAB</span> Prev
                <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded">CTRL+V</span> Excel Paste
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100">
              {isHi ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={isSyncing || readyRows.length === 0}
              onClick={handleSyncEverything}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1.5 shadow-md disabled:opacity-50"
            >
              {isSyncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{isHi ? `Sync Everything (${readyRows.length})` : `Sync Everything (${readyRows.length})`}</span>
            </button>
          </div>
        </div>

        {progress && (
          <div className="absolute inset-x-0 bottom-0 z-50 bg-blue-700 text-white px-4 py-2 flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" />{progress.msg}</span>
            <span>{Math.round((progress.current / Math.max(1, progress.total)) * 100)}%</span>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
