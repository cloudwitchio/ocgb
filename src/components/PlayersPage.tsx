import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Crown,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  Flame,
  MapPin,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Upload,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import { assetUrl } from '../utils/assetUrl';
import { OCGB_SCGA_URL } from '../utils/bandShare';
import { PhotoStudioModal } from './PhotoStudioModal';
import {
  api,
  formatToPar,
  type Member,
  type MemberGhin,
  type MemberWitb,
  type Team,
  type TeamId,
} from '../types/api';

export type TierId =
  | 'grandmaster'
  | 'master'
  | 'single'
  | 'hksingle'
  | 'contender'
  | 'darkhorse';

export interface MemberTierDef {
  id: TierId;
  en: string;
  kr: string;
  rangeEn: string;
  rangeKr: string;
  min: number;
  max: number;
  accentHex: string;
  badgeBg: string;
  badgeText: string;
  headerBg: string;
  pillActiveBg: string;
}

export const MEMBER_TIERS: MemberTierDef[] = [
  {
    id: 'grandmaster',
    en: 'GRANDMASTER',
    kr: '절대고수',
    rangeEn: 'Index < 2.0',
    rangeKr: '핸디 2.0 미만',
    min: -10,
    max: 2,
    accentHex: '#b48a3e',
    badgeBg: '#121d2d',
    badgeText: '#f3d896',
    headerBg: 'from-[#101a29] to-[#1e2d44]',
    pillActiveBg: '#121d2d',
  },
  {
    id: 'master',
    en: 'MASTER',
    kr: '초고수',
    rangeEn: 'Index 2.0 – 4.9',
    rangeKr: '핸디 2.0 ~ 5.0 미만',
    min: 2,
    max: 5,
    accentHex: '#9b1c22',
    badgeBg: '#9b1c22',
    badgeText: '#ffffff',
    headerBg: 'from-[#8a171c] to-[#b0252c]',
    pillActiveBg: '#9b1c22',
  },
  {
    id: 'single',
    en: 'SINGLE',
    kr: '싱글',
    rangeEn: 'Index 5.0 – 7.9',
    rangeKr: '핸디 5.0 ~ 8.0 미만',
    min: 5,
    max: 8,
    accentHex: '#0e2847',
    badgeBg: '#0e2847',
    badgeText: '#ffffff',
    headerBg: 'from-[#0c2340] to-[#183c6b]',
    pillActiveBg: '#0e2847',
  },
  {
    id: 'hksingle',
    en: 'HIGH SINGLE',
    kr: '홍콩싱글',
    rangeEn: 'Index 8.0 – 9.9',
    rangeKr: '핸디 8.0 ~ 10.0 미만',
    min: 8,
    max: 10,
    accentHex: '#1b5a96',
    badgeBg: '#1b5a96',
    badgeText: '#ffffff',
    headerBg: 'from-[#174d80] to-[#2670b5]',
    pillActiveBg: '#1b5a96',
  },
  {
    id: 'contender',
    en: 'CONTENDER',
    kr: '정예',
    rangeEn: 'Index 10.0 – 14.9',
    rangeKr: '핸디 10.0 ~ 15.0 미만',
    min: 10,
    max: 15,
    accentHex: '#1f5c43',
    badgeBg: '#1f5c43',
    badgeText: '#ffffff',
    headerBg: 'from-[#1a4e39] to-[#276f52]',
    pillActiveBg: '#1f5c43',
  },
  {
    id: 'darkhorse',
    en: 'DARK HORSE',
    kr: '다크호스',
    rangeEn: 'Index 15.0+',
    rangeKr: '핸디 15.0 이상',
    min: 15,
    max: 99,
    accentHex: '#3a4e7a',
    badgeBg: '#3a4e7a',
    badgeText: '#ffffff',
    headerBg: 'from-[#2e4066] to-[#465d8f]',
    pillActiveBg: '#3a4e7a',
  },
];

function getEffectiveHandicap(m: Member): number {
  return m.ghin?.index ?? m.handicap;
}

export function getMemberTier(hcp: number): MemberTierDef {
  return MEMBER_TIERS.find((t) => hcp >= t.min && hcp < t.max) ?? MEMBER_TIERS[MEMBER_TIERS.length - 1];
}

export function TierIcon({ tierId, className = 'w-3.5 h-3.5' }: { tierId: TierId; className?: string }) {
  if (tierId === 'grandmaster') return <Crown className={className} />;
  if (tierId === 'master') return <Flame className={className} />;
  if (tierId === 'single') return <Award className={className} />;
  if (tierId === 'hksingle') return <Sparkles className={className} />;
  if (tierId === 'contender') return <Shield className={className} />;
  return <Zap className={className} />;
}

interface PlayersPageProps {
  lang: Lang;
  teams: Team[];
  members: Member[];
  currentUser: Member | null;
  onSelectMember: (member: Member | null) => void;
  onRefreshAll: () => Promise<void>;
  onNotify: (msg: string) => void;
}

