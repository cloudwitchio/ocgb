import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Filter,
  Flag,
  ImagePlus,
  Landmark,
  ListOrdered,
  Lock,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { Lang } from '../i18n/translations';
import {
  api,
  isClubAccountAdmin,
  type AccountingCategory,
  type AccountingPaymentMethod,
  type AccountingTransaction,
  type AccountingTransactionInput,
  type AccountingTxType,
  type Member,
  type Team,
} from '../types/api';
import { TournamentFeesPanel } from './TournamentFeesPanel';

interface ClubAccountSectionProps {
  lang: Lang;
  teams: Team[];
  members: Member[];
  currentUser: Member | null;
  onRequireLogin: () => void;
  onNotify: (msg: string) => void;
}

interface CategoryMeta {
  id: AccountingCategory;
  en: string;
  kr: string;
  defaultType: AccountingTxType;
  badgeClass: string;
}

const CATEGORIES: CategoryMeta[] = [
  {
    id: 'carryover',
    en: 'Carry-Over Balance',
    kr: '이월금',
    defaultType: 'income',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
  },
  {
    id: 'dues',
    en: 'Annual Dues',
    kr: '연회비',
    defaultType: 'income',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    id: 'donation',
    en: 'Donation / Sponsor',
    kr: '도네이션 · 후원',
    defaultType: 'income',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  {
    id: 'green_fee',
    en: 'Green Fee Collected',
    kr: '그린피 수금',
    defaultType: 'income',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  {
    id: 'tournament_course',
    en: 'Course Payment',
    kr: '골프장 결제',
    defaultType: 'expense',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  {
    id: 'prizes',
    en: 'Prizes & Trophies',
    kr: '시상 · 트로피',
    defaultType: 'expense',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  {
    id: 'dining',
    en: 'Dining & Events',
    kr: '식사 · 연말행사',
    defaultType: 'expense',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
  },
  {
    id: 'operations',
    en: 'Club Operations',
    kr: '운영비 · 경비',
    defaultType: 'expense',
    badgeClass: 'bg-stone-100 text-stone-800 border-stone-300',
  },
  {
    id: 'other',
    en: 'Other',
    kr: '기타',
    defaultType: 'expense',
    badgeClass: 'bg-gray-100 text-gray-800 border-gray-300',
  },
];

const CATEGORY_MAP = new Map<AccountingCategory, CategoryMeta>(
  CATEGORIES.map((c) => [c.id, c]),
);

const PAYMENT_METHODS: { id: AccountingPaymentMethod; en: string; kr: string }[] = [
  { id: 'venmo', en: 'Venmo', kr: 'Venmo' },
  { id: 'zelle', en: 'Zelle', kr: 'Zelle' },
  { id: 'cash', en: 'Cash', kr: '현금' },
  { id: 'check', en: 'Check', kr: '수표 (Check)' },
  { id: 'card', en: 'Card', kr: '카드' },
  { id: 'bank', en: 'Bank Transfer', kr: '계좌이체' },
];

const EVENT_TAG_PRESETS = [
  '2027 Annual Dues',
  '2027-01 Talega Opener',
  '2027-02 Monthly Tournament',
  '2027 Season Sponsorship',
  'General Club Fund',
];

const MONTH_OPTIONS = [
  { value: '01', en: 'Jan', kr: '1월' },
  { value: '02', en: 'Feb', kr: '2월' },
  { value: '03', en: 'Mar', kr: '3월' },
  { value: '04', en: 'Apr', kr: '4월' },
  { value: '05', en: 'May', kr: '5월' },
  { value: '06', en: 'Jun', kr: '6월' },
  { value: '07', en: 'Jul', kr: '7월' },
  { value: '08', en: 'Aug', kr: '8월' },
  { value: '09', en: 'Sep', kr: '9월' },
  { value: '10', en: 'Oct', kr: '10월' },
  { value: '11', en: 'Nov', kr: '11월' },
  { value: '12', en: 'Dec', kr: '12월' },
];

function formatUsd(amount: number, showSign = false): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (amount < 0) return `-$${formatted}`;
  if (showSign && amount > 0) return `+$${formatted}`;
  return `$${formatted}`;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

interface TransactionWithBalance extends AccountingTransaction {
  runningBalance: number;
}

export const ClubAccountSection: React.FC<ClubAccountSectionProps> = ({
  lang,
  teams,
  members,
  currentUser,
  onRequireLogin,
  onNotify,
}) => {
  const canManage = isClubAccountAdmin(currentUser);
  const [accountTab, setAccountTab] = useState<'ledger' | 'fees'>('ledger');

  const [transactions, setTransactions] = useState<AccountingTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<'all' | AccountingTxType>('all');
  const [selectedCategory, setSelectedCategory] = useState<'all' | AccountingCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<AccountingTransaction | null>(null);
  const [receiptModalTx, setReceiptModalTx] = useState<AccountingTransaction | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Editor form state
  const [formType, setFormType] = useState<AccountingTxType>('income');
  const [formDate, setFormDate] = useState(getTodayIso());
  const [formCategory, setFormCategory] = useState<AccountingCategory>('dues');
  const [formAmount, setFormAmount] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formMemberName, setFormMemberName] = useState('');
  const [formEventTag, setFormEventTag] = useState('2027 Annual Dues');
  const [formPaymentMethod, setFormPaymentMethod] = useState<AccountingPaymentMethod>('venmo');
  const [formNotes, setFormNotes] = useState('');
  const [formReceiptRef, setFormReceiptRef] = useState('');
  const [formReceiptPreview, setFormReceiptPreview] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const receiptInputRef = useRef<HTMLInputElement | null>(null);

  const loadLedger = useCallback(async () => {
    if (!currentUser) {
      setTransactions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.getAccountingTransactions();
      setTransactions(res.transactions);
      setSetupRequired(Boolean(res.setupRequired));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load ledger.');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  // Compute true chronological running balance across all transactions
  const ledgerWithBalance = useMemo<TransactionWithBalance[]>(() => {
    const asc = [...transactions].sort((a, b) => {
      if (a.txDate !== b.txDate) return a.txDate.localeCompare(b.txDate);
      return a.createdAt.localeCompare(b.createdAt);
    });
    let balance = 0;
    const computed = asc.map((tx) => {
      balance += tx.txType === 'income' ? tx.amount : -tx.amount;
      return { ...tx, runningBalance: Number(balance.toFixed(2)) };
    });
    // Return newest-first for display
    return computed.reverse();
  }, [transactions]);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      if (tx.txDate.length >= 4) set.add(tx.txDate.slice(0, 4));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  // Overall totals (all-time balance)
  const overallStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let duesIncome = 0;
    let donationIncome = 0;
    let greenFeeIncome = 0;
    for (const tx of transactions) {
      if (tx.txType === 'income') {
        income += tx.amount;
        if (tx.category === 'dues') duesIncome += tx.amount;
        else if (tx.category === 'donation') donationIncome += tx.amount;
        else if (tx.category === 'green_fee') greenFeeIncome += tx.amount;
      } else {
        expense += tx.amount;
      }
    }
    return {
      balance: income - expense,
      income,
      expense,
      duesIncome,
      donationIncome,
      greenFeeIncome,
      count: transactions.length,
    };
  }, [transactions]);

  // Category totals (respecting Year filter so members can inspect a given season)
  const categoryTotals = useMemo(() => {
    const map = new Map<AccountingCategory, { income: number; expense: number; count: number }>();
    for (const tx of transactions) {
      if (selectedYear !== 'all' && !tx.txDate.startsWith(selectedYear)) continue;
      const prev = map.get(tx.category) ?? { income: 0, expense: 0, count: 0 };
      if (tx.txType === 'income') prev.income += tx.amount;
      else prev.expense += tx.amount;
      prev.count += 1;
      map.set(tx.category, prev);
    }
    return map;
  }, [transactions, selectedYear]);

  const filteredLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ledgerWithBalance.filter((tx) => {
      if (selectedYear !== 'all' && !tx.txDate.startsWith(selectedYear)) return false;
      if (selectedMonth !== 'all' && tx.txDate.slice(5, 7) !== selectedMonth) return false;
      if (selectedType !== 'all' && tx.txType !== selectedType) return false;
      if (selectedCategory !== 'all' && tx.category !== selectedCategory) return false;
      if (q) {
        const cat = CATEGORY_MAP.get(tx.category);
        const hay = [
          tx.description,
          tx.memberName,
          tx.eventTag,
          tx.notes,
          tx.txDate,
          tx.paymentMethod,
          tx.createdByName,
          cat?.en ?? '',
          cat?.kr ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    ledgerWithBalance,
    selectedYear,
    selectedMonth,
    selectedType,
    selectedCategory,
    searchQuery,
  ]);

  const filteredTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filteredLedger) {
      if (tx.txType === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [filteredLedger]);

  const hasActiveFilters =
    selectedYear !== 'all' ||
    selectedMonth !== 'all' ||
    selectedType !== 'all' ||
    selectedCategory !== 'all' ||
    searchQuery.trim().length > 0;

  const sortedMemberNames = useMemo(
    () =>
      [...members]
        .map((m) => m.name)
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [members],
  );

  const openCreateModal = (presetType: AccountingTxType = 'income') => {
    setEditingTx(null);
    setFormType(presetType);
    setFormDate(getTodayIso());
    setFormCategory(presetType === 'income' ? 'dues' : 'tournament_course');
    setFormAmount('');
    setFormDescription('');
    setFormMemberName('');
    setFormEventTag(presetType === 'income' ? '2027 Annual Dues' : '2027-01 Talega Opener');
    setFormPaymentMethod('venmo');
    setFormNotes('');
    setFormReceiptRef('');
    setFormReceiptPreview('');
    setFormError('');
    setEditorOpen(true);
  };

  const openPrefilledExpenseModal = (preset: {
    category: AccountingCategory;
    txDate: string;
    eventTag: string;
    description: string;
    memberName: string;
  }) => {
    setEditingTx(null);
    setFormType('expense');
    setFormDate(preset.txDate);
    setFormCategory(preset.category);
    setFormAmount('');
    setFormDescription(preset.description);
    setFormMemberName(preset.memberName);
    setFormEventTag(preset.eventTag);
    setFormPaymentMethod('card');
    setFormNotes('');
    setFormReceiptRef('');
    setFormReceiptPreview('');
    setFormError('');
    setEditorOpen(true);
  };

  const openEditModal = (tx: AccountingTransaction) => {
    setEditingTx(tx);
    setFormType(tx.txType);
    setFormDate(tx.txDate);
    setFormCategory(tx.category);
    setFormAmount(tx.amount.toFixed(2));
    setFormDescription(tx.description);
    setFormMemberName(tx.memberName);
    setFormEventTag(tx.eventTag);
    setFormPaymentMethod(tx.paymentMethod);
    setFormNotes(tx.notes);
    setFormReceiptRef(tx.receiptStorageRef);
    setFormReceiptPreview(tx.receiptUrl);
    setFormError('');
    setEditorOpen(true);
  };

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingReceipt(true);
    setFormError('');
    try {
      const uploaded = await api.uploadAccountingReceipt(file);
      setFormReceiptRef(uploaded.storageRef);
      setFormReceiptPreview(uploaded.previewUrl);
      onNotify(lang === 'kr' ? '영수증 이미지가 첨부되었습니다.' : 'Receipt image attached.');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : lang === 'kr'
            ? '영수증 업로드에 실패했습니다.'
            : 'Receipt upload failed.',
      );
    } finally {
      setUploadingReceipt(false);
      if (receiptInputRef.current) receiptInputRef.current.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(formAmount.replace(/[$,\s]/g, ''));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError(
        lang === 'kr' ? '0보다 큰 금액을 입력해 주세요.' : 'Please enter an amount greater than 0.',
      );
      return;
    }
    if (!formDescription.trim()) {
      setFormError(
        lang === 'kr' ? '내역 설명을 입력해 주세요.' : 'Please enter a description.',
      );
      return;
    }

    const payload: AccountingTransactionInput = {
      txDate: formDate,
      txType: formType,
      category: formCategory,
      amount: numericAmount,
      description: formDescription.trim(),
      memberName: formMemberName.trim(),
      eventTag: formEventTag.trim(),
      paymentMethod: formPaymentMethod,
      receiptStorageRef: formReceiptRef,
      notes: formNotes.trim(),
    };

    setSaving(true);
    setFormError('');
    try {
      if (editingTx) {
        await api.updateAccountingTransaction(editingTx.id, payload);
        onNotify(lang === 'kr' ? '회계 내역이 수정되었습니다.' : 'Ledger entry updated.');
      } else {
        await api.createAccountingTransaction(payload);
        onNotify(lang === 'kr' ? '새 회계 내역이 등록되었습니다.' : 'Ledger entry added.');
      }
      setEditorOpen(false);
      await loadLedger();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tx: AccountingTransaction) => {
    const confirmMsg =
      lang === 'kr'
        ? `[${tx.txDate}] "${tx.description}" (${formatUsd(tx.amount)}) 내역을 삭제할까요?`
        : `Delete entry [${tx.txDate}] "${tx.description}" (${formatUsd(tx.amount)})?`;
    if (!window.confirm(confirmMsg)) return;

    setDeletingId(tx.id);
    try {
      await api.deleteAccountingTransaction(tx.id);
      onNotify(lang === 'kr' ? '회계 내역이 삭제되었습니다.' : 'Ledger entry deleted.');
      await loadLedger();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Date',
      'Type',
      'Category',
      'Description',
      'Member / Payee',
      'Event / Tag',
      'Method',
      'Income ($)',
      'Expense ($)',
      'Running Balance ($)',
      'Notes',
      'Recorded By',
    ];
    const rows = filteredLedger.map((tx) => {
      const cat = CATEGORY_MAP.get(tx.category);
      return [
        tx.txDate,
        tx.txType === 'income' ? 'Income' : 'Expense',
        lang === 'kr' ? (cat?.kr ?? tx.category) : (cat?.en ?? tx.category),
        tx.description,
        tx.memberName,
        tx.eventTag,
        tx.paymentMethod.toUpperCase(),
        tx.txType === 'income' ? tx.amount.toFixed(2) : '',
        tx.txType === 'expense' ? tx.amount.toFixed(2) : '',
        tx.runningBalance.toFixed(2),
        tx.notes,
        tx.createdByName,
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csv = `\uFEFF${header.map(escapeCsvCell).join(',')}\n${rows.join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OCGB-Club-Account-${getTodayIso()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(lang === 'kr' ? 'CSV 파일로 내보냈습니다.' : 'Exported ledger to CSV.');
  };

  // Defense-in-depth gate if someone navigates directly to /history/account while signed out
  if (!currentUser) {
    return (
      <section className="ocgb-card rounded-[14px] p-8 sm:p-12 text-center max-w-xl mx-auto">
        <div className="w-14 h-14 rounded-2xl bg-[#0e2847] text-[#f5dda4] flex items-center justify-center mx-auto mb-4 shadow-md">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="font-editorial italic font-extrabold text-2xl sm:text-3xl text-[#0e2847]">
          {lang === 'kr' ? '정회원 전용 페이지입니다' : 'Members-Only Club Account'}
        </h2>
        <p className="mt-2 text-sm text-[#4a6078] max-w-md mx-auto">
          {lang === 'kr'
            ? 'OCGB 클럽 회계 출납부는 로그인한 정회원에게만 공개됩니다. 먼저 회원 로그인을 해 주세요.'
            : 'The OCGB Club Account ledger is strictly visible to signed-in league members. Please sign in to continue.'}
        </p>
        <button
          type="button"
          onClick={onRequireLogin}
          className="mt-6 min-h-[46px] px-6 py-2.5 rounded-lg bg-gradient-to-b from-[#9c2026] to-[#7c1318] hover:from-[#ad252c] hover:to-[#8b161c] text-white text-sm font-extrabold shadow-md cursor-pointer transition-all"
        >
          {lang === 'kr' ? '회원 로그인' : 'Member Sign In'}
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {/* Top Hero Banner */}
      <div className="ocgb-card rounded-[14px] overflow-hidden border border-[#d6c9b2]">
        <div className="bg-gradient-to-r from-[#0b1f38] via-[#133259] to-[#0f3b35] text-white px-5 py-6 sm:px-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 text-[10.5px] font-extrabold tracking-[0.12em] uppercase">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{lang === 'kr' ? '정회원 전용 · 투명 회계' : 'MEMBERS ONLY · TRANSPARENT LEDGER'}</span>
              </span>
              {canManage && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#e6c98a]/25 border border-[#e6c98a]/50 text-[#f8e4b2] text-[10.5px] font-extrabold tracking-wider uppercase">
                  <Landmark className="w-3 h-3" />
                  <span>{lang === 'kr' ? '운영진 관리 권한' : 'OFFICER ACCESS'}</span>
                </span>
              )}
            </div>
            <h2 className="font-editorial italic font-extrabold text-2xl sm:text-3xl text-white">
              {lang === 'kr' ? 'OCGB 클럽 회계 출납부' : 'OCGB Club Account Ledger'}
            </h2>
            <p className="text-xs sm:text-sm text-white/80 mt-1 max-w-2xl">
              {lang === 'kr'
                ? '연회비, 후원 도네이션, 정기전 그린피 및 클럽 경비의 모든 입출금 내역과 영수증을 회원들에게 투명하게 공유합니다.'
                : 'Transparent record of OCGB annual dues, member donations, tournament green fees, club expenses, and receipts.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadLedger()}
              disabled={loading}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{lang === 'kr' ? '새로고침' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLedger.length === 0}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-45 border border-white/20 text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            {canManage && (
              <button
                type="button"
                onClick={() => openCreateModal('income')}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e6c98a] hover:bg-[#f0d8a2] text-[#0c2340] text-xs font-extrabold shadow-md transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.6]" />
                <span>{lang === 'kr' ? '내역 추가' : 'Add Entry'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sub-Tabs: Full Ledger vs Monthly Tournament Green Fees */}
      <div className="inline-flex flex-wrap rounded-xl bg-[#ebe3d3] p-1.5 border border-[#d6ccb9] gap-1">
        <button
          type="button"
          onClick={() => setAccountTab('ledger')}
          className={`min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
            accountTab === 'ledger'
              ? 'bg-[#0e2847] text-white shadow-sm'
              : 'text-[#28405c] hover:text-[#0e2847]'
          }`}
        >
          <ListOrdered className={`w-4 h-4 ${accountTab === 'ledger' ? 'text-[#e6c98a]' : 'text-[#0e2847]'}`} />
          <span>{lang === 'kr' ? '전체 출납부 (Ledger)' : 'Full Ledger'}</span>
        </button>
        <button
          type="button"
          onClick={() => setAccountTab('fees')}
          className={`min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
            accountTab === 'fees'
              ? 'bg-[#0f4c45] text-white shadow-sm'
              : 'text-[#28405c] hover:text-[#0e2847]'
          }`}
        >
          <Flag className={`w-4 h-4 ${accountTab === 'fees' ? 'text-[#a7f3d0]' : 'text-emerald-700'}`} />
          <span>{lang === 'kr' ? '대회 그린피 정산 (Green Fees)' : 'Tournament Green Fees'}</span>
        </button>
      </div>

      {accountTab === 'fees' ? (
        <TournamentFeesPanel
          lang={lang}
          teams={teams}
          members={members}
          canManage={canManage}
          transactions={transactions}
          onReloadLedger={loadLedger}
          onOpenPrefilledExpense={openPrefilledExpenseModal}
          onNotify={onNotify}
        />
      ) : (
        <>
      {/* First-Time Supabase SQL Setup Notice (Only shown if table not yet created) */}
      {setupRequired && (
        <div className="rounded-xl border-2 border-amber-400/70 bg-amber-50 p-5 text-[#0e2847]">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1.5 text-sm">
              <div className="font-extrabold text-amber-950">
                {lang === 'kr'
                  ? '회계 데이터베이스 초기 설정이 필요합니다 (1회 실행)'
                  : 'One-Time Supabase Accounting Table Setup Required'}
              </div>
              <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
                {lang === 'kr'
                  ? 'Supabase Dashboard → SQL Editor에서 프로젝트의 supabase/accounting.sql 파일을 한 번 실행하면 회원 전용 보안(RLS)이 적용된 회계 출납부가 즉시 활성화됩니다.'
                  : 'Run supabase/accounting.sql once in your Supabase Dashboard → SQL Editor to activate the members-only RLS ledger table and private receipt bucket.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {loadError && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">
          {loadError}
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Current Balance */}
        <div className="ocgb-card rounded-xl p-5 border-2 border-[#0e2847]/20 bg-gradient-to-br from-white to-[#f6f1e6]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#55677d]">
              {lang === 'kr' ? '현재 클럽 잔액' : 'Current Balance'}
            </span>
            <span className="w-8 h-8 rounded-lg bg-[#0e2847] text-[#e6c98a] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div
            className={`mt-2 text-2xl sm:text-3xl font-black tabular-nums ${
              overallStats.balance < 0 ? 'text-[#9b1c22]' : 'text-[#0e2847]'
            }`}
          >
            {formatUsd(overallStats.balance)}
          </div>
          <div className="mt-1.5 text-[11.5px] font-semibold text-[#5a6f86]">
            {lang === 'kr'
              ? `전체 누적 ${overallStats.count}건 기준`
              : `Across ${overallStats.count} recorded entries`}
          </div>
        </div>

        {/* 2. Total Income */}
        <div className="ocgb-card rounded-xl p-5 border border-emerald-200 bg-white">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
              {lang === 'kr' ? '총 수입 (입금)' : 'Total Income'}
            </span>
            <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-black text-emerald-700 tabular-nums">
            {formatUsd(overallStats.income, true)}
          </div>
          <div className="mt-1.5 text-[11px] font-semibold text-[#55677d] truncate">
            {lang === 'kr'
              ? `회비 ${formatUsd(overallStats.duesIncome)} · 후원 ${formatUsd(overallStats.donationIncome)}`
              : `Dues ${formatUsd(overallStats.duesIncome)} · Don. ${formatUsd(overallStats.donationIncome)}`}
          </div>
        </div>

        {/* 3. Total Expense */}
        <div className="ocgb-card rounded-xl p-5 border border-rose-200 bg-white">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9b1c22]">
              {lang === 'kr' ? '총 지출 (출금)' : 'Total Expenses'}
            </span>
            <span className="w-8 h-8 rounded-lg bg-rose-100 text-[#9b1c22] flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-black text-[#9b1c22] tabular-nums">
            {overallStats.expense > 0 ? `-${formatUsd(overallStats.expense)}` : '$0.00'}
          </div>
          <div className="mt-1.5 text-[11px] font-semibold text-[#55677d]">
            {lang === 'kr'
              ? '골프장 · 시상 · 식사 · 운영비'
              : 'Course · Prizes · Dining · Ops'}
          </div>
        </div>

        {/* 4. Green Fee Collected / Net */}
        <div className="ocgb-card rounded-xl p-5 border border-[#e3dac8] bg-white">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#55677d]">
              {lang === 'kr' ? '그린피 수금 합계' : 'Green Fees Collected'}
            </span>
            <span className="w-8 h-8 rounded-lg bg-sky-100 text-sky-800 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-black text-[#0e2847] tabular-nums">
            {formatUsd(overallStats.greenFeeIncome)}
          </div>
          <div className="mt-1.5 text-[11px] font-semibold text-[#55677d]">
            {lang === 'kr'
              ? '운영진 4인 관리 · 정회원 열람'
              : 'Managed by 4 Board Officers'}
          </div>
        </div>
      </div>

      {/* Interactive Category Breakdown Strip */}
      {transactions.length > 0 && (
        <div className="ocgb-card rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#55677d]">
              {lang === 'kr'
                ? `항목별 요약 ${selectedYear !== 'all' ? `(${selectedYear}년)` : '(전체)'} — 클릭하여 필터`
                : `Category Summary ${selectedYear !== 'all' ? `(${selectedYear})` : '(All Time)'} — Click to filter`}
            </span>
            {selectedCategory !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className="text-[11px] font-extrabold text-[#9b1c22] hover:underline cursor-pointer"
              >
                {lang === 'kr' ? '필터 해제' : 'Clear Filter'}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const stat = categoryTotals.get(cat.id);
              if (!stat || stat.count === 0) return null;
              const net = stat.income - stat.expense;
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    setSelectedCategory((prev) => (prev === cat.id ? 'all' : cat.id))
                  }
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-extrabold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0e2847] text-white border-[#0e2847] shadow-xs'
                      : 'bg-[#fbf8f1] text-[#0e2847] border-[#dfd5c1] hover:border-[#0e2847]'
                  }`}
                >
                  <span>{lang === 'kr' ? cat.kr : cat.en}</span>
                  <span
                    className={`tabular-nums ${
                      active
                        ? 'text-[#f3d896]'
                        : net >= 0
                          ? 'text-emerald-700'
                          : 'text-[#9b1c22]'
                    }`}
                  >
                    {formatUsd(net, true)}
                  </span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-[#ece5d6] text-[#55677d]'
                    }`}
                  >
                    {stat.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="ocgb-card rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6d7f93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'kr'
                  ? '회원명, 내용, 대회명, 메모 검색...'
                  : 'Search member, description, event, notes...'
              }
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#d6ccb9] bg-white text-sm text-[#0e2847] placeholder:text-[#8b9aab] focus:outline-none focus:border-[#0e2847]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Year Select */}
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="Filter by year"
              className="h-10 px-3 rounded-lg border border-[#d6ccb9] bg-white text-xs font-extrabold text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
            >
              <option value="all">{lang === 'kr' ? '전체 연도' : 'All Years'}</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            {/* Month Select */}
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Filter by month"
              className="h-10 px-3 rounded-lg border border-[#d6ccb9] bg-white text-xs font-extrabold text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
            >
              <option value="all">{lang === 'kr' ? '전체 월' : 'All Months'}</option>
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {lang === 'kr' ? m.kr : m.en}
                </option>
              ))}
            </select>

            {/* Category Select */}
            <select
              value={selectedCategory}
              onChange={(e) =>
                setSelectedCategory(e.target.value as 'all' | AccountingCategory)
              }
              aria-label="Filter by category"
              className="h-10 px-3 rounded-lg border border-[#d6ccb9] bg-white text-xs font-extrabold text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
            >
              <option value="all">{lang === 'kr' ? '전체 항목' : 'All Categories'}</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'kr' ? c.kr : c.en}
                </option>
              ))}
            </select>

            {/* Type Pill Toggle */}
            <div className="inline-flex rounded-lg bg-[#f3ede0] p-1 border border-[#dfd5c1]">
              {(
                [
                  { id: 'all', en: 'All', kr: '전체' },
                  { id: 'income', en: 'Income', kr: '수입' },
                  { id: 'expense', en: 'Expense', kr: '지출' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedType(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition-colors cursor-pointer ${
                    selectedType === opt.id
                      ? 'bg-[#0e2847] text-white'
                      : 'text-[#39506a] hover:text-[#0e2847]'
                  }`}
                >
                  {lang === 'kr' ? opt.kr : opt.en}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Filtered Subtotal Indicator */}
        {hasActiveFilters && (
          <div className="pt-2.5 border-t border-[#ece5d6] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-bold text-[#39506a]">
              <span className="inline-flex items-center gap-1 text-[#0e2847]">
                <Filter className="w-3.5 h-3.5 text-[#9b1c22]" />
                {lang === 'kr'
                  ? `검색 결과 ${filteredLedger.length}건`
                  : `Showing ${filteredLedger.length} entries`}
              </span>
              <span className="text-emerald-700 tabular-nums">
                {lang === 'kr' ? '수입' : 'In'}: {formatUsd(filteredTotals.income, true)}
              </span>
              <span className="text-[#9b1c22] tabular-nums">
                {lang === 'kr' ? '지출' : 'Out'}:{' '}
                {filteredTotals.expense > 0 ? `-${formatUsd(filteredTotals.expense)}` : '$0.00'}
              </span>
              <span className="text-[#0e2847] tabular-nums">
                {lang === 'kr' ? '순액' : 'Net'}: {formatUsd(filteredTotals.net, true)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedYear('all');
                setSelectedMonth('all');
                setSelectedType('all');
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="text-xs font-extrabold text-[#9b1c22] hover:underline cursor-pointer"
            >
              {lang === 'kr' ? '필터 초기화' : 'Reset Filters'}
            </button>
          </div>
        )}
      </div>

      {/* Ledger Table (Desktop) + Card List (Mobile) */}
      <div className="ocgb-card rounded-[12px] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-sm font-bold text-[#55677d]">
            {lang === 'kr' ? '회계 출납부를 불러오는 중...' : 'Loading club ledger...'}
          </div>
        ) : filteredLedger.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <Landmark className="w-10 h-10 text-[#b48a3e] mx-auto mb-3 opacity-80" />
            <h3 className="font-editorial italic font-bold text-xl text-[#0e2847]">
              {transactions.length === 0
                ? lang === 'kr'
                  ? '아직 등록된 회계 내역이 없습니다'
                  : 'No Ledger Entries Yet'
                : lang === 'kr'
                  ? '조건에 맞는 회계 내역이 없습니다'
                  : 'No Matching Entries'}
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-[#55677d] max-w-md mx-auto">
              {transactions.length === 0
                ? canManage
                  ? lang === 'kr'
                    ? '상단의 "내역 추가" 버튼을 눌러 전년도 이월금, 연회비, 도네이션 또는 그린피 입출금을 첫 기록으로 남겨보세요.'
                    : 'Click "Add Entry" above to record the opening carry-over balance, annual dues, donations, or tournament green fees.'
                  : lang === 'kr'
                    ? '운영진이 입출금 내역을 등록하면 이곳에 실시간으로 투명하게 표시됩니다.'
                    : 'Once board officers record transactions, they will appear here in real time.'
                : lang === 'kr'
                  ? '검색어나 필터 조건을 변경해 보세요.'
                  : 'Try adjusting your filters or search query.'}
            </p>
            {transactions.length === 0 && canManage && !setupRequired && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => openCreateModal('income')}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0e2847] hover:bg-[#173a64] text-white text-xs font-extrabold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'kr' ? '첫 수입 / 이월금 등록' : 'Record First Income / Balance'}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="bg-[#f8f3e8] border-b border-[#e2d9c6] text-[11px] font-extrabold tracking-wider text-[#4d6278] uppercase">
                    <th className="py-3 pl-5 w-28">{lang === 'kr' ? '날짜' : 'DATE'}</th>
                    <th className="py-3 w-36">{lang === 'kr' ? '항목' : 'CATEGORY'}</th>
                    <th className="py-3">{lang === 'kr' ? '내역 · 회원 / 대회' : 'DESCRIPTION & DETAILS'}</th>
                    <th className="py-3 w-24 text-center">{lang === 'kr' ? '수단' : 'METHOD'}</th>
                    <th className="py-3 w-28 text-right text-emerald-800">
                      {lang === 'kr' ? '수입 (+)' : 'INCOME'}
                    </th>
                    <th className="py-3 w-28 text-right text-[#9b1c22]">
                      {lang === 'kr' ? '지출 (-)' : 'EXPENSE'}
                    </th>
                    <th className="py-3 w-32 text-right">{lang === 'kr' ? '잔액' : 'BALANCE'}</th>
                    <th className="py-3 w-20 text-center">{lang === 'kr' ? '영수증' : 'RECEIPT'}</th>
                    {canManage && (
                      <th className="py-3 pr-5 w-24 text-right">{lang === 'kr' ? '관리' : 'ACTIONS'}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ede6d7]">
                  {filteredLedger.map((tx) => {
                    const cat = CATEGORY_MAP.get(tx.category);
                    const isIncome = tx.txType === 'income';
                    return (
                      <tr
                        key={tx.id}
                        className="bg-white hover:bg-[#faf6ee]/80 transition-colors"
                      >
                        <td className="py-3.5 pl-5 text-xs font-extrabold text-[#475d75] tabular-nums whitespace-nowrap">
                          {tx.txDate}
                        </td>
                        <td className="py-3.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold whitespace-nowrap ${
                              cat?.badgeClass ?? 'bg-gray-100 text-gray-800 border-gray-300'
                            }`}
                          >
                            {lang === 'kr' ? (cat?.kr ?? tx.category) : (cat?.en ?? tx.category)}
                          </span>
                        </td>
                        <td className="py-3.5 pr-3">
                          <div className="text-[13.5px] font-extrabold text-[#0e2847] leading-snug">
                            {tx.description}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] font-semibold text-[#5a6f86]">
                            {tx.memberName && (
                              <span className="text-[#0e2847]/85 font-bold">{tx.memberName}</span>
                            )}
                            {tx.eventTag && (
                              <span className="px-1.5 py-0.2 rounded bg-[#f4efe4] text-[#4a6078] text-[10.5px] font-bold">
                                {tx.eventTag}
                              </span>
                            )}
                            {tx.notes && <span className="text-[#6d7f93]">{tx.notes}</span>}
                          </div>
                        </td>
                        <td className="py-3.5 text-center">
                          <span className="px-2 py-0.5 rounded bg-[#f5f0e5] text-[#475d75] text-[10.5px] font-extrabold uppercase">
                            {tx.paymentMethod}
                          </span>
                        </td>
                        <td className="py-3.5 text-right text-sm font-extrabold text-emerald-700 tabular-nums whitespace-nowrap">
                          {isIncome ? formatUsd(tx.amount, true) : '—'}
                        </td>
                        <td className="py-3.5 text-right text-sm font-extrabold text-[#9b1c22] tabular-nums whitespace-nowrap">
                          {!isIncome ? `-${formatUsd(tx.amount)}` : '—'}
                        </td>
                        <td className="py-3.5 text-right text-sm font-black text-[#0e2847] tabular-nums whitespace-nowrap">
                          {formatUsd(tx.runningBalance)}
                        </td>
                        <td className="py-3.5 text-center">
                          {tx.receiptUrl ? (
                            <button
                              type="button"
                              onClick={() => setReceiptModalTx(tx)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold cursor-pointer transition-colors"
                              title={lang === 'kr' ? '영수증 보기' : 'View Receipt'}
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>{lang === 'kr' ? '보기' : 'View'}</span>
                            </button>
                          ) : (
                            <span className="text-xs text-[#b5c0cc]">—</span>
                          )}
                        </td>
                        {canManage && (
                          <td className="py-3.5 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(tx)}
                                title={lang === 'kr' ? '수정' : 'Edit'}
                                className="p-1.5 rounded-md text-[#475d75] hover:text-[#0e2847] hover:bg-[#f0e9da] transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === tx.id}
                                onClick={() => void handleDelete(tx)}
                                title={lang === 'kr' ? '삭제' : 'Delete'}
                                className="p-1.5 rounded-md text-[#9b1c22]/80 hover:text-[#9b1c22] hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-40"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Layout */}
            <div className="md:hidden divide-y divide-[#ece5d6]">
              {filteredLedger.map((tx) => {
                const cat = CATEGORY_MAP.get(tx.category);
                const isIncome = tx.txType === 'income';
                return (
                  <div key={tx.id} className="p-4 bg-white space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-extrabold text-[#5a6f86] tabular-nums">
                            {tx.txDate}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${
                              cat?.badgeClass ?? 'bg-gray-100 text-gray-800 border-gray-300'
                            }`}
                          >
                            {lang === 'kr' ? (cat?.kr ?? tx.category) : (cat?.en ?? tx.category)}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#f5f0e5] text-[#475d75] text-[10px] font-extrabold uppercase">
                            {tx.paymentMethod}
                          </span>
                        </div>
                        <div className="text-sm font-extrabold text-[#0e2847]">
                          {tx.description}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`text-base font-black tabular-nums ${
                            isIncome ? 'text-emerald-700' : 'text-[#9b1c22]'
                          }`}
                        >
                          {isIncome ? formatUsd(tx.amount, true) : `-${formatUsd(tx.amount)}`}
                        </div>
                        <div className="text-[11px] font-bold text-[#5a6f86] tabular-nums">
                          {lang === 'kr' ? '잔액' : 'Bal'} {formatUsd(tx.runningBalance)}
                        </div>
                      </div>
                    </div>

                    {(tx.memberName || tx.eventTag || tx.notes) && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#55677d]">
                        {tx.memberName && (
                          <span className="font-bold text-[#0e2847]">{tx.memberName}</span>
                        )}
                        {tx.eventTag && (
                          <span className="px-1.5 py-0.5 rounded bg-[#f4efe4] text-[10.5px] font-bold">
                            {tx.eventTag}
                          </span>
                        )}
                        {tx.notes && <span>{tx.notes}</span>}
                      </div>
                    )}

                    {(tx.receiptUrl || canManage) && (
                      <div className="pt-1.5 flex items-center justify-between gap-2">
                        {tx.receiptUrl ? (
                          <button
                            type="button"
                            onClick={() => setReceiptModalTx(tx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>{lang === 'kr' ? '영수증 보기' : 'View Receipt'}</span>
                          </button>
                        ) : (
                          <span />
                        )}
                        {canManage && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(tx)}
                              className="px-2.5 py-1 rounded-md border border-[#d6ccb9] text-xs font-bold text-[#0e2847] cursor-pointer"
                            >
                              {lang === 'kr' ? '수정' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === tx.id}
                              onClick={() => void handleDelete(tx)}
                              className="px-2.5 py-1 rounded-md border border-rose-200 text-xs font-bold text-[#9b1c22] cursor-pointer"
                            >
                              {lang === 'kr' ? '삭제' : 'Delete'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Transparency Footer Note */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#5c7086] px-1">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          {lang === 'kr'
            ? '회계 관리 권한: 운영진 4인 (Jehyung Kim · Paul Kim · Wongu Kim · John Park) · 열람: OCGB 정회원 전용'
            : 'Managed by 4 Board Officers (Jehyung Kim · Paul Kim · Wongu Kim · John Park) · Read-only for all OCGB members'}
        </span>
      </div>
        </>
      )}

      {/* =====================================================================
          OFFICER ADD / EDIT TRANSACTION MODAL
         ===================================================================== */}
      {editorOpen && canManage && (
        <div
          className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => !saving && setEditorOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#0c2340] to-[#173b66] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#f3d896]">
                  OCGB CLUB ACCOUNT
                </div>
                <h3 className="font-editorial italic font-bold text-2xl">
                  {editingTx
                    ? lang === 'kr'
                      ? '회계 내역 수정'
                      : 'Edit Ledger Entry'
                    : lang === 'kr'
                      ? '새 회계 내역 추가'
                      : 'Add Ledger Entry'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !saving && setEditorOpen(false)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 sm:p-6 space-y-4">
              {/* Type Toggle: Income vs Expense */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setFormType('income');
                    const curr = CATEGORY_MAP.get(formCategory);
                    if (curr && curr.defaultType !== 'income' && formCategory !== 'other') {
                      setFormCategory('dues');
                    }
                  }}
                  className={`min-h-[46px] rounded-xl border-2 font-extrabold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    formType === 'income'
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                      : 'bg-white text-[#2b425c] border-[#d6ccb9] hover:border-emerald-600'
                  }`}
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>{lang === 'kr' ? '수입 (입금 +)' : 'Income (+)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormType('expense');
                    const curr = CATEGORY_MAP.get(formCategory);
                    if (curr && curr.defaultType !== 'expense' && formCategory !== 'other') {
                      setFormCategory('tournament_course');
                    }
                  }}
                  className={`min-h-[46px] rounded-xl border-2 font-extrabold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    formType === 'expense'
                      ? 'bg-[#9b1c22] text-white border-[#9b1c22] shadow-sm'
                      : 'bg-white text-[#2b425c] border-[#d6ccb9] hover:border-[#9b1c22]'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>{lang === 'kr' ? '지출 (출금 -)' : 'Expense (-)'}</span>
                </button>
              </div>

              {/* Date + Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#0e2847] mb-1">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#9b1c22]" />
                      {lang === 'kr' ? '날짜 *' : 'Date *'}
                    </span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-[#d6ccb9] bg-white text-sm font-bold text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-[#0e2847] mb-1">
                    {lang === 'kr' ? '금액 (USD $) *' : 'Amount (USD $) *'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    placeholder="139.00"
                    className="w-full h-11 px-3 rounded-lg border border-[#d6ccb9] bg-white text-sm font-black text-[#0e2847] tabular-nums focus:outline-none focus:border-[#0e2847]"
                  />
                </div>
              </div>

              {/* Category + Payment Method */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#0e2847] mb-1">
                    {lang === 'kr' ? '항목 (카테고리) *' : 'Category *'}
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as AccountingCategory)}
                    className="w-full h-11 px-3 rounded-lg border border-[#d6ccb9] bg-white text-sm font-bold text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'kr' ? `${c.kr} (${c.en})` : `${c.en} (${c.kr})`}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-[#0e2847] mb-1">
                    {lang === 'kr' ? '결제 수단' : 'Payment Method'}
                  </label>
                  <select
                    value={formPaymentMethod}
                    onChange={(e) =>
                      setFormPaymentMethod(e.target.value as AccountingPaymentMethod)
                    }
                    className="w-full h-11 px-3 rounded-lg border border-[#d6ccb9] bg-white text-sm font-bold text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {lang === 'kr' ? pm.kr : pm.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-extrabold text-[#0e2847] mb-1">
                  {lang === 'kr' ? '내역 설명 *' : 'Description *'}
                </label>
                <input
                  type="text"
                  required
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder={
                    lang === 'kr'
                      ? '예: 2027 연회비 납부 / 1월 Talega 그린피 결제'
                      : 'e.g. 2027 Annual Dues / Jan Talega Green Fee Deposit'
                  }
                  className="w-full h-11 px-3 rounded-lg border border-[#d6ccb9] bg-white text-sm font-semibold text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
                />
              </div>

              {/* Member / Payee + Event Tag */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#0e2847] mb-1">
                    {lang === 'kr' ? '관련 회원 / 거래처' : 'Member / Payee'}
                  </label>
                  <input
                    type="text"
                    list="ocgb-accounting-members"
                    value={formMemberName}
                    onChange={(e) => setFormMemberName(e.target.value)}
                    placeholder={
                      lang === 'kr' ? '예: Paul Kim, Talega GC' : 'e.g. Paul Kim, Talega GC'
                    }
                    className="w-full h-11 px-3 rounded-lg border border-[#d6ccb9] bg-white text-sm font-semibold text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
                  />
                  <datalist id="ocgb-accounting-members">
                    {sortedMemberNames.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#0e2847] mb-1">
                    {lang === 'kr' ? '대회 / 구분 태그' : 'Event / Fund Tag'}
                  </label>
                  <input
                    type="text"
                    list="ocgb-accounting-event-tags"
                    value={formEventTag}
                    onChange={(e) => setFormEventTag(e.target.value)}
                    placeholder="2027-01 Talega Opener"
                    className="w-full h-11 px-3 rounded-lg border border-[#d6ccb9] bg-white text-sm font-semibold text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
                  />
                  <datalist id="ocgb-accounting-event-tags">
                    {EVENT_TAG_PRESETS.map((tag) => (
                      <option key={tag} value={tag} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Receipt Attachment */}
              <div>
                <label className="block text-xs font-extrabold text-[#0e2847] mb-1.5">
                  {lang === 'kr' ? '영수증 / 정산 캡처 (선택)' : 'Receipt / Proof Image (Optional)'}
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={receiptInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleReceiptFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingReceipt}
                    onClick={() => receiptInputRef.current?.click()}
                    className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#0e2847] bg-white hover:bg-[#0e2847] hover:text-white text-[#0e2847] text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>
                      {uploadingReceipt
                        ? lang === 'kr'
                          ? '업로드 중...'
                          : 'Uploading...'
                        : formReceiptPreview
                          ? lang === 'kr'
                            ? '영수증 교체'
                            : 'Replace Receipt'
                          : lang === 'kr'
                            ? '영수증 사진 첨부'
                            : 'Attach Receipt Photo'}
                    </span>
                  </button>
                  {formReceiptPreview && (
                    <div className="flex items-center gap-2 bg-white border border-[#dfd5c1] rounded-lg p-1.5 pr-2.5">
                      <img
                        src={formReceiptPreview}
                        alt="Receipt preview"
                        className="w-10 h-10 rounded object-cover border border-[#e3dac8]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setFormReceiptRef('');
                          setFormReceiptPreview('');
                        }}
                        className="text-xs font-bold text-[#9b1c22] hover:underline cursor-pointer"
                      >
                        {lang === 'kr' ? '제거' : 'Remove'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-extrabold text-[#0e2847] mb-1">
                  {lang === 'kr' ? '비고 / 메모 (선택)' : 'Notes (Optional)'}
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder={
                    lang === 'kr'
                      ? '추가 확인 사항이나 세부 내역을 남겨주세요.'
                      : 'Optional notes for club members...'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#d6ccb9] bg-white text-sm text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
                />
              </div>

              {formError && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-800">
                  {formError}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#e5decb]">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditorOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-lg border border-[#d6ccb9] bg-white text-xs font-extrabold text-[#39506a] hover:border-[#0e2847] cursor-pointer"
                >
                  {lang === 'kr' ? '취소' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingReceipt}
                  className="min-h-[44px] px-5 py-2 rounded-lg bg-[#0e2847] hover:bg-[#193d68] text-white text-xs font-extrabold shadow-md cursor-pointer disabled:opacity-50"
                >
                  {saving
                    ? lang === 'kr'
                      ? '저장 중...'
                      : 'Saving...'
                    : editingTx
                      ? lang === 'kr'
                        ? '수정 저장'
                        : 'Save Changes'
                      : lang === 'kr'
                        ? '출납부에 등록'
                        : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          RECEIPT LIGHTBOX MODAL
         ===================================================================== */}
      {receiptModalTx && receiptModalTx.receiptUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#081629]/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReceiptModalTx(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0c2340] text-white px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#e6c98a] tabular-nums">
                  {receiptModalTx.txDate} &bull;{' '}
                  {receiptModalTx.txType === 'income'
                    ? formatUsd(receiptModalTx.amount, true)
                    : `-${formatUsd(receiptModalTx.amount)}`}
                </div>
                <div className="text-sm font-extrabold truncate">
                  {receiptModalTx.description}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModalTx(null)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Close receipt"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-[#121c2a] flex items-center justify-center">
              <img
                src={receiptModalTx.receiptUrl}
                alt={receiptModalTx.description}
                className="max-h-[70vh] w-auto object-contain rounded-lg shadow-lg"
              />
            </div>
            {(receiptModalTx.memberName || receiptModalTx.notes) && (
              <div className="px-5 py-3 text-xs font-semibold text-[#39506a] flex flex-wrap gap-3">
                {receiptModalTx.memberName && (
                  <span>
                    <strong className="text-[#0e2847]">
                      {lang === 'kr' ? '회원/거래처:' : 'Member/Payee:'}
                    </strong>{' '}
                    {receiptModalTx.memberName}
                  </span>
                )}
                {receiptModalTx.notes && <span>{receiptModalTx.notes}</span>}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
