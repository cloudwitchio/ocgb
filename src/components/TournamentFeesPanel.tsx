import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Circle,
  Crown,
  DollarSign,
  FileSpreadsheet,
  Flag,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { Lang } from '../i18n/translations';
import {
  TALEGA_OPENER_ROSTER_BY_TEAM,
  TALEGA_OPENER_TEAM_ORDER,
} from '../data/talegaOpener2027';
import {
  api,
  type AccountingCategory,
  type AccountingPaymentMethod,
  type AccountingTransaction,
  type Member,
  type Team,
  type TeamId,
  type TournamentFeeRecord,
} from '../types/api';

export interface TournamentFeePreset {
  id: string;
  labelEn: string;
  labelKr: string;
  dateIso: string;
  defaultFee: number;
  eventTag: string;
  courseName: string;
  rosterByTeam?: Record<TeamId, string[]>;
  syncsLiveBadge?: boolean;
}

export const TOURNAMENT_FEE_PRESETS: TournamentFeePreset[] = [
  {
    id: 't1-talega',
    labelEn: 'Jan 2027 · Talega Season Opener (28 Players)',
    labelKr: '2027년 1월 · Talega 개막전 (28명)',
    dateIso: '2027-01-16',
    defaultFee: 139,
    eventTag: '2027-01 Talega Opener',
    courseName: 'Talega Golf Club',
    rosterByTeam: TALEGA_OPENER_ROSTER_BY_TEAM,
    syncsLiveBadge: true,
  },
  {
    id: 't2-feb-tbd',
    labelEn: 'Feb 2027 · February Monthly Tournament',
    labelKr: '2027년 2월 · 2월 정기전',
    dateIso: '2027-02-20',
    defaultFee: 145,
    eventTag: '2027-02 Monthly Tournament',
    courseName: 'February Tournament Course',
  },
  {
    id: 't3-mar-tbd',
    labelEn: 'Mar 2027 · March Monthly Tournament',
    labelKr: '2027년 3월 · 3월 정기전',
    dateIso: '2027-03-20',
    defaultFee: 145,
    eventTag: '2027-03 Monthly Tournament',
    courseName: 'March Tournament Course',
  },
  {
    id: 't4-apr-tbd',
    labelEn: 'Apr 2027 · April Monthly Tournament',
    labelKr: '2027년 4월 · 4월 정기전',
    dateIso: '2027-04-17',
    defaultFee: 145,
    eventTag: '2027-04 Monthly Tournament',
    courseName: 'April Tournament Course',
  },
  {
    id: 't5-may-playoff',
    labelEn: 'May 2027 · Team Tournament Playoff',
    labelKr: '2027년 5월 · 팀 토너먼트 Playoff',
    dateIso: '2027-05-15',
    defaultFee: 150,
    eventTag: '2027-05 Team Playoff',
    courseName: 'May Playoff Course',
  },
  {
    id: 't6-jun-final',
    labelEn: 'Jun 2027 · Final Placement Match',
    labelKr: '2027년 6월 · 최종 순위전',
    dateIso: '2027-06-19',
    defaultFee: 150,
    eventTag: '2027-06 Final Placement',
    courseName: 'June Final Course',
  },
  {
    id: 't7-jul-2027',
    labelEn: 'Jul 2027 · July Monthly Tournament',
    labelKr: '2027년 7월 · 7월 정기전',
    dateIso: '2027-07-17',
    defaultFee: 150,
    eventTag: '2027-07 Monthly Tournament',
    courseName: 'July Tournament Course',
  },
  {
    id: 't8-aug-2027',
    labelEn: 'Aug 2027 · August Monthly Tournament',
    labelKr: '2027년 8월 · 8월 정기전',
    dateIso: '2027-08-21',
    defaultFee: 150,
    eventTag: '2027-08 Monthly Tournament',
    courseName: 'August Tournament Course',
  },
  {
    id: 't9-sep-2027',
    labelEn: 'Sep 2027 · September Monthly Tournament',
    labelKr: '2027년 9월 · 9월 정기전',
    dateIso: '2027-09-18',
    defaultFee: 150,
    eventTag: '2027-09 Monthly Tournament',
    courseName: 'September Tournament Course',
  },
  {
    id: 't10-oct-2027',
    labelEn: 'Oct 2027 · October Team Tournament',
    labelKr: '2027년 10월 · 10월 팀 토너먼트',
    dateIso: '2027-10-16',
    defaultFee: 150,
    eventTag: '2027-10 Team Tournament',
    courseName: 'October Tournament Course',
  },
  {
    id: 't11-nov-2027',
    labelEn: 'Nov 2027 · November Team Final',
    labelKr: '2027년 11월 · 11월 팀 결승전',
    dateIso: '2027-11-20',
    defaultFee: 150,
    eventTag: '2027-11 Team Final',
    courseName: 'November Tournament Course',
  },
  {
    id: 't12-dec-2027',
    labelEn: 'Dec 2027 · Club Championship',
    labelKr: '2027년 12월 · 클럽 챔피언십',
    dateIso: '2027-12-18',
    defaultFee: 160,
    eventTag: '2027-12 Club Championship',
    courseName: 'Club Championship Course',
  },
];