function GhinStatusBadge({
  status,
  lang,
}: {
  status: MemberGhin['status'];
  lang: Lang;
}) {
  if (status === 'active') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
        <CheckCircle2 className="w-3 h-3" />
        <span>{lang === 'kr' ? 'GHIN 유효' : 'GHIN Active'}</span>
      </span>
    );
  }
  if (status === 'expiring_soon') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">
        <AlertTriangle className="w-3 h-3" />
        <span>{lang === 'kr' ? '만료 임박' : 'Expiring Soon'}</span>
      </span>
    );
  }
  if (status === 'expired') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[10px] font-extrabold">
        <AlertTriangle className="w-3 h-3" />
        <span>{lang === 'kr' ? 'GHIN 만료' : 'GHIN Expired'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-extrabold">
      <span>{lang === 'kr' ? 'GHIN 미연동' : 'Unlinked'}</span>
    </span>
  );
}

export const PlayersPage: React.FC<PlayersPageProps> = ({
  lang,
  teams,
  members,
  currentUser,
  onSelectMember,
  onRefreshAll,
  onNotify,
}) => {
  const tr = TRANSLATIONS[lang];
  const [teamFilter, setTeamFilter] = useState<TeamId | 'all' | 'unassigned'>('all');
  const [tierFilter, setTierFilter] = useState<TierId | 'all'>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'handicap' | 'captain_hcp' | 'rank' | 'name'>('handicap');
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const teamOrder: Record<TeamId, number> = {
    'white-tigers': 1,
    'blue-dragons': 2,
    'red-phoenix': 3,
    'black-tortoises': 4,
  };

  const unassignedCount = useMemo(
    () => members.filter((m) => !m.teamId).length,
    [members],
  );

  const isTeamCaptain = (p: Member) => {
    const team = p.teamId ? teamMap.get(p.teamId) : undefined;
    return (
      p.titleEn.toUpperCase().includes('CAPTAIN') ||
      (team ? team.captain.toLowerCase() === p.name.toLowerCase() : false)
    );
  };

  const tierCounts = useMemo(() => {
    const counts: Record<TierId, number> = {
      grandmaster: 0,
      master: 0,
      single: 0,
      hksingle: 0,
      contender: 0,
      darkhorse: 0,
    };
    for (const m of members) {
      const okTeam =
        teamFilter === 'all' ||
        (teamFilter === 'unassigned' ? !m.teamId : m.teamId === teamFilter);
      if (!okTeam) continue;
      counts[getMemberTier(getEffectiveHandicap(m)).id] += 1;
    }
    return counts;
  }, [members, teamFilter]);

  const list = useMemo(() => {
    const filtered = members.filter((p) => {
      const okTeam =
        teamFilter === 'all' ||
        (teamFilter === 'unassigned' ? !p.teamId : p.teamId === teamFilter);
      const okTier =
        tierFilter === 'all' || getMemberTier(getEffectiveHandicap(p)).id === tierFilter;
      const q = search.trim().toLowerCase();
      const okSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.koreanName.toLowerCase().includes(q) ||
        p.ghin.number.toLowerCase().includes(q) ||
        p.witb.driver.toLowerCase().includes(q) ||
        p.witb.irons.toLowerCase().includes(q) ||
        p.witb.putter.toLowerCase().includes(q);
      return okTeam && okTier && okSearch;
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === 'captain_hcp') {
        if (teamFilter === 'all') {
          const aOrder = a.teamId ? (teamOrder[a.teamId] ?? 9) : 0;
          const bOrder = b.teamId ? (teamOrder[b.teamId] ?? 9) : 0;
          if (aOrder !== bOrder) return aOrder - bOrder;
        }
        const aCap = isTeamCaptain(a) ? 0 : 1;
        const bCap = isTeamCaptain(b) ? 0 : 1;
        if (aCap !== bCap) return aCap - bCap;
        return a.handicap - b.handicap || a.name.localeCompare(b.name);
      }
      if (sortBy === 'handicap') {
        const aIdx = getEffectiveHandicap(a);
        const bIdx = getEffectiveHandicap(b);
        return aIdx - bIdx || a.name.localeCompare(b.name);
      }
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return a.rank - b.rank;
    });
  }, [members, teamFilter, tierFilter, search, sortBy, teamMap]);

  const tierGroups = useMemo(() => {
    return MEMBER_TIERS.map((tier) => ({
      tier,
      members: list.filter((p) => getMemberTier(getEffectiveHandicap(p)).id === tier.id),
    })).filter((g) => g.members.length > 0);
  }, [list]);

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
          <h1 className="font-editorial italic font-extrabold text-3xl sm:text-4xl text-[#0e2847]">
            {tr.players.title}
          </h1>
          <p className="text-sm text-[#39506a] mt-1 font-medium max-w-2xl">
            {tr.players.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={OCGB_SCGA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0e2847] hover:bg-[#173961] text-[#f3d896] text-xs sm:text-sm font-extrabold shadow-sm transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{lang === 'kr' ? 'SCGA / GHIN 가입' : 'Join SCGA (GHIN)'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {currentUser?.role === 'admin' && (
            <button
              type="button"
              onClick={() => setCsvModalOpen(true)}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0e2847] hover:bg-[#173961] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#e6c98a]" />
              <span>
                {lang === 'kr' ? 'GHIN 실제 회원 CSV 일괄 동기화' : 'SCGA / GHIN Roster CSV Sync'}
              </span>
            </button>
          )}

          {currentUser && (
            <button
              type="button"
              onClick={() => onSelectMember(currentUser)}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9b1c22] hover:bg-[#82151a] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              <span>{tr.players.editMyWitb}</span>
            </button>
          )}
        </div>
      </div>

      {/* Search + Sort Bar */}
      <div className="ocgb-card rounded-[10px] p-4 mb-6 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#5a6d82] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'kr'
                  ? '이름, GHIN 번호, 클럽명 검색...'
                  : 'Search member, GHIN #, or club...'
              }
              className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-lg bg-white border border-[#d6ccb9] text-sm font-medium text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'captain_hcp' | 'handicap' | 'rank' | 'name')
              }
              className="min-h-[46px] px-3.5 rounded-lg bg-white border border-[#d6ccb9] text-sm font-bold text-[#0e2847] focus:outline-none focus:border-[#0e2847] cursor-pointer"
            >
              <option value="handicap">
                {lang === 'kr' ? 'GHIN 핸디캡 인덱스순 (낮은순)' : 'Sort: GHIN Handicap Index'}
              </option>
              <option value="captain_hcp">
                {lang === 'kr' ? '팀별 (주장 우선 · 핸디캡순)' : 'Sort: By Team + GHIN'}
              </option>
              <option value="rank">{lang === 'kr' ? '시즌 순위순' : 'Sort: Season Rank'}</option>
              <option value="name">{lang === 'kr' ? '이름순 (A-Z)' : 'Sort: Name (A-Z)'}</option>
            </select>
          </div>
        </div>

        {/* Team Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTeamFilter('all')}
            className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
              teamFilter === 'all'
                ? 'bg-[#0e2847] text-white'
                : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
            }`}
          >
            {lang === 'kr' ? `전체 (${members.length}명)` : `All Members (${members.length})`}
          </button>
          {unassignedCount > 0 && (
            <button
              type="button"
              onClick={() => setTeamFilter('unassigned')}
              className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                teamFilter === 'unassigned'
                  ? 'bg-[#9b1c22] text-white'
                  : 'bg-[#fffaf0] border border-[#d6b779] text-[#8a6016] hover:border-[#9b1c22]'
              }`}
            >
              {lang === 'kr'
                ? `★ 캡틴 후보 · 팀 미정 (${unassignedCount}명)`
                : `★ Captain Pool · TBD (${unassignedCount})`}
            </button>
          )}
          {teams.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTeamFilter(t.id)}
              style={teamFilter === t.id ? { backgroundColor: t.pillBg } : undefined}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                teamFilter === t.id
                  ? 'text-white'
                  : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
              }`}
            >
              <img src={t.emblem} alt="" className="w-4 h-4 object-contain" />
              <span>
                {lang === 'kr' ? t.koreanName : t.name} ({t.memberCount})
              </span>
            </button>
          ))}
        </div>

        {/* Handicap Tier Filter Pills */}
        <div className="pt-2.5 border-t border-[#ebe3d3] flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5a6d82] mr-1">
            {lang === 'kr' ? '핸디캡 티어:' : 'TIER:'}
          </span>
          <button
            type="button"
            onClick={() => setTierFilter('all')}
            className={`min-h-[34px] px-3 py-1 rounded-full text-[11.5px] font-extrabold cursor-pointer transition-colors ${
              tierFilter === 'all'
                ? 'bg-[#0e2847] text-white'
                : 'bg-[#faf7ef] border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
            }`}
          >
            {lang === 'kr' ? '전체 티어' : 'All Tiers'}
          </button>
          {MEMBER_TIERS.map((tier) => {
            const active = tierFilter === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setTierFilter(active ? 'all' : tier.id)}
                style={
                  active
                    ? { backgroundColor: tier.pillActiveBg, color: tier.badgeText }
                    : undefined
                }
                className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-extrabold cursor-pointer transition-colors ${
                  active
                    ? 'shadow-xs'
                    : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
                }`}
              >
                <TierIcon tierId={tier.id} className="w-3.5 h-3.5" />
                <span>
                  {lang === 'kr' ? `${tier.kr} (${tier.en})` : tier.en}
                </span>
                <span className={active ? 'opacity-85' : 'text-[#6c7f94]'}>
                  {tierCounts[tier.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Member Cards Grid (Grouped by Handicap Tier when sorted by GHIN Index) */}
      {list.length === 0 ? (
        <div className="ocgb-card rounded-xl p-12 text-center text-[#55677d] font-semibold">
          {tr.players.noMatches}
        </div>
      ) : (
        (() => {
          const renderMemberCard = (player: Member) => {
            const team = player.teamId ? teamMap.get(player.teamId) : undefined;
            const isMe = currentUser?.id === player.id;
            const tier = getMemberTier(getEffectiveHandicap(player));
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => onSelectMember(player)}
                className={`ocgb-card text-left rounded-[11px] p-4 flex flex-col justify-between hover:-translate-y-1 hover:shadow-lg transition-all cursor-pointer group ${
                  isMe ? 'ring-2 ring-[#9b1c22]' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {isTeamCaptain(player) ? (
                      <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded bg-[#9b1c22] text-white text-[10.5px] font-extrabold tracking-wider uppercase">
                        ★ CAPTAIN &middot; {getEffectiveHandicap(player).toFixed(1)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded bg-[#0e2847]/10 text-[#0e2847] text-xs font-extrabold">
                        HCP {getEffectiveHandicap(player).toFixed(1)}
                      </span>
                    )}
                    <span
                      style={{ backgroundColor: tier.badgeBg, color: tier.badgeText }}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide uppercase shadow-2xs"
                    >
                      <TierIcon tierId={tier.id} className="w-3 h-3" />
                      <span>{lang === 'kr' ? tier.kr : tier.en}</span>
                    </span>
                  </div>

                  {/* Large Showcase Profile Photo + Name */}
                  <div className="relative mb-3 rounded-xl overflow-hidden bg-[#f6f1e6] border border-[#e0d7c5] aspect-square">
                    <img
                      src={player.profilePhoto}
                      alt={player.name}
                      onError={(e) => {
                        e.currentTarget.src = assetUrl('/assets/emblem-ocgb.png');
                      }}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-lg font-extrabold text-[#0e2847] group-hover:text-[#9b1c22] transition-colors truncate">
                      {player.name}
                    </h3>
                    <p className="font-kr text-xs font-bold text-[#5a6d82]">
                      {team
                        ? lang === 'kr'
                          ? `${team.name} (${team.koreanName})`
                          : team.name
                        : lang === 'kr'
                          ? '소속 팀 미정 (추첨 대기)'
                          : 'Team TBD (Live Draw)'}
                    </p>
                    <p className="mt-0.5 text-[11px] font-bold text-[#35506d]">
                      GHIN #{player.ghin.number || '—'} &middot; Exp {player.ghin.expireDate || '—'}
                    </p>
                  </div>

                  {/* Full Compact WITB Card (always shown with 8 rows; blank value when not entered) */}
                  {(() => {
                    const witbEntries = [
                      { label: 'DR', val: player.witb.driver.trim() },
                      { label: 'WD', val: player.witb.wood.trim() },
                      { label: 'HYB', val: player.witb.hybrid.trim() },
                      { label: 'IRN', val: player.witb.irons.trim() },
                      { label: 'WDG', val: player.witb.wedges.trim() },
                      { label: 'PTR', val: player.witb.putter.trim() },
                      { label: 'BALL', val: player.witb.ball.trim() },
                      { label: 'BAG', val: player.witb.bag.trim() },
                    ];
                    return (
                      <div className="mt-3 rounded-lg bg-[#faf7ef] border border-[#eae2d2] px-2.5 py-2 space-y-0.5 text-[11px]">
                        <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#9b1c22] pb-1 mb-1 border-b border-[#ebe2cf]">
                          <img
                            src={assetUrl('/assets/icon-witb.png')}
                            alt="WITB"
                            className="w-4 h-4 object-contain shrink-0"
                          />
                          <span>WITB</span>
                        </div>
                        {witbEntries.map((item) => (
                          <div key={item.label} className="flex items-baseline gap-1.5 leading-snug min-h-[16px]">
                            <span className="text-[9.5px] font-extrabold text-[#6c7f94] w-7 shrink-0">
                              {item.label}
                            </span>
                            <span className="text-[#0e2847] font-semibold truncate">
                              {item.val || '\u00A0'}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </button>
            );
          };

          if (sortBy === 'handicap') {
            return (
              <div className="space-y-8">
                {tierGroups.map(({ tier, members: tierMembers }) => (
                  <section key={tier.id}>
                    <div
                      className={`mb-4 rounded-xl bg-gradient-to-r ${tier.headerBg} text-white px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 shadow-sm`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0"
                          style={{ color: tier.id === 'grandmaster' ? '#f3d896' : '#ffffff' }}
                        >
                          <TierIcon tierId={tier.id} className="w-4 h-4" />
                        </span>
                        <div>
                          <div className="flex flex-wrap items-baseline gap-2">
                            <h2 className="font-condensed font-extrabold text-xl tracking-[0.07em] uppercase leading-none">
                              {tier.en}
                            </h2>
                            <span className="font-kr text-sm font-bold text-white/90">
                              {tier.kr}
                            </span>
                          </div>
                          <p className="text-[11px] font-semibold text-white/75 mt-0.5">
                            {lang === 'kr' ? tier.rangeKr : tier.rangeEn}
                          </p>
                        </div>
                      </div>

                      <span className="px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold tracking-wide">
                        {lang === 'kr'
                          ? `${tierMembers.length}명`
                          : `${tierMembers.length} ${tierMembers.length === 1 ? 'Golfer' : 'Golfers'}`}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {tierMembers.map(renderMemberCard)}
                    </div>
                  </section>
                ))}
              </div>
            );
          }

          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {list.map(renderMemberCard)}
            </div>
          );
        })()
      )}

      {/* Admin SCGA / GHIN Roster CSV Bulk Importer Modal */}
      {csvModalOpen && (
        <GhinCsvImportModal
          lang={lang}
          onClose={() => setCsvModalOpen(false)}
          onImported={async (summary) => {
            await onRefreshAll();
            setCsvModalOpen(false);
            onNotify(summary);
          }}
        />
      )}
    </div>
  );
};

interface MemberWitbModalProps {
  lang: Lang;
  member: Member;
  team?: Team;
  canEdit: boolean;
  onClose: () => void;
  onSaved: (member: Member, customMsg?: string) => void;
}

export const MemberWitbModal: React.FC<MemberWitbModalProps> = ({
  lang,
  member,
  team,
  canEdit,
  onClose,
  onSaved,
}) => {
  const tr = TRANSLATIONS[lang];
  const [editingWitb, setEditingWitb] = useState(false);
  const [editingGhin, setEditingGhin] = useState(false);
  const [photoStudioOpen, setPhotoStudioOpen] = useState(false);
  const [photoZoomOpen, setPhotoZoomOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncingGhin, setSyncingGhin] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState('');
  const [ghinNote, setGhinNote] = useState('');

  const [form, setForm] = useState<
    MemberWitb & { favoriteCourse: string; bioEn: string; bioKr: string; handicap: number }
  >({
    ...member.witb,
    favoriteCourse: member.favoriteCourse,
    bioEn: member.bioEn,
    bioKr: member.bioKr,
    handicap: member.handicap,
  });

  const [ghinForm, setGhinForm] = useState({
    ghinNumber: member.ghin.number,
    ghinIndex: String(member.ghin.index),
    ghinExpireDate: member.ghin.expireDate,
    ghinClub: member.ghin.club,
  });

  const handleSaveWitb = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const updated = await api.updateMyWitb(form);
      setEditingWitb(false);
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleGhinSync = async (mode: 'api' | 'manual') => {
    setSyncingGhin(true);
    setError('');
    setGhinNote('');
    try {
      const res = await api.syncMemberGhin(member.id, {
        ghinNumber: ghinForm.ghinNumber,
        ghinIndex: Number(ghinForm.ghinIndex),
        ghinExpireDate: ghinForm.ghinExpireDate,
        ghinClub: ghinForm.ghinClub,
        mode,
      });
      setGhinNote(res.note);
      setGhinForm({
        ghinNumber: res.member.ghin.number,
        ghinIndex: String(res.member.ghin.index),
        ghinExpireDate: res.member.ghin.expireDate,
        ghinClub: res.member.ghin.club,
      });
      setEditingGhin(false);
      onSaved(
        res.member,
        lang === 'kr'
          ? `GHIN #${res.member.ghin.number} (Index ${res.member.ghin.index}) 반영 완료!`
          : `GHIN #${res.member.ghin.number} (Index ${res.member.ghin.index}) synced!`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'GHIN sync failed');
    } finally {
      setSyncingGhin(false);
    }
  };

  const handleStudioSaveFile = async (file: File) => {
    setUploadingPhoto(true);
    setError('');
    try {
      const updated = await api.uploadMyPhoto(file);
      onSaved(
        updated,
        lang === 'kr'
          ? '보정·합성된 프로필 사진이 저장되었습니다!'
          : 'Enhanced golf profile photo saved!',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed');
      throw err;
    } finally {
      setUploadingPhoto(false);
    }
  };

  const witbRows: { key: keyof MemberWitb; label: string }[] = [
    { key: 'driver', label: tr.players.driver },
    { key: 'wood', label: tr.players.wood },
    { key: 'hybrid', label: tr.players.hybrid },
    { key: 'irons', label: tr.players.irons },
    { key: 'wedges', label: tr.players.wedges },
    { key: 'putter', label: tr.players.putter },
    { key: 'ball', label: tr.players.ball },
    { key: 'bag', label: tr.players.bag },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Banner */}
        <div
          style={{ backgroundColor: team?.pillBg ?? '#0e2847' }}
          className="text-white p-5 sm:p-6 relative"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close member profile"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer z-10"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex flex-col sm:flex-row items-center sm:items-center gap-6">
            <div className="relative shrink-0 flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPhotoZoomOpen(true)}
                title={lang === 'kr' ? '클릭하여 사진 크게 보기' : 'Click to enlarge photo'}
                className="group relative rounded-2xl overflow-hidden border-[3px] border-[#f1d9a4] shadow-2xl bg-white cursor-zoom-in"
              >
                <img
                  src={member.profilePhoto}
                  alt={member.name}
                  className="w-56 h-56 sm:w-64 sm:h-64 object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </button>
              {canEdit && (
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => setPhotoStudioOpen(true)}
                  className="w-full px-3 py-2 rounded-lg bg-[#9b1c22] hover:bg-[#b52229] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-md cursor-pointer border border-white/25 transition-colors"
                >
                  <Wand2 className="w-3.5 h-3.5 text-[#f5dda4]" />
                  <span>
                    {uploadingPhoto
                      ? '...'
                      : lang === 'kr'
                        ? '사진 보정·합성 스튜디오'
                        : 'Photo Studio'}
                  </span>
                </button>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#f1d9a4]">
                <span>#{member.rank} OCGB</span>
                <span>&bull;</span>
                <span>
                  {team
                    ? `${team.name} (${team.koreanName})`
                    : lang === 'kr'
                      ? '소속 팀 미정 (추첨 대기)'
                      : 'Team TBD (Live Draw)'}
                </span>
                <span>&bull;</span>
                <span>
                  {tr.players.memberSince} {member.joinedYear}
                </span>
              </div>
              <h2 className="font-editorial italic font-extrabold text-3xl mt-0.5">
                {member.name}
              </h2>
              {(member.titleEn || member.titleKr) && (
                <p className="text-xs font-bold text-white/85 mt-1">
                  {lang === 'kr' ? member.titleKr : member.titleEn}
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                {(() => {
                  const modalTier = getMemberTier(getEffectiveHandicap(member));
                  return (
                    <span
                      style={{ backgroundColor: modalTier.badgeBg, color: modalTier.badgeText }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-white/25"
                    >
                      <TierIcon tierId={modalTier.id} className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'kr' ? `${modalTier.kr} · ${modalTier.en}` : modalTier.en}
                      </span>
                    </span>
                  );
                })()}
                <span className="px-2.5 py-1 rounded bg-white/15">
                  GHIN {member.ghin.index.toFixed(1)}
                </span>
                <span className="px-2.5 py-1 rounded bg-white/15">
                  AVG {member.avgScore > 0 ? member.avgScore.toFixed(1) : '—'}
                </span>
                <span className="px-2.5 py-1 rounded bg-white/15">
                  LOW {member.bestRound || '—'}
                </span>
                <span className="px-2.5 py-1 rounded bg-white/15">
                  TO PAR {member.rounds > 0 ? formatToPar(member.toPar) : '—'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
              {error}
            </div>
          )}
          {ghinNote && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
              {ghinNote}
            </div>
          )}

          {/* USGA / SCGA GHIN DIGITAL CARD */}
          <div className="mb-5 rounded-xl bg-gradient-to-br from-[#0d2747] to-[#163a66] text-white p-4 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#e6c98a]" />
                <span className="font-condensed font-extrabold text-base tracking-[0.08em] uppercase">
                  USGA / SCGA GHIN HANDICAP CARD
                </span>
              </div>
              <div className="flex items-center gap-2">
                <GhinStatusBadge status={member.ghin.status} lang={lang} />
                {canEdit && !editingGhin && (
                  <button
                    type="button"
                    onClick={() => setEditingGhin(true)}
                    className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-[11px] font-bold cursor-pointer"
                  >
                    {lang === 'kr' ? 'GHIN 연동/수정' : 'Sync / Edit GHIN'}
                  </button>
                )}
              </div>
            </div>

            {editingGhin ? (
              <div className="bg-white/10 rounded-lg p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-white/75 mb-1">
                      GHIN Number
                    </label>
                    <input
                      type="text"
                      value={ghinForm.ghinNumber}
                      onChange={(e) => setGhinForm((f) => ({ ...f, ghinNumber: e.target.value }))}
                      placeholder="10482913"
                      className="w-full min-h-[38px] px-2.5 rounded bg-white text-[#0e2847] text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-white/75 mb-1">
                      GHIN Index
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={ghinForm.ghinIndex}
                      onChange={(e) => setGhinForm((f) => ({ ...f, ghinIndex: e.target.value }))}
                      className="w-full min-h-[38px] px-2.5 rounded bg-white text-[#0e2847] text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-white/75 mb-1">
                      {lang === 'kr' ? '만료일 (Expire Date)' : 'Expire Date'}
                    </label>
                    <input
                      type="date"
                      value={ghinForm.ghinExpireDate}
                      onChange={(e) =>
                        setGhinForm((f) => ({ ...f, ghinExpireDate: e.target.value }))
                      }
                      className="w-full min-h-[38px] px-2.5 rounded bg-white text-[#0e2847] text-sm font-bold"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <a
                    href="https://www.ghin.com/golfer-lookup"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#f1d9a4] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{lang === 'kr' ? 'GHIN.com에서 확인' : 'Verify on GHIN.com'}</span>
                  </a>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingGhin(false)}
                      className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
                    >
                      {tr.common.cancel}
                    </button>
                    <button
                      type="button"
                      disabled={syncingGhin}
                      onClick={() => handleGhinSync('api')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#e6c98a] hover:bg-[#f0d8a0] text-[#0e2847] text-xs font-extrabold cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingGhin ? 'animate-spin' : ''}`} />
                      <span>{lang === 'kr' ? 'GHIN 연동' : 'Sync GHIN'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={syncingGhin}
                      onClick={() => handleGhinSync('manual')}
                      className="px-3 py-1.5 rounded bg-[#9b1c22] hover:bg-[#b52229] text-white text-xs font-extrabold cursor-pointer"
                    >
                      {tr.common.save}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-white/10 rounded-lg px-3 py-2">
                  <div className="text-[10px] uppercase text-white/70 font-bold">GHIN #</div>
                  <div className="text-sm font-extrabold mt-0.5">{member.ghin.number || '—'}</div>
                </div>
                <div className="bg-white/10 rounded-lg px-3 py-2">
                  <div className="text-[10px] uppercase text-white/70 font-bold">GHIN INDEX</div>
                  <div className="text-sm font-extrabold text-[#f1d9a4] mt-0.5">
                    {member.ghin.index.toFixed(1)}
                  </div>
                </div>
                <div className="bg-white/10 rounded-lg px-3 py-2">
                  <div className="text-[10px] uppercase text-white/70 font-bold">
                    {lang === 'kr' ? '만료일' : 'EXPIRE DATE'}
                  </div>
                  <div className="text-sm font-extrabold mt-0.5">
                    {member.ghin.expireDate || '—'}
                  </div>
                </div>
                <div className="bg-white/10 rounded-lg px-3 py-2">
                  <div className="text-[10px] uppercase text-white/70 font-bold">
                    {lang === 'kr' ? '소속 협회' : 'CLUB'}
                  </div>
                  <div className="text-xs font-bold mt-0.5 truncate">{member.ghin.club}</div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <p className="text-sm text-[#2d435e] leading-relaxed">
              {lang === 'kr' ? member.bioKr : member.bioEn}
            </p>
            {canEdit && !editingWitb && (
              <button
                type="button"
                onClick={() => setEditingWitb(true)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0e2847] text-white text-xs font-bold hover:bg-[#193a63] cursor-pointer shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{tr.players.editMyWitb}</span>
              </button>
            )}
          </div>

          <div className="mb-5 flex items-center gap-2 text-xs font-bold text-[#3f556e] bg-white border border-[#e3dac9] rounded-lg px-3.5 py-2.5">
            <MapPin className="w-4 h-4 text-[#9b1c22] shrink-0" />
            <span>
              {tr.players.favoriteCourse}:{' '}
              <strong className="text-[#0e2847]">{member.favoriteCourse}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2 mb-3">
            <img
              src={assetUrl('/assets/icon-witb.png')}
              alt="WITB"
              className="w-5 h-5 object-contain shrink-0"
            />
            <h3 className="font-condensed font-extrabold text-lg tracking-[0.06em] uppercase text-[#0e2847]">
              {tr.players.witbTitle}
            </h3>
          </div>

          {editingWitb ? (
            <form onSubmit={handleSaveWitb} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {witbRows.map((row) => (
                  <div key={row.key}>
                    <label className="block text-[11px] font-bold uppercase text-[#50647c] mb-1">
                      {row.label}
                    </label>
                    <input
                      type="text"
                      value={form[row.key]}
                      onChange={(e) => setForm((f) => ({ ...f, [row.key]: e.target.value }))}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md bg-white border border-[#d6ccb9] text-sm text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
                    />
                  </div>
                ))}
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#50647c] mb-1">
                    {tr.players.favoriteCourse}
                  </label>
                  <input
                    type="text"
                    value={form.favoriteCourse}
                    onChange={(e) => setForm((f) => ({ ...f, favoriteCourse: e.target.value }))}
                    className="w-full min-h-[42px] px-3 py-2 rounded-md bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#50647c] mb-1">
                    GHIN Handicap
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.handicap}
                    onChange={(e) => setForm((f) => ({ ...f, handicap: Number(e.target.value) }))}
                    className="w-full min-h-[42px] px-3 py-2 rounded-md bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#e3dac9]">
                <button
                  type="button"
                  onClick={() => setEditingWitb(false)}
                  className="min-h-[42px] px-4 py-2 rounded-md border border-[#d6ccb9] bg-white text-sm font-bold text-[#0e2847] cursor-pointer"
                >
                  {tr.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-5 py-2 rounded-md bg-[#9b1c22] hover:bg-[#82151a] text-white text-sm font-bold cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? '...' : tr.players.saveWitb}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {witbRows.map((row) => (
                <div
                  key={row.key}
                  className="rounded-md bg-white border border-[#e3dac9] px-3 py-1.5 flex items-baseline gap-2 min-h-[34px]"
                >
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#62758a] shrink-0 w-16">
                    {row.label}
                  </span>
                  <span className="text-xs font-bold text-[#0e2847] truncate">
                    {member.witb[row.key]?.trim() || '\u00A0'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {photoZoomOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 cursor-zoom-out"
          onClick={(e) => {
            e.stopPropagation();
            setPhotoZoomOpen(false);
          }}
        >
          <div className="relative max-w-[540px] w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPhotoZoomOpen(false)}
              aria-label="Close enlarged photo"
              className="absolute -top-11 right-0 w-9 h-9 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={member.profilePhoto}
              alt={member.name}
              className="w-full aspect-square object-cover rounded-2xl border-2 border-[#f1d9a4] shadow-2xl bg-white"
            />
            <div className="mt-2.5 text-center text-sm font-extrabold text-white tracking-wide">
              {member.name}
            </div>
          </div>
        </div>
      )}

      <PhotoStudioModal
        open={photoStudioOpen}
        onClose={() => setPhotoStudioOpen(false)}
        lang={lang}
        member={member}
        team={team}
        onSaveBlob={handleStudioSaveFile}
      />
    </div>
  );
};

const SAMPLE_SCGA_CSV = `GHIN Number,First Name,Last Name,Korean Name,Handicap Index,Expiration Date,Team
10483001,Steve,Yang,양스티브,0.2,2027-12-31,White Tigers
10483002,Donghwan Patrick,Kim,김동환,1.6,2027-12-31,Blue Dragons
10483003,Sukjoo,Hong,홍석주,2.0,2027-12-31,Red Phoenix`;

interface GhinCsvImportModalProps {
  lang: Lang;
  onClose: () => void;
  onImported: (summary: string) => Promise<void>;
}

const GhinCsvImportModal: React.FC<GhinCsvImportModalProps> = ({
  lang,
  onClose,
  onImported,
}) => {
  const [csv, setCsv] = useState('');
  const [importNew, setImportNew] = useState(true);
  const [replaceDemo, setReplaceDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFileLoad = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    setCsv(text);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csv.trim()) {
      setError(lang === 'kr' ? 'CSV 파일을 선택하거나 내용을 붙여넣어 주세요.' : 'Please upload or paste a GHIN CSV.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.importGhinCsv({ csv, importNew, replaceDemo });
      const msg =
        lang === 'kr'
          ? `GHIN 동기화 완료! 업데이트 ${res.updatedCount}명 · 신규 추가 ${res.createdCount}명 (총 ${res.totalMembers}명)`
          : `GHIN Roster Synced! Updated ${res.updatedCount}, Created ${res.createdCount} (Total ${res.totalMembers})`;
      await onImported(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#0c2340] to-[#133259] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#e6c98a]" />
            <div>
              <h3 className="font-condensed font-extrabold text-xl tracking-wide uppercase">
                {lang === 'kr'
                  ? 'SCGA / USGA GHIN 실제 회원 일괄 업데이트'
                  : 'SCGA / USGA GHIN Club Roster CSV Sync'}
              </h3>
              <p className="text-[11px] text-white/75">
                {lang === 'kr'
                  ? 'SCGA Admin Portal에서 다운로드한 클럽 Roster CSV를 올리면 전 회원의 GHIN Index와 만료일이 자동 반영됩니다.'
                  : 'Upload your exported Roster CSV from SCGA / USGA Admin Portal to sync all real members, GHIN Indexes & expiration dates.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/75 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0e2847] hover:bg-[#193a63] text-white text-xs font-bold cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{lang === 'kr' ? 'SCGA CSV 파일 선택 (.csv)' : 'Choose SCGA CSV File (.csv)'}</span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileLoad}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => setCsv(SAMPLE_SCGA_CSV)}
              className="text-xs font-bold text-[#9b1c22] hover:underline cursor-pointer"
            >
              {lang === 'kr' ? '샘플 SCGA CSV 양식 채우기' : 'Load Sample SCGA CSV Template'}
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
              {lang === 'kr'
                ? 'CSV 내용 (GHIN Number, First Name, Last Name, Handicap Index, Expiration Date)'
                : 'CSV Data (GHIN Number, First/Last Name, Handicap Index, Expiration Date)'}
            </label>
            <textarea
              rows={7}
              value={csv}
              onChange={(e) => setCsv(e.target.value)}
              placeholder={SAMPLE_SCGA_CSV}
              className="w-full p-3 rounded-lg bg-white border border-[#d6ccb9] font-mono text-xs text-[#0e2847]"
            />
          </div>

          <div className="space-y-2 rounded-lg bg-white border border-[#e3dac9] p-3.5 text-xs font-bold text-[#0e2847]">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={importNew}
                onChange={(e) => setImportNew(e.target.checked)}
                className="w-4 h-4 accent-[#0e2847]"
              />
              <span>
                {lang === 'kr'
                  ? 'CSV에 있는 신규 GHIN 회원을 OCGB 회원 명단에 자동 추가'
                  : 'Automatically add new real GHIN golfers from CSV into OCGB members'}
              </span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer text-[#9b1c22]">
              <input
                type="checkbox"
                checked={replaceDemo}
                onChange={(e) => setReplaceDemo(e.target.checked)}
                className="w-4 h-4 accent-[#9b1c22]"
              />
              <span>
                {lang === 'kr'
                  ? '기존 샘플(데모) 회원을 제거하고 업로드한 실제 GHIN 회원들로 전체 교체 (관리자 계정 유지)'
                  : 'Replace demo seed members with uploaded real GHIN roster (keeps your admin login)'}
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] rounded-lg bg-[#9b1c22] hover:bg-[#82151a] text-white text-sm font-extrabold cursor-pointer"
          >
            {busy
              ? '...'
              : lang === 'kr'
                ? 'GHIN 실제 회원 데이터 적용하기'
                : 'Import & Sync GHIN Roster Now'}
          </button>
        </form>
      </div>
    </div>
  );
};
