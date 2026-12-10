import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Copy,
  Download,
  FileSpreadsheet,
  MessageCircle,
  Pencil,
  Trash2,
  Search,
  RotateCcw,
  Check,
  X,
  Building2,
} from 'lucide-react';
import { MANUFACTURING_INDUSTRIES, formatBilingualIndustry } from '../../data/zedIndustries';
import { liveDataService } from '../../services/liveDataService';

const DEFAULT_COORDINATOR_WA = '918592420599';
const TARGET_WA_KEY_PREFIX = 'ds_projects_zed_coordinator_wa_';
const RECORDS_KEY_PREFIX = 'ds_projects_zed_master_records_';

const STANDARD_COLLECTORS = ['Jakeer', 'Jakka Jhansi', 'Shaik Raziya Begum'];

function csvEscape(val) {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function FieldDataCollector() {
  const currentEmpId = localStorage.getItem('ds_current_employee_id') || 'DS-127';
  const recordsStorageKey = `${RECORDS_KEY_PREFIX}${currentEmpId}`;
  const waStorageKey = `${TARGET_WA_KEY_PREFIX}${currentEmpId}`;

  // Persistent records & coordinator WhatsApp
  const [records, setRecords] = useState(() => {
    try {
      const raw = localStorage.getItem(recordsStorageKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [targetWhatsApp, setTargetWhatsApp] = useState(() => {
    const saved = localStorage.getItem(waStorageKey);
    return saved !== null ? saved : DEFAULT_COORDINATOR_WA;
  });

  // Form state
  const [editingId, setEditingId] = useState('');
  const [slNo, setSlNo] = useState('1');
  const [collectorSelect, setCollectorSelect] = useState('');
  const [customCollectorName, setCustomCollectorName] = useState('');
  const [industryName, setIndustryName] = useState('');
  const [industrySearch, setIndustrySearch] = useState('');
  const [industryType, setIndustryType] = useState(() =>
    formatBilingualIndustry(MANUFACTURING_INDUSTRIES[0])
  );
  const [customIndustryType, setCustomIndustryType] = useState('');
  const [phNumber, setPhNumber] = useState('');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('Prakasam');
  const [zedId, setZedId] = useState('');
  const [zedPassword, setZedPassword] = useState('');
  const [udyamNo, setUdyamNo] = useState('');
  const [unitSize, setUnitSize] = useState('Micro');
  const [remarks, setRemarks] = useState('');

  // Table search & clear confirmation
  const [tableSearch, setTableSearch] = useState('');
  const [isClearArmed, setIsClearArmed] = useState(false);
  const clearTimerRef = useRef(null);

  // Toast state
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const industryNameRef = useRef(null);
  const slNoRef = useRef(null);
  const customIndustryRef = useRef(null);
  const phNumberRef = useRef(null);
  const addressRef = useRef(null);
  const zedIdRef = useRef(null);
  const zedPasswordRef = useRef(null);
  const udyamNoRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  };

  // Load logged-in candidate profile to prefill collector name & district
  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        const emp = await liveDataService.getEmployeeById(currentEmpId);
        if (!active || !emp) return;
        if (emp.district) {
          setDistrict((prev) => (prev === 'Prakasam' ? emp.district : prev));
        }
        const empName = (emp.full_name || emp.name || '').trim();
        if (empName) {
          setCollectorSelect((prev) => {
            if (prev) return prev;
            if (STANDARD_COLLECTORS.includes(empName)) {
              return empName;
            }
            setCustomCollectorName(empName);
            return 'Other';
          });
        }
      } catch {
        // Ignore profile preload error
      }
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, [currentEmpId]);

  // Persist records locally
  useEffect(() => {
    try {
      localStorage.setItem(recordsStorageKey, JSON.stringify(records));
    } catch {
      showToast('Unable to save to device storage.', 'error');
    }
  }, [records, recordsStorageKey]);

  // Auto-increment Sl. No. when not editing
  useEffect(() => {
    if (editingId) return;
    const maxSl = records.reduce((max, item) => Math.max(max, Number(item.slNo) || 0), 0);
    setSlNo(String(maxSl + 1));
  }, [records, editingId]);

  // Filtered industry options (does NOT steal focus from search input!)
  const filteredIndustries = useMemo(() => {
    const q = industrySearch.trim().toLowerCase();
    if (!q) return MANUFACTURING_INDUSTRIES;
    return MANUFACTURING_INDUSTRIES.filter((item) =>
      `${item.no}. ${item.en} ${item.te}`.toLowerCase().includes(q)
    );
  }, [industrySearch]);

  // Sync industryType when search changes, without stealing focus
  useEffect(() => {
    if (!industrySearch.trim()) return;
    const matchingValues = filteredIndustries.map(formatBilingualIndustry);
    if (matchingValues.length > 0) {
      setIndustryType((prev) =>
        matchingValues.includes(prev) ? prev : matchingValues[0]
      );
    }
  }, [industrySearch, filteredIndustries]);

  const resolvedCollectorName =
    collectorSelect === 'Other' ? customCollectorName.trim() : collectorSelect;

  const resolvedIndustryType =
    industryType === 'NIC 2 Sector' && customIndustryType.trim()
      ? customIndustryType.trim()
      : industryType;

  const combineZedCredentials = (id, pass) => {
    const cleanId = (id || '').trim();
    const cleanPass = (pass || '').trim();
    if (cleanId && cleanPass) return `${cleanId} / ${cleanPass}`;
    return cleanId || cleanPass;
  };

  const formatRecordForWhatsApp = (rec) => {
    const fullAddress =
      rec.district && !rec.address.toLowerCase().includes(rec.district.toLowerCase())
        ? `${rec.address}, ${rec.district}`
        : rec.address;

    let text = `*DS PROJECTS — MSME ZED FIELD DATA*\n`;
    text += `*Sl. No.:* ${rec.slNo}\n`;
    text += `*Name of Industry:* ${rec.industryName}\n`;
    text += `*Type of Industry:* ${rec.industryType}\n`;
    text += `*Ph Number:* +91 ${rec.phNumber}\n`;
    text += `*Address:* ${fullAddress}\n`;
    text += `*ZED ID & Password:* ${rec.zedCredentials}\n`;
    text += `*Udyam No.:* ${rec.udyamNo}`;

    if (rec.collectorName) {
      text += `\n*Field Data Collector:* ${rec.collectorName}`;
    }
    if (rec.remarks) {
      text += `\n*Remarks:* ${rec.remarks}`;
    }
    return text;
  };

  const livePreviewText = useMemo(() => {
    const previewRec = {
      slNo: slNo.trim() || '1',
      collectorName: resolvedCollectorName,
      industryName: industryName.trim() || 'Sri Sai Granite & Minerals',
      industryType:
        resolvedIndustryType || formatBilingualIndustry(MANUFACTURING_INDUSTRIES[18]),
      phNumber: phNumber.replace(/\D/g, '') || '9876543210',
      address: address.trim() || 'Industrial Estate, Ongole',
      district: district.trim() || 'Prakasam',
      zedCredentials: combineZedCredentials(
        zedId.trim() || 'ZED984512',
        zedPassword.trim() || 'ZED@2026'
      ),
      udyamNo: udyamNo.trim().toUpperCase() || 'UDYAM-AP-16-0012345',
      remarks: remarks.trim(),
    };
    return formatRecordForWhatsApp(previewRec);
  }, [
    slNo,
    resolvedCollectorName,
    industryName,
    resolvedIndustryType,
    phNumber,
    address,
    district,
    zedId,
    zedPassword,
    udyamNo,
    remarks,
  ]);

  const validateAndBuildData = () => {
    const numSl = Number(slNo);
    if (!slNo.trim() || isNaN(numSl) || numSl < 1) {
      showToast('Please enter a valid Sl. No.', 'error');
      slNoRef.current?.focus();
      return null;
    }
    if (!industryName.trim()) {
      showToast('Please enter the Name of Industry (Enterprise Name).', 'error');
      industryNameRef.current?.focus();
      return null;
    }
    if (!resolvedIndustryType || resolvedIndustryType === 'NIC 2 Sector') {
      showToast('Please select or type the Type of Industry.', 'error');
      customIndustryRef.current?.focus();
      return null;
    }
    const cleanPhone = phNumber.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      showToast('Please enter a valid 10-digit Indian mobile number (starting with 6-9).', 'error');
      phNumberRef.current?.focus();
      return null;
    }
    if (!address.trim()) {
      showToast('Please enter the Unit Address.', 'error');
      addressRef.current?.focus();
      return null;
    }
    if (!zedId.trim()) {
      showToast('Please enter the DZED ID.', 'error');
      zedIdRef.current?.focus();
      return null;
    }
    if (!zedPassword.trim()) {
      showToast('Please enter the ZED Password.', 'error');
      zedPasswordRef.current?.focus();
      return null;
    }
    const cleanUdyam = udyamNo.trim().toUpperCase();
    if (!cleanUdyam) {
      showToast('Please enter the Udyam No. (Udyam ID).', 'error');
      udyamNoRef.current?.focus();
      return null;
    }

    return {
      slNo: numSl,
      collectorName: resolvedCollectorName,
      industryName: industryName.trim(),
      industryType: resolvedIndustryType,
      phNumber: cleanPhone,
      address: address.trim(),
      district: district.trim() || 'Prakasam',
      state: 'ANDHRA PRADESH',
      size: unitSize || 'Micro',
      certification: 'ZED Bronze',
      certificateStatus: 'Applied / Collected',
      zedId: zedId.trim(),
      zedPassword: zedPassword.trim(),
      zedCredentials: combineZedCredentials(zedId, zedPassword),
      udyamNo: cleanUdyam,
      remarks: remarks.trim(),
    };
  };

  const copyTextToClipboard = async (text, successMsg) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        showToast(successMsg);
        return true;
      }
    } catch {
      // Fallback to execCommand
    }

    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    textArea.style.top = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
      document.body.removeChild(textArea);
      return true;
    } catch {
      document.body.removeChild(textArea);
      showToast('Unable to copy text automatically.', 'error');
      return false;
    }
  };

  const openWhatsAppWithText = async (text) => {
    const cleanPhone = targetWhatsApp.replace(/\D/g, '');
    // WhatsApp URL length safety guard (~1800 chars before encoding limit risks)
    if (text.length > 1800) {
      await copyTextToClipboard(
        text,
        'Report is long — full text copied to clipboard! Paste it directly in WhatsApp.'
      );
      const fallbackUrl = cleanPhone ? `https://wa.me/${cleanPhone}` : `https://wa.me/`;
      window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    const encoded = encodeURIComponent(text);
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const resetForm = () => {
    setEditingId('');
    setIndustryName('');
    setIndustrySearch('');
    setIndustryType(formatBilingualIndustry(MANUFACTURING_INDUSTRIES[0]));
    setCustomIndustryType('');
    setPhNumber('');
    setAddress('');
    setZedId('');
    setZedPassword('');
    setUdyamNo('');
    setUnitSize('Micro');
    setRemarks('');
    industryNameRef.current?.focus();
  };

  const handleSaveRecord = (openWhatsAppAfter = false) => {
    const data = validateAndBuildData();
    if (!data) return;

    if (editingId) {
      setRecords((prev) =>
        prev.map((r) => (r.id === editingId ? { ...r, ...data } : r))
      );
      showToast(`Updated S. No. ${data.slNo} (${data.industryName})`);
    } else {
      const newEntry = {
        id: `zed_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ...data,
        createdAt: new Date().toISOString(),
      };
      setRecords((prev) => [...prev, newEntry]);
      showToast(`Saved S. No. ${data.slNo} to Master Register!`);
    }

    if (openWhatsAppAfter) {
      openWhatsAppWithText(formatRecordForWhatsApp(data));
    }

    resetForm();
  };

  const handleEditRecord = (rec) => {
    setEditingId(rec.id);
    setSlNo(String(rec.slNo));
    setIndustryName(rec.industryName);

    const colVal = rec.collectorName || '';
    if (!colVal) {
      setCollectorSelect('');
      setCustomCollectorName('');
    } else if (STANDARD_COLLECTORS.includes(colVal)) {
      setCollectorSelect(colVal);
      setCustomCollectorName('');
    } else {
      setCollectorSelect('Other');
      setCustomCollectorName(colVal);
    }

    setIndustrySearch('');
    const standardVals = MANUFACTURING_INDUSTRIES.map(formatBilingualIndustry);
    if (
      standardVals.includes(rec.industryType) ||
      rec.industryType === 'Service Sector'
    ) {
      setIndustryType(rec.industryType);
      setCustomIndustryType('');
    } else {
      setIndustryType('NIC 2 Sector');
      setCustomIndustryType(rec.industryType);
    }

    setPhNumber(rec.phNumber);
    setAddress(rec.address);
    setDistrict(rec.district || 'Prakasam');

    if (rec.zedId !== undefined) {
      setZedId(rec.zedId);
      setZedPassword(rec.zedPassword || '');
    } else if (rec.zedCredentials && rec.zedCredentials.includes('/')) {
      const parts = rec.zedCredentials.split('/');
      setZedId(parts[0].trim());
      setZedPassword(parts.slice(1).join('/').trim());
    } else {
      setZedId(rec.zedCredentials || '');
      setZedPassword('');
    }

    setUdyamNo(rec.udyamNo);
    setUnitSize(rec.size || 'Micro');
    setRemarks(rec.remarks || '');

    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`Editing S. No. ${rec.slNo}`);
  };

  const handleDeleteRecord = (rec) => {
    setRecords((prev) => prev.filter((r) => r.id !== rec.id));
    if (editingId === rec.id) resetForm();
    showToast(`Deleted S. No. ${rec.slNo} (${rec.industryName})`, 'warning');
  };

  const handleClearAllClick = () => {
    if (records.length === 0) {
      showToast('No records to clear.', 'warning');
      return;
    }
    if (!isClearArmed) {
      setIsClearArmed(true);
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
      clearTimerRef.current = setTimeout(() => setIsClearArmed(false), 4000);
    } else {
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
      setIsClearArmed(false);
      setRecords([]);
      resetForm();
      showToast('All saved records cleared.', 'warning');
    }
  };

  const handleSendAllWhatsApp = () => {
    if (records.length === 0) {
      showToast('Please save at least one industry record first.', 'error');
      return;
    }
    const header = `*DS PROJECTS — MSME ZED FIELD DATA REPORT*\n*Total Units:* ${records.length}\n━━━━━━━━━━━━━━━━━━━━\n\n`;
    const body = records
      .map(formatRecordForWhatsApp)
      .join('\n\n────────────────────\n\n');
    openWhatsAppWithText(header + body);
  };

  const handleExportCSV = () => {
    if (records.length === 0) {
      showToast('Add at least one record before exporting.', 'warning');
      return;
    }

    const headers = [
      'S. No.',
      'ENTERPRISE NAME',
      'NIC 2 SECTOR',
      'UNIT ADDRESS',
      'STATE',
      'SIZE',
      'CERTIFICATION',
      'CERTIFICATE STATUS',
      'ADDRESS',
      'DISTRICT',
      'REMARKS',
      'PH NUMBER',
      'UDYAM ID',
      'DZED ID / PASSWORD',
      'FIELD DATA COLLECTOR',
    ];

    const csvRows = [
      headers.join(','),
      ...records.map((rec) =>
        [
          rec.slNo,
          csvEscape(rec.industryName),
          csvEscape(rec.industryType),
          csvEscape(rec.address),
          csvEscape(rec.state || 'ANDHRA PRADESH'),
          csvEscape(rec.size || 'Micro'),
          csvEscape(rec.certification || 'ZED Bronze'),
          csvEscape(rec.certificateStatus || 'Applied / Collected'),
          csvEscape(rec.address),
          csvEscape(rec.district || 'Prakasam'),
          csvEscape(rec.remarks || ''),
          csvEscape(`+91 ${rec.phNumber}`),
          csvEscape(rec.udyamNo),
          csvEscape(rec.zedCredentials),
          csvEscape(rec.collectorName || ''),
        ].join(',')
      ),
    ];

    const csvString = `\uFEFF${csvRows.join('\r\n')}`;
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `DS_PROJECTS_MSME_ZED_Master_${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(`Exported ${records.length} records to CSV!`);
  };

  const handleExportExcel = () => {
    if (records.length === 0) {
      showToast('Add at least one record before exporting to Excel.', 'warning');
      return;
    }

    const headers = [
      'S. No.',
      'ENTERPRISE NAME',
      'NIC 2 SECTOR',
      'UNIT ADDRESS',
      'STATE',
      'SIZE',
      'CERTIFICATION',
      'CERTIFICATE STATUS',
      'ADDRESS',
      'DISTRICT',
      'REMARKS',
      'PH NUMBER',
      'UDYAM ID',
      'DZED ID / PASSWORD',
      'FIELD DATA COLLECTOR',
    ];

    const rows = records.map((rec) => [
      rec.slNo,
      rec.industryName,
      rec.industryType,
      rec.address,
      rec.state || 'ANDHRA PRADESH',
      rec.size || 'Micro',
      rec.certification || 'ZED Bronze',
      rec.certificateStatus || 'Applied / Collected',
      rec.address,
      rec.district || 'Prakasam',
      rec.remarks || '',
      `+91 ${rec.phNumber}`,
      rec.udyamNo,
      rec.zedCredentials,
      rec.collectorName || '',
    ]);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = [
      { wch: 8 },
      { wch: 30 },
      { wch: 34 },
      { wch: 28 },
      { wch: 16 },
      { wch: 10 },
      { wch: 14 },
      { wch: 18 },
      { wch: 28 },
      { wch: 15 },
      { wch: 24 },
      { wch: 15 },
      { wch: 22 },
      { wch: 22 },
      { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'MSME ZED Field Data');
    const dateStamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `DS_PROJECTS_MSME_ZED_Master_${dateStamp}.xlsx`);
    showToast(`Exported ${records.length} records to Excel (.xlsx)!`);
  };

  const filteredRecords = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (rec) =>
        String(rec.slNo).includes(q) ||
        rec.industryName.toLowerCase().includes(q) ||
        rec.industryType.toLowerCase().includes(q) ||
        rec.phNumber.includes(q) ||
        rec.address.toLowerCase().includes(q) ||
        (rec.district || '').toLowerCase().includes(q) ||
        rec.zedCredentials.toLowerCase().includes(q) ||
        rec.udyamNo.toLowerCase().includes(q) ||
        (rec.collectorName || '').toLowerCase().includes(q)
    );
  }, [records, tableSearch]);

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl border text-sm font-medium animate-in fade-in slide-in-from-top-3 ${
            toast.type === 'error'
              ? 'bg-rose-700 text-white border-rose-500'
              : toast.type === 'warning'
              ? 'bg-amber-600 text-white border-amber-400'
              : 'bg-[#006400] text-white border-emerald-400'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-5 h-5 shrink-0" />
          ) : toast.type === 'warning' ? (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Executive Header Banner */}
      <div className="bg-gradient-to-r from-[#0f172a] via-[#132a46] to-[#005a00] text-white rounded-2xl shadow-md border border-emerald-700/40 px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-600/25 border border-emerald-400/40 flex items-center justify-center shadow-inner shrink-0">
            <Building2 className="w-6 h-6 text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                MSME ZED Field Data Collector &amp; WhatsApp Format Model
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-600 text-white rounded-full">
                MSME ZED
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              DS PROJECTS &bull; Satyanarayana Puram 2nd Line, Ongole - 523001, Prakasam (Dist), Andhra Pradesh
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-between lg:justify-end">
          <div className="flex items-center bg-slate-900/70 border border-emerald-500/40 rounded-xl px-3 py-1.5 gap-1.5">
            <label
              htmlFor="targetWhatsApp"
              className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 whitespace-nowrap"
            >
              Coordinator WA:
            </label>
            <span className="text-xs font-mono text-slate-400">+</span>
            <input
              type="tel"
              id="targetWhatsApp"
              value={targetWhatsApp}
              onChange={(e) => {
                const clean = e.target.value.replace(/\D/g, '');
                setTargetWhatsApp(clean);
                localStorage.setItem(waStorageKey, clean);
              }}
              placeholder="918592420599"
              className="w-28 sm:w-32 bg-transparent font-mono text-xs sm:text-sm font-semibold text-white focus:outline-none border-b border-transparent focus:border-emerald-400"
            />
            <button
              type="button"
              onClick={() => {
                setTargetWhatsApp(DEFAULT_COORDINATOR_WA);
                localStorage.setItem(waStorageKey, DEFAULT_COORDINATOR_WA);
                showToast('Coordinator WhatsApp reset to +91 8592420599');
              }}
              title="Reset to +91 8592420599"
              className="text-[10px] px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-slate-200 font-semibold transition flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="bg-white/10 border border-white/15 rounded-xl px-3 py-1 text-center">
              <span className="block text-[9px] uppercase tracking-wider text-slate-300">
                Saved
              </span>
              <span className="text-xs sm:text-sm font-extrabold font-mono text-emerald-300">
                {records.length}
              </span>
            </div>
            <button
              type="button"
              onClick={handleExportExcel}
              className="bg-[#006400] hover:bg-[#004d00] active:scale-95 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl shadow-sm transition flex items-center gap-1.5 border border-emerald-400/40 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top Grid: Field Data Entry Form (Left) + Live WhatsApp Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Field Data Entry Form */}
        <section className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-slate-900 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-slate-800">
            <div>
              <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
                <span>MSME ZED Field Data Entry Form</span>
              </h2>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Enter unit details in exact sequence for WhatsApp &amp; Excel reporting
              </p>
            </div>
            {editingId && (
              <span className="px-2.5 py-1 text-xs font-bold bg-amber-500 text-slate-950 rounded-lg">
                Editing Row
              </span>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveRecord(false);
            }}
            className="p-4 sm:p-5 space-y-4"
            noValidate
          >
            {/* 1. Sl. No. & 2. Collector Name */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label
                  htmlFor="slNo"
                  className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-1"
                >
                  1. Sl. No. (S. No.) <span className="text-rose-600">*</span>
                </label>
                <input
                  ref={slNoRef}
                  type="number"
                  id="slNo"
                  min="1"
                  required
                  value={slNo}
                  onChange={(e) => setSlNo(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="collectorName"
                  className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-1"
                >
                  2. Field Data Collector Name{' '}
                  <span className="text-slate-400 font-normal normal-case">
                    (Optional / Quick-Select)
                  </span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    id="collectorName"
                    value={collectorSelect}
                    onChange={(e) => setCollectorSelect(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                  >
                    <option value="">-- Select Collector (Optional) --</option>
                    {STANDARD_COLLECTORS.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                    <option value="Other">Other (Type Name)</option>
                  </select>
                  {collectorSelect === 'Other' && (
                    <input
                      type="text"
                      value={customCollectorName}
                      onChange={(e) => setCustomCollectorName(e.target.value)}
                      placeholder="Enter collector name..."
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* 3. Name of Industry */}
            <div>
              <label
                htmlFor="industryName"
                className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-1"
              >
                3. Name of Industry (Enterprise Name){' '}
                <span className="text-rose-600">*</span>
              </label>
              <input
                ref={industryNameRef}
                type="text"
                id="industryName"
                placeholder="e.g., Sri Lakshmi Granite & Minerals"
                required
                value={industryName}
                onChange={(e) => setIndustryName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
              />
            </div>

            {/* 4. Type of Industry (NIC 2 Sector) */}
            <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label
                  htmlFor="industryType"
                  className="block text-xs font-bold text-slate-900 uppercase tracking-wide"
                >
                  4. Type of Industry (NIC 2 Sector){' '}
                  <span className="text-rose-600">*</span>
                </label>
                <div className="relative w-full sm:w-64">
                  <input
                    type="text"
                    value={industrySearch}
                    onChange={(e) => setIndustrySearch(e.target.value)}
                    placeholder="Search English / తెలుగు / No..."
                    className="w-full pl-7 pr-7 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs text-slate-900 focus:ring-2 focus:ring-emerald-600 outline-none transition"
                  />
                  <Search className="w-3.5 h-3.5 text-emerald-700 absolute left-2 top-2" />
                  {industrySearch && (
                    <button
                      type="button"
                      onClick={() => setIndustrySearch('')}
                      title="Clear search"
                      className="text-slate-400 hover:text-slate-700 text-xs font-bold absolute right-2 top-1.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <select
                id="industryType"
                value={industryType}
                onChange={(e) => {
                  const val = e.target.value;
                  setIndustryType(val);
                  if (val === 'NIC 2 Sector') {
                    setTimeout(() => customIndustryRef.current?.focus(), 0);
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 bg-white focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
              >
                {filteredIndustries.length > 0 && (
                  <optgroup label="MSME Manufacturing Categories (English & తెలుగు)">
                    {filteredIndustries.map((item) => {
                      const val = formatBilingualIndustry(item);
                      return (
                        <option key={item.no} value={val}>
                          {val}
                        </option>
                      );
                    })}
                  </optgroup>
                )}
                <optgroup label="Custom / Other Classification">
                  <option value="NIC 2 Sector">
                    NIC 2 Sector / Other (Custom Input)
                  </option>
                  <option value="Service Sector">
                    Service Sector (సేవా రంగం)
                  </option>
                </optgroup>
              </select>

              {industryType === 'NIC 2 Sector' && (
                <input
                  ref={customIndustryRef}
                  type="text"
                  value={customIndustryType}
                  onChange={(e) => setCustomIndustryType(e.target.value)}
                  placeholder="Enter custom Type of Industry / NIC 2 Sector..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                />
              )}

              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] leading-relaxed text-slate-700 space-y-1">
                <p>
                  <strong className="text-[#006400]">Note (Manufacturing Unit):</strong>{' '}
                  Any industry that takes raw material and produces a final product using machinery is classified as a Manufacturing Unit.
                </p>
                <p>
                  <strong className="text-[#006400]">గమనిక:</strong> ఏదైనా ముడి సరుకును (Raw Material) తీసుకొని, యంత్రాల (Machinery) సహాయంతో తుది ఉత్పత్తిగా (Final Product) తయారు చేసే అన్ని పరిశ్రమలను తయారీ యూనిట్ (Manufacturing Unit) అంటారు.
                </p>
              </div>
            </div>

            {/* 5. 10-Digit Ph Number */}
            <div>
              <label
                htmlFor="phNumber"
                className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-1"
              >
                5. Ph Number (10-Digit Mobile){' '}
                <span className="text-rose-600">*</span>
              </label>
              <div className="flex rounded-xl border border-slate-300 overflow-hidden focus-within:ring-2 focus-within:ring-emerald-600 focus-within:border-emerald-600 bg-white">
                <span className="px-3.5 py-2.5 bg-slate-100 text-slate-700 font-semibold text-sm border-r border-slate-300 select-none">
                  +91
                </span>
                <input
                  ref={phNumberRef}
                  type="tel"
                  id="phNumber"
                  inputMode="numeric"
                  placeholder="9876543210"
                  required
                  value={phNumber}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(-10);
                    setPhNumber(digits);
                  }}
                  className="w-full px-3.5 py-2.5 text-sm font-mono font-medium text-slate-900 outline-none"
                />
              </div>
            </div>

            {/* 6. Address & District */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <label
                  htmlFor="address"
                  className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-1"
                >
                  6. Address (Unit Address){' '}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  ref={addressRef}
                  type="text"
                  id="address"
                  placeholder="e.g., Plot 14, Industrial Estate, Ongole"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                />
              </div>

              <div>
                <label
                  htmlFor="district"
                  className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-1"
                >
                  District
                </label>
                <input
                  type="text"
                  id="district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="e.g., Prakasam"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                />
              </div>
            </div>

            {/* 7. ZED ID & Password */}
            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-1">
                7. ZED ID &amp; Password (DZED ID / Password){' '}
                <span className="text-rose-600">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  ref={zedIdRef}
                  type="text"
                  value={zedId}
                  onChange={(e) => setZedId(e.target.value)}
                  placeholder="DZED ID (e.g., ZED123456)"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                />
                <input
                  ref={zedPasswordRef}
                  type="text"
                  value={zedPassword}
                  onChange={(e) => setZedPassword(e.target.value)}
                  placeholder="ZED Password (e.g., Pass@123)"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-slate-900 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                />
              </div>
            </div>

            {/* 8. Udyam No, Size & Remarks */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <label
                  htmlFor="udyamNo"
                  className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-1"
                >
                  8. Udyam No (Udyam ID){' '}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  ref={udyamNoRef}
                  type="text"
                  id="udyamNo"
                  placeholder="UDYAM-AP-16-0000000"
                  required
                  value={udyamNo}
                  onChange={(e) => setUdyamNo(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono uppercase text-slate-900 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                />
              </div>

              <div>
                <label
                  htmlFor="unitSize"
                  className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-1"
                >
                  Enterprise Size
                </label>
                <select
                  id="unitSize"
                  value={unitSize}
                  onChange={(e) => setUnitSize(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                >
                  <option value="Micro">Micro</option>
                  <option value="Small">Small</option>
                  <option value="Medium">Medium</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="remarks"
                className="block text-xs font-bold text-slate-800 uppercase tracking-wide mb-1"
              >
                Remarks <span className="text-slate-400 font-normal normal-case">(Optional)</span>
              </label>
              <input
                type="text"
                id="remarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g., Owner verified, documents collected"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
              />
            </div>

            {/* Submit & Quick WhatsApp Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
                type="submit"
                className="flex-1 bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-bold text-sm py-3 px-4 rounded-xl shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4 text-emerald-400" />
                <span>{editingId ? 'Update Record' : 'Save Entry & Next'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSaveRecord(true)}
                className="flex-1 bg-[#006400] hover:bg-[#004d00] active:scale-[0.99] text-white font-bold text-sm py-3 px-4 rounded-xl shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Save &amp; Send WhatsApp</span>
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold text-sm py-3 px-4 rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Live WhatsApp Format Model Preview */}
        <aside className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-gradient-to-r from-[#0f172a] to-[#005a00] text-white px-4 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider">
                  WhatsApp Format Model
                </h3>
              </div>
              <span className="text-[10px] font-mono bg-white/15 px-2 py-0.5 rounded text-emerald-200">
                LIVE PREVIEW
              </span>
            </div>

            <div className="p-4 bg-[#efeae2] border-b border-slate-200">
              <div className="bg-white rounded-2xl rounded-tl-none p-4 shadow-sm border border-slate-200/90 text-xs sm:text-[13px] leading-relaxed text-slate-900 font-sans whitespace-pre-line">
                {livePreviewText}
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-600">
                <span>Updates automatically as you fill fields</span>
                <span className="font-bold text-[#006400]">✓✓ Ready to Share</span>
              </div>
            </div>

            <div className="p-4 bg-slate-50 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() =>
                  copyTextToClipboard(
                    livePreviewText,
                    'WhatsApp Format Model copied to clipboard!'
                  )
                }
                className="flex-1 bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white text-xs sm:text-sm font-bold py-2.5 px-3.5 rounded-xl transition flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <Copy className="w-4 h-4 text-emerald-400" />
                <span>Copy Format Model</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const data = validateAndBuildData();
                  if (!data) return;
                  openWhatsAppWithText(formatRecordForWhatsApp(data));
                }}
                className="flex-1 bg-[#16a34a] hover:bg-[#15803d] active:scale-[0.99] text-white text-xs sm:text-sm font-bold py-2.5 px-3.5 rounded-xl transition flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send Single Entry via WhatsApp</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Persistent Master Spreadsheet Register */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 bg-slate-900 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-sm bg-emerald-400" />
              <span>MSME ZED Master Spreadsheet Register</span>
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Auto-saved locally on device &bull; Exact columns matching AP MSME ZED master sheet
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Search enterprise, Udyam, phone..."
                className="w-full sm:w-56 pl-8 pr-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-xs text-white placeholder-slate-400 focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            </div>

            <button
              type="button"
              onClick={handleSendAllWhatsApp}
              className="px-3.5 py-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Send All Records via WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3.5 py-2 rounded-xl bg-[#006400] hover:bg-[#004d00] text-white border border-emerald-500/40 text-xs font-bold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={handleClearAllClick}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                isClearArmed
                  ? 'bg-rose-600 text-white border border-rose-400 font-bold'
                  : 'bg-rose-950/70 hover:bg-rose-800 text-rose-200 border border-rose-700/60'
              }`}
            >
              {isClearArmed ? 'Tap Again to Confirm Clear' : 'Clear All'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs min-w-[1440px]">
            <thead>
              <tr className="bg-[#006400] text-white uppercase tracking-wider text-[10px] font-bold border-b-2 border-[#004200]">
                <th className="py-3 px-2.5 border-r border-emerald-700 text-center w-14">S. No.</th>
                <th className="py-3 px-3 border-r border-emerald-700 min-w-[160px]">ENTERPRISE NAME</th>
                <th className="py-3 px-3 border-r border-emerald-700 min-w-[180px]">NIC 2 SECTOR</th>
                <th className="py-3 px-3 border-r border-emerald-700 min-w-[150px]">UNIT ADDRESS</th>
                <th className="py-3 px-2.5 border-r border-emerald-700 text-center w-24">STATE</th>
                <th className="py-3 px-2.5 border-r border-emerald-700 text-center w-20">SIZE</th>
                <th className="py-3 px-2.5 border-r border-emerald-700 text-center w-28">CERTIFICATION</th>
                <th className="py-3 px-2.5 border-r border-emerald-700 text-center w-28">CERTIFICATE STATUS</th>
                <th className="py-3 px-3 border-r border-emerald-700 min-w-[150px]">ADDRESS</th>
                <th className="py-3 px-2.5 border-r border-emerald-700 text-center">DISTRICT</th>
                <th className="py-3 px-3 border-r border-emerald-700 whitespace-nowrap">PH NUMBER</th>
                <th className="py-3 px-3 border-r border-emerald-700 whitespace-nowrap">UDYAM ID</th>
                <th className="py-3 px-3 border-r border-emerald-700 whitespace-nowrap">DZED ID / PASSWORD</th>
                <th className="py-3 px-3 border-r border-emerald-700 min-w-[140px]">REMARKS</th>
                <th className="py-3 px-3 text-center w-28">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filteredRecords.map((rec, idx) => (
                <tr
                  key={rec.id}
                  className={`${
                    idx % 2 === 0 ? 'bg-white' : 'bg-emerald-50/40'
                  } hover:bg-sky-50/70 transition`}
                >
                  <td className="py-2.5 px-2.5 border-r border-slate-200 font-mono font-bold text-center text-slate-900">
                    {rec.slNo}
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 font-semibold text-slate-900">
                    <div>{rec.industryName}</div>
                    {rec.collectorName && (
                      <div className="text-[10px] text-slate-500 font-normal">
                        By: {rec.collectorName}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 text-slate-800">
                    <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-950 font-medium text-[11px]">
                      {rec.industryType}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 text-slate-700">
                    {rec.address}
                  </td>
                  <td className="py-2.5 px-2.5 border-r border-slate-200 text-center text-[11px] font-semibold text-slate-700">
                    {rec.state || 'ANDHRA PRADESH'}
                  </td>
                  <td className="py-2.5 px-2.5 border-r border-slate-200 text-center text-[11px] font-medium text-slate-700">
                    {rec.size || 'Micro'}
                  </td>
                  <td className="py-2.5 px-2.5 border-r border-slate-200 text-center text-[11px] font-medium text-slate-700">
                    {rec.certification || 'ZED Bronze'}
                  </td>
                  <td className="py-2.5 px-2.5 border-r border-slate-200 text-center">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold text-[10px]">
                      {rec.certificateStatus || 'Collected'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 text-slate-700">
                    {rec.address}
                  </td>
                  <td className="py-2.5 px-2.5 border-r border-slate-200 text-center font-semibold text-slate-800">
                    {rec.district || 'Prakasam'}
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 font-mono text-slate-900 whitespace-nowrap">
                    +91 {rec.phNumber}
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 font-mono font-bold text-[#0f4c81] whitespace-nowrap">
                    {rec.udyamNo}
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 font-mono text-slate-800 whitespace-nowrap">
                    {rec.zedCredentials}
                  </td>
                  <td className="py-2.5 px-3 border-r border-slate-200 text-slate-600 text-[11px]">
                    {rec.remarks || '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openWhatsAppWithText(formatRecordForWhatsApp(rec))}
                        title="Send Row via WhatsApp"
                        className="p-1.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditRecord(rec)}
                        title="Edit Row"
                        className="p-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-[#0f4c81] transition cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecord(rec)}
                        title="Delete Row"
                        className="p-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredRecords.length === 0 && (
          <div className="py-10 px-4 text-center bg-slate-50/60">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-[#006400] mx-auto flex items-center justify-center mb-3 border border-emerald-200">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              {records.length === 0
                ? 'No MSME ZED Records Saved Yet'
                : 'No Matching Records Found'}
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              {records.length === 0
                ? 'Complete the Field Data Entry Form above and click Save Entry & Next to populate the Excel spreadsheet register.'
                : 'Try adjusting your search query.'}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