const PAYMENT_METHODS: { id: AccountingPaymentMethod; label: string }[] = [
  { id: 'venmo', label: 'Venmo' },
  { id: 'zelle', label: 'Zelle' },
  { id: 'cash', label: 'Cash' },
  { id: 'check', label: 'Check' },
  { id: 'card', label: 'Card' },
  { id: 'bank', label: 'Bank' },
];

const TEAM_HEADER_COLORS: Record<TeamId, string> = {
  'white-tigers': 'from-[#0e2847] to-[#1e4473]',
  'blue-dragons': 'from-[#174d82] to-[#2870b3]',
  'red-phoenix': 'from-[#8c181e] to-[#b52a31]',
  'black-tortoises': 'from-[#1d2833] to-[#374657]',
};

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

interface TournamentFeesPanelProps {
  lang: Lang;
  teams: Team[];
  members: Member[];
  canManage: boolean;
  transactions: AccountingTransaction[];
  onReloadLedger: () => Promise<void>;
  onOpenPrefilledExpense: (preset: {
    category: AccountingCategory;
    txDate: string;
    eventTag: string;
    description: string;
    memberName: string;
  }) => void;
  onNotify: (msg: string) => void;
}

export const TournamentFeesPanel: React.FC<TournamentFeesPanelProps> = ({
  lang,
  teams,
  members,
  canManage,
  transactions,
  onReloadLedger,
  onOpenPrefilledExpense,
  onNotify,
}) => {
  const [selectedId, setSelectedId] = useState<string>(TOURNAMENT_FEE_PRESETS[0].id);
  const [defaultFeeInput, setDefaultFeeInput] = useState<string>(
    String(TOURNAMENT_FEE_PRESETS[0].defaultFee),
  );
  const [fees, setFees] = useState<TournamentFeeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [syncingLedger, setSyncingLedger] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Individual Fee Edit Modal (for custom amount / method / date / notes / refund)
  const [editingRow, setEditingRow] = useState<{
    member: Member;
    record?: TournamentFeeRecord;
  } | null>(null);
  const [editPaid, setEditPaid] = useState(true);
  const [editAmount, setEditAmount] = useState('139.00');
  const [editMethod, setEditMethod] = useState<AccountingPaymentMethod>('venmo');
  const [editDate, setEditDate] = useState(getTodayIso());
  const [editNotes, setEditNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const selectedTournament = useMemo(
    () =>
      TOURNAMENT_FEE_PRESETS.find((t) => t.id === selectedId) ?? TOURNAMENT_FEE_PRESETS[0],
    [selectedId],
  );

  const activeDefaultFee = useMemo(() => {
    const parsed = Number(defaultFeeInput);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : selectedTournament.defaultFee;
  }, [defaultFeeInput, selectedTournament.defaultFee]);

  const loadFees = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getTournamentFees(selectedId);
      setFees(res.fees);
      setSetupRequired(Boolean(res.setupRequired));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load tournament fees.');
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadFees();
  }, [loadFees]);

  const handleSelectTournament = (nextId: string) => {
    setSelectedId(nextId);
    const preset = TOURNAMENT_FEE_PRESETS.find((t) => t.id === nextId);
    if (preset) {
      setDefaultFeeInput(String(preset.defaultFee));
    }
    setStatusFilter('all');
    setSearchQuery('');
  };

  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const feeMap = useMemo(() => new Map(fees.map((f) => [f.memberId, f])), [fees]);

  // Build 4-team roster for the selected tournament
  const teamGroups = useMemo(() => {
    return TALEGA_OPENER_TEAM_ORDER.map((teamId) => {
      const team = teamMap.get(teamId);
      let roster: Member[];
      if (selectedTournament.rosterByTeam) {
        const ids = selectedTournament.rosterByTeam[teamId] ?? [];
        const baseList = ids
          .map((id) => memberMap.get(id))
          .filter((m): m is Member => Boolean(m));
        const seen = new Set(baseList.map((m) => m.id));
        // Include any extra DB records attached to this team (e.g., substitutes)
        for (const f of fees) {
          if (f.teamId === teamId && !seen.has(f.memberId)) {
            const found = memberMap.get(f.memberId);
            if (found) {
              baseList.push(found);
              seen.add(found.id);
            }
          }
        }
        roster = baseList;
      } else {
        roster = members
          .filter((m) => m.teamId === teamId)
          .sort((a, b) => {
            const aPaid = feeMap.get(a.id)?.isPaid ? 1 : 0;
            const bPaid = feeMap.get(b.id)?.isPaid ? 1 : 0;
            if (aPaid !== bPaid) return bPaid - aPaid;
            return a.name.localeCompare(b.name);
          });
      }

      // Keep captain #1 for roster-based tournaments
      if (selectedTournament.rosterByTeam && team) {
        roster = [...roster].sort((a, b) => {
          const aCapt = team.captain.trim().toLowerCase() === a.name.trim().toLowerCase() ? 1 : 0;
          const bCapt = team.captain.trim().toLowerCase() === b.name.trim().toLowerCase() ? 1 : 0;
          if (aCapt !== bCapt) return bCapt - aCapt;
          return a.handicap - b.handicap || a.name.localeCompare(b.name);
        });
      }

      const paidCount = roster.filter((m) => feeMap.get(m.id)?.isPaid).length;
      const paidTotal = roster.reduce((sum, m) => {
        const rec = feeMap.get(m.id);
        return sum + (rec?.isPaid ? rec.amount : 0);
      }, 0);

      return { teamId, team, roster, paidCount, paidTotal };
    });
  }, [teamMap, memberMap, members, fees, feeMap, selectedTournament]);

  const rosterCount = useMemo(
    () => teamGroups.reduce((s, g) => s + g.roster.length, 0),
    [teamGroups],
  );

  // Paid summary across all records for this tournament
  const feeSummary = useMemo(() => {
    const paidRows = fees.filter((f) => f.isPaid);
    const totalCollected = paidRows.reduce((s, f) => s + f.amount, 0);
    const byMethod = new Map<string, { count: number; total: number }>();
    for (const r of paidRows) {
      const m = (r.paymentMethod || 'venmo').toUpperCase();
      const prev = byMethod.get(m) ?? { count: 0, total: 0 };
      prev.count += 1;
      prev.total += r.amount;
      byMethod.set(m, prev);
    }
    return {
      paidCount: paidRows.length,
      totalCollected: Number(totalCollected.toFixed(2)),
      byMethod,
    };
  }, [fees]);

  // Match existing ledger rows for this tournament (P&L view + sync detection)
  const ledgerPnL = useMemo(() => {
    const syncId = `acct-gf-${selectedTournament.id}`;
    const syncedRow = transactions.find((tx) => tx.id === syncId) ?? null;

    const tagKey = selectedTournament.eventTag.trim().toLowerCase();
    let courseExpense = 0;
    let otherExpense = 0;
    for (const tx of transactions) {
      if (tx.txType !== 'expense') continue;
      if (tx.eventTag.trim().toLowerCase() !== tagKey) continue;
      if (tx.category === 'tournament_course') courseExpense += tx.amount;
      else otherExpense += tx.amount;
    }

    const totalExpense = courseExpense + otherExpense;
    const netSubsidy = feeSummary.totalCollected - totalExpense;
    const isSynced =
      (feeSummary.totalCollected === 0 && !syncedRow) ||
      (Boolean(syncedRow) &&
        Math.abs((syncedRow?.amount ?? 0) - feeSummary.totalCollected) < 0.01);

    return {
      syncedRow,
      courseExpense,
      otherExpense,
      totalExpense,
      netSubsidy,
      isSynced,
    };
  }, [transactions, selectedTournament, feeSummary.totalCollected]);

  const handleQuickToggle = async (member: Member, teamId: TeamId) => {
    if (!canManage || busyMemberId) return;
    const existing = feeMap.get(member.id);
    const nextPaid = !existing?.isPaid;
    const nextAmount =
      existing && existing.amount > 0 ? existing.amount : activeDefaultFee;

    setBusyMemberId(member.id);
    try {
      const updated = await api.upsertTournamentFee({
        tournamentId: selectedTournament.id,
        memberId: member.id,
        memberName: member.name,
        teamId,
        isPaid: nextPaid,
        amount: nextAmount,
        paymentMethod: existing?.paymentMethod ?? 'venmo',
        paidDate: nextPaid ? existing?.paidDate || getTodayIso() : null,
        notes: existing?.notes ?? '',
      });

      setFees((prev) => {
        const idx = prev.findIndex((f) => f.memberId === member.id);
        if (idx === -1) return [...prev, updated];
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      });

      onNotify(
        nextPaid
          ? lang === 'kr'
            ? `${member.name} · Green Fee Paid (${formatUsd(nextAmount)}) 반영 완료`
            : `${member.name} marked Green Fee Paid (${formatUsd(nextAmount)})`
          : lang === 'kr'
            ? `${member.name} · 미납 상태로 변경됨`
            : `${member.name} marked Unpaid`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusyMemberId(null);
    }
  };

  const openEditRowModal = (member: Member) => {
    const rec = feeMap.get(member.id);
    setEditingRow({ member, record: rec });
    setEditPaid(rec?.isPaid ?? true);
    setEditAmount((rec && rec.amount > 0 ? rec.amount : activeDefaultFee).toFixed(2));
    setEditMethod(rec?.paymentMethod ?? 'venmo');
    setEditDate(rec?.paidDate || getTodayIso());
    setEditNotes(rec?.notes ?? '');
  };

  const handleSaveRowEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    const amt = Number(editAmount);
    if (!Number.isFinite(amt) || amt < 0) return;

    setSavingEdit(true);
    try {
      const updated = await api.upsertTournamentFee({
        tournamentId: selectedTournament.id,
        memberId: editingRow.member.id,
        memberName: editingRow.member.name,
        teamId: editingRow.member.teamId ?? '',
        isPaid: editPaid,
        amount: amt,
        paymentMethod: editMethod,
        paidDate: editPaid ? editDate || getTodayIso() : null,
        notes: editNotes.trim(),
      });
      setFees((prev) => {
        const idx = prev.findIndex((f) => f.memberId === updated.memberId);
        if (idx === -1) return [...prev, updated];
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      });
      setEditingRow(null);
      onNotify(
        lang === 'kr'
          ? `${editingRow.member.name} 그린피 정보가 저장되었습니다.`
          : `Saved fee details for ${editingRow.member.name}.`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save fee.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSyncToLedger = async () => {
    if (!canManage || syncingLedger) return;
    setSyncingLedger(true);
    try {
      const methodParts = Array.from(feeSummary.byMethod.entries()).map(
        ([m, s]) => `${m} ${s.count}명 (${formatUsd(s.total)})`,
      );
      const totalPlayersDenom = selectedTournament.rosterByTeam
        ? `/${rosterCount}`
        : '';
      await api.syncTournamentGreenFeeToLedger({
        tournamentId: selectedTournament.id,
        txDate: selectedTournament.dateIso,
        amount: feeSummary.totalCollected,
        description: `${selectedTournament.eventTag} 그린피 수금 (${feeSummary.paidCount}${totalPlayersDenom}명)`,
        memberName: `${feeSummary.paidCount} Players Paid`,
        eventTag: selectedTournament.eventTag,
        notes: methodParts.join(' · '),
      });
      await onReloadLedger();
      onNotify(
        lang === 'kr'
          ? `메인 출납부에 그린피 수금 합계(${formatUsd(feeSummary.totalCollected)})가 1줄로 반영되었습니다!`
          : `Synced green fee total (${formatUsd(feeSummary.totalCollected)}) to main ledger!`,
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncingLedger(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const paidPercent =
    rosterCount > 0 ? Math.min(100, Math.round((feeSummary.paidCount / rosterCount) * 100)) : 0;

  return (
    <div className="space-y-5">
      {/* First-Time SQL Notice */}
      {setupRequired && (
        <div className="rounded-xl border-2 border-amber-400/70 bg-amber-50 p-5 text-[#0e2847]">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1.5 text-sm">
              <div className="font-extrabold text-amber-950">
                {lang === 'kr'
                  ? '대회 그린피 테이블 초기 설정이 필요합니다 (1회 실행)'
                  : 'One-Time Supabase Tournament Fees Table Setup Required'}
              </div>
              <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
                {lang === 'kr'
                  ? 'Supabase Dashboard → SQL Editor에서 supabase/tournament_fees.sql 파일을 한 번 실행하면 월별 그린피 체크보드(기존 Talega 11명 자동 시드 포함)와 Talega Opener 실시간 배지 연동이 즉시 활성화됩니다.'
                  : 'Run supabase/tournament_fees.sql once in Supabase SQL Editor to activate the monthly green fee checkboard (with the 11 already-paid Talega players pre-seeded) and live Talega Opener badge sync.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Tournament Selector & Default Fee Bar */}
      <div className="ocgb-card rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0e2847] shrink-0">
            <Flag className="w-4 h-4 text-[#9b1c22]" />
            <span>{lang === 'kr' ? '대회 선택' : 'Tournament'}</span>
          </div>
          <select
            value={selectedId}
            onChange={(e) => handleSelectTournament(e.target.value)}
            className="flex-1 min-w-[240px] max-w-md h-10 px-3 rounded-lg border border-[#d6ccb9] bg-white text-sm font-extrabold text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
          >
            {TOURNAMENT_FEE_PRESETS.map((t) => (
              <option key={t.id} value={t.id}>
                {lang === 'kr' ? t.labelKr : t.labelEn}
              </option>
            ))}
          </select>

          {selectedTournament.syncsLiveBadge && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold">
              <Sparkles className="w-3 h-3 text-emerald-600" />
              <span>
                {lang === 'kr'
                  ? 'Talega Opener 배지 실시간 연동'
                  : 'Live Synced with Talega Opener Badges'}
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#faf6ed] border border-[#dfd5c1] text-xs font-extrabold text-[#0e2847]">
              <span>{lang === 'kr' ? '기본 그린피 $' : 'Default Fee $'}</span>
              <input
                type="number"
                min="0"
                step="1"
                value={defaultFeeInput}
                onChange={(e) => setDefaultFeeInput(e.target.value)}
                className="w-16 px-1.5 py-0.5 rounded border border-[#d6ccb9] bg-white text-right font-black tabular-nums focus:outline-none focus:border-[#0e2847]"
              />
            </label>
          )}
          <button
            type="button"
            onClick={() => void loadFees()}
            disabled={loading}
            className="h-9 px-3 rounded-lg border border-[#d6ccb9] bg-white hover:border-[#0e2847] text-xs font-extrabold text-[#0e2847] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'kr' ? '새로고침' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Tournament P&L Settlement Card */}
      <div className="ocgb-card rounded-[13px] overflow-hidden border border-[#d6c9b2]">
        <div className="bg-gradient-to-r from-[#0e2847] to-[#173b66] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#f3d896]">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                {selectedTournament.dateIso} &bull; {selectedTournament.eventTag}
              </span>
            </div>
            <h3 className="font-editorial italic font-bold text-xl sm:text-2xl mt-0.5">
              {lang === 'kr'
                ? `${selectedTournament.courseName} 대회 수지 정산`
                : `${selectedTournament.courseName} Settlement Summary`}
            </h3>
          </div>

          {/* Sync Status Pill */}
          <div className="flex flex-wrap items-center gap-2">
            {ledgerPnL.isSynced ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 text-xs font-extrabold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{lang === 'kr' ? '출납부 동기화 완료' : 'Synced with Ledger'}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/25 border border-amber-300/50 text-amber-100 text-xs font-extrabold">
                <span>
                  {lang === 'kr'
                    ? '출납부 합계 반영 필요'
                    : 'Ledger Sync Needed'}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* 4 Settlement KPI Boxes */}
        <div className="p-4 sm:p-5 bg-[#fbf8f1] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Collected */}
            <div className="rounded-xl bg-white border border-emerald-200 p-4">
              <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                <span>{lang === 'kr' ? '그린피 수금' : 'Green Fees Collected'}</span>
                <span className="tabular-nums">
                  {feeSummary.paidCount}
                  {selectedTournament.rosterByTeam ? `/${rosterCount}` : ''}
                </span>
              </div>
              <div className="mt-1.5 text-2xl font-black text-emerald-700 tabular-nums">
                {formatUsd(feeSummary.totalCollected, true)}
              </div>
              {selectedTournament.rosterByTeam && (
                <div className="mt-2">
                  <div className="h-1.5 rounded-full bg-emerald-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                      style={{ width: `${paidPercent}%` }}
                    />
                  </div>
                  <div className="mt-1 text-[10.5px] font-bold text-[#5a6f86] tabular-nums">
                    {paidPercent}% {lang === 'kr' ? '납부 완료' : 'paid'}
                  </div>
                </div>
              )}
            </div>

            {/* Course Payment */}
            <div className="rounded-xl bg-white border border-rose-200 p-4">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#9b1c22]">
                {lang === 'kr' ? '골프장 일괄 결제' : 'Course Payment'}
              </div>
              <div className="mt-1.5 text-2xl font-black text-[#9b1c22] tabular-nums">
                {ledgerPnL.courseExpense > 0
                  ? `-${formatUsd(ledgerPnL.courseExpense)}`
                  : '$0.00'}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-[#5a6f86]">
                {lang === 'kr'
                  ? '출납부 "골프장 결제" 자동 합산'
                  : 'Auto-summed from Ledger'}
              </div>
            </div>

            {/* Prizes / Dining / Other */}
            <div className="rounded-xl bg-white border border-[#e3dac8] p-4">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#55677d]">
                {lang === 'kr' ? '시상 · 간식 · 기타' : 'Prizes / Dining / Other'}
              </div>
              <div className="mt-1.5 text-2xl font-black text-[#0e2847] tabular-nums">
                {ledgerPnL.otherExpense > 0
                  ? `-${formatUsd(ledgerPnL.otherExpense)}`
                  : '$0.00'}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-[#5a6f86]">
                {lang === 'kr'
                  ? '동일 대회 태그 지출 자동 합산'
                  : 'Expenses with same event tag'}
              </div>
            </div>

            {/* Net Club Subsidy / Surplus */}
            <div className="rounded-xl bg-white border-2 border-[#0e2847]/20 p-4">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0e2847]">
                {ledgerPnL.netSubsidy < 0
                  ? lang === 'kr'
                    ? '클럽 기금 지원액'
                    : 'Club Fund Subsidy'
                  : lang === 'kr'
                    ? '대회 순수지 (잔여)'
                    : 'Tournament Net'}
              </div>
              <div
                className={`mt-1.5 text-2xl font-black tabular-nums ${
                  ledgerPnL.netSubsidy < 0 ? 'text-[#9b1c22]' : 'text-[#0e2847]'
                }`}
              >
                {formatUsd(ledgerPnL.netSubsidy, true)}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-[#5a6f86]">
                {lang === 'kr'
                  ? '수금 − (골프장 + 시상·기타)'
                  : 'Collected − (Course + Prizes)'}
              </div>
            </div>
          </div>

          {/* Officer Action Strip: Sync to Ledger + Quick Course/Prize Expense */}
          {canManage && !setupRequired && (
            <div className="pt-3 border-t border-[#e5decb] flex flex-wrap items-center justify-between gap-2.5">
              <div className="text-xs font-semibold text-[#475d75]">
                {lang === 'kr'
                  ? '아래에서 회원별 Paid를 체크한 뒤, "출납부에 합계 반영" 버튼을 누르면 메인 장부에 딱 1줄로 자동 정리됩니다.'
                  : 'Check off paid members below, then click "Sync Total to Ledger" to record/update a single clean summary line in the main ledger.'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={syncingLedger}
                  onClick={() => void handleSyncToLedger()}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${
                    ledgerPnL.isSynced
                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                      : 'bg-[#9b1c22] hover:bg-[#82151a] text-white'
                  }`}
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>
                    {syncingLedger
                      ? lang === 'kr'
                        ? '반영 중...'
                        : 'Syncing...'
                      : lang === 'kr'
                        ? `출납부에 합계 반영 (${formatUsd(feeSummary.totalCollected)})`
                        : `Sync Total to Ledger (${formatUsd(feeSummary.totalCollected)})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenPrefilledExpense({
                      category: 'tournament_course',
                      txDate: selectedTournament.dateIso,
                      eventTag: selectedTournament.eventTag,
                      description: `${selectedTournament.courseName} 그린피 일괄 결제`,
                      memberName: selectedTournament.courseName,
                    })
                  }
                  className="min-h-[40px] inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#0e2847] bg-white hover:bg-[#0e2847] hover:text-white text-[#0e2847] text-xs font-extrabold transition-colors cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>{lang === 'kr' ? '골프장 결제 등록' : 'Record Course Paid'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenPrefilledExpense({
                      category: 'prizes',
                      txDate: selectedTournament.dateIso,
                      eventTag: selectedTournament.eventTag,
                      description: `${selectedTournament.eventTag} 시상금 및 상품`,
                      memberName: 'Tournament Awards',
                    })
                  }
                  className="min-h-[40px] inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#d6ccb9] bg-white hover:border-[#0e2847] text-[#0e2847] text-xs font-extrabold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'kr' ? '시상/경비 등록' : 'Add Prize / Exp'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Filter & Search Bar for Checkboard */}
      <div className="ocgb-card rounded-xl p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="inline-flex rounded-lg bg-[#f3ede0] p-1 border border-[#dfd5c1] self-start">
          {(
            [
              {
                id: 'all',
                label: lang === 'kr' ? `전체 (${rosterCount})` : `All (${rosterCount})`,
              },
              {
                id: 'paid',
                label:
                  lang === 'kr'
                    ? `완납 (${feeSummary.paidCount})`
                    : `Paid (${feeSummary.paidCount})`,
              },
              {
                id: 'unpaid',
                label:
                  lang === 'kr'
                    ? `미납 (${Math.max(0, rosterCount - feeSummary.paidCount)})`
                    : `Unpaid (${Math.max(0, rosterCount - feeSummary.paidCount)})`,
              },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-extrabold transition-colors cursor-pointer ${
                statusFilter === opt.id
                  ? 'bg-[#0e2847] text-white'
                  : 'text-[#39506a] hover:text-[#0e2847]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-[#6d7f93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'kr' ? '회원 이름 검색...' : 'Search member name...'}
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#d6ccb9] bg-white text-xs font-semibold text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
          />
        </div>
      </div>

      {/* 4-Team Checkboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {teamGroups.map(({ teamId, team, roster, paidCount, paidTotal }) => {
          const visibleRoster = roster.filter((m) => {
            const isPaid = Boolean(feeMap.get(m.id)?.isPaid);
            if (statusFilter === 'paid' && !isPaid) return false;
            if (statusFilter === 'unpaid' && isPaid) return false;
            if (q) {
              return (
                m.name.toLowerCase().includes(q) ||
                m.koreanName.toLowerCase().includes(q)
              );
            }
            return true;
          });

          return (
            <div
              key={teamId}
              className="ocgb-card rounded-xl overflow-hidden border border-[#dfd5c1] bg-white flex flex-col"
            >
              {/* Team Header */}
              <div
                className={`bg-gradient-to-r ${TEAM_HEADER_COLORS[teamId]} text-white px-4 py-3 flex items-center justify-between gap-2`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {team?.emblem && (
                    <img
                      src={team.emblem}
                      alt={team.name}
                      className="w-8 h-8 rounded-full bg-white p-0.5 object-contain shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold truncate">
                      {lang === 'kr' ? team?.koreanName : team?.name}
                    </div>
                    <div className="text-[10.5px] text-white/80 font-bold tabular-nums">
                      Paid {paidCount}/{roster.length}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-black text-[#f5dda4] tabular-nums">
                    {formatUsd(paidTotal)}
                  </div>
                </div>
              </div>

              {/* Player Fee Rows */}
              {visibleRoster.length === 0 ? (
                <div className="py-6 text-center text-xs font-semibold text-[#7a8b9d]">
                  {lang === 'kr' ? '해당 조건의 회원이 없습니다.' : 'No matching players.'}
                </div>
              ) : (
                <div className="divide-y divide-[#f0e9da]">
                  {visibleRoster.map((m) => {
                    const rec = feeMap.get(m.id);
                    const isPaid = Boolean(rec?.isPaid);
                    const isBusy = busyMemberId === m.id;
                    const isCaptain =
                      team &&
                      team.captain.trim().toLowerCase() === m.name.trim().toLowerCase();

                    return (
                      <div
                        key={m.id}
                        className={`px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                          isPaid ? 'bg-emerald-50/45' : 'bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={m.profilePhoto}
                            alt={m.name}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover border border-[#dfd5c1] bg-[#f4efe4] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs sm:text-[13.5px] font-extrabold text-[#0e2847] truncate">
                                {m.name}
                              </span>
                              {isCaptain && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-[#f5dda4] text-[#0c2340] text-[9px] font-black uppercase">
                                  <Crown className="w-2.5 h-2.5" />
                                  CAPT
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-semibold text-[#5a6f86] tabular-nums">
                              {isPaid && rec ? (
                                <span>
                                  {formatUsd(rec.amount)} &middot;{' '}
                                  {rec.paymentMethod.toUpperCase()}
                                  {rec.paidDate ? ` · ${rec.paidDate}` : ''}
                                  {rec.notes ? ` · ${rec.notes}` : ''}
                                </span>
                              ) : (
                                <span className="text-[#8b9aab]">
                                  {lang === 'kr' ? '미납' : 'Not paid yet'}
                                  {rec?.notes ? ` · ${rec.notes}` : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {canManage ? (
                            <>
                              <button
                                type="button"
                                disabled={isBusy || setupRequired}
                                onClick={() => void handleQuickToggle(m, teamId)}
                                className={`min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border transition-all cursor-pointer disabled:opacity-50 ${
                                  isPaid
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                                    : 'bg-white hover:bg-emerald-50 text-[#475d75] hover:text-emerald-800 border-[#d6ccb9] hover:border-emerald-400'
                                }`}
                              >
                                {isPaid ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Paid</span>
                                  </>
                                ) : (
                                  <>
                                    <Circle className="w-3.5 h-3.5" />
                                    <span>{lang === 'kr' ? '납부 체크' : 'Mark Paid'}</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={setupRequired}
                                onClick={() => openEditRowModal(m)}
                                title={lang === 'kr' ? '금액/결제수단/메모 수정' : 'Edit amount/method/notes'}
                                className="p-1.5 rounded-md text-[#5a6f86] hover:text-[#0e2847] hover:bg-[#efe8d8] transition-colors cursor-pointer disabled:opacity-40"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : isPaid ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-extrabold">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Paid</span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-[#f4efe4] text-[#7a8b9d] text-[11px] font-bold">
                              {lang === 'kr' ? '미납' : 'Unpaid'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Individual Fee Detail Edit Modal (Officers Only) */}
      {editingRow && canManage && (
        <div
          className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !savingEdit && setEditingRow(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0c2340] text-white px-5 py-3.5 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#f3d896]">
                  {selectedTournament.eventTag}
                </div>
                <h4 className="text-base font-extrabold">{editingRow.member.name}</h4>
              </div>
              <button
                type="button"
                onClick={() => !savingEdit && setEditingRow(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRowEdit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditPaid(true)}
                  className={`min-h-[42px] rounded-lg border-2 text-xs font-extrabold cursor-pointer ${
                    editPaid
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-[#39506a] border-[#d6ccb9]'
                  }`}
                >
                  {lang === 'kr' ? '납부 완료 (Paid)' : 'Paid'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditPaid(false)}
                  className={`min-h-[42px] rounded-lg border-2 text-xs font-extrabold cursor-pointer ${
                    !editPaid
                      ? 'bg-[#0e2847] text-white border-[#0e2847]'
                      : 'bg-white text-[#39506a] border-[#d6ccb9]'
                  }`}
                >
                  {lang === 'kr' ? '미납 / 취소 (Unpaid)' : 'Unpaid / Refunded'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#0e2847] mb-1">
                    {lang === 'kr' ? '금액 ($)' : 'Amount ($)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#d6ccb9] bg-white text-sm font-black text-[#0e2847] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-[#0e2847] mb-1">
                    {lang === 'kr' ? '결제 수단' : 'Method'}
                  </label>
                  <select
                    value={editMethod}
                    onChange={(e) =>
                      setEditMethod(e.target.value as AccountingPaymentMethod)
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#d6ccb9] bg-white text-sm font-bold text-[#0e2847]"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {editPaid && (
                <div>
                  <label className="block text-xs font-extrabold text-[#0e2847] mb-1">
                    {lang === 'kr' ? '입금일' : 'Paid Date'}
                  </label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#d6ccb9] bg-white text-sm font-bold text-[#0e2847]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold text-[#0e2847] mb-1">
                  {lang === 'kr' ? '메모 (할인·게스트·환불 등)' : 'Notes (discount, guest, refund)'}
                </label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder={lang === 'kr' ? '예: 현장 결제, 부분 할인 등' : 'e.g. Paid at course, guest'}
                  className="w-full h-10 px-3 rounded-lg border border-[#d6ccb9] bg-white text-sm text-[#0e2847]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-[#e5decb]">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingRow(null)}
                  className="min-h-[40px] px-4 rounded-lg border border-[#d6ccb9] bg-white text-xs font-extrabold text-[#39506a] cursor-pointer"
                >
                  {lang === 'kr' ? '취소' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="min-h-[40px] px-5 rounded-lg bg-[#0e2847] hover:bg-[#193d68] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {savingEdit
                    ? lang === 'kr'
                      ? '저장 중...'
                      : 'Saving...'
                    : lang === 'kr'
                      ? '저장'
                      : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
