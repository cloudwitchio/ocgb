import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  Clock,
  Flag,
  MapPin,
  Medal,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { formatToPar, type Member, type Team, type Tournament } from '../types/api';
import {
  MONTHS_LIST,
  RESULTS_2026,
  type ScoreRow2026,
  type TeamPairScore2026,
} from '../data/results2026';
import { TALEGA_OPENER_META } from '../data/talegaOpener2027';
import { OCGB_BAND_URL } from '../utils/bandShare';
import { TalegaOpenerSection } from './TalegaOpenerSection';

interface SchedulePageProps {
  lang: Lang;
  teams: Team[];
  members: Member[];
  tournaments: Tournament[];
  onOpenTournament: (tournament: Tournament) => void;
  onSelectMember: (member: Member) => void;
  onNotify?: (msg: string) => void;
}

export const SchedulePage: React.FC<SchedulePageProps> = ({
  lang,
  teams,
  members,
  tournaments,
  onOpenTournament,
  onSelectMember,
  onNotify,
}) => {
  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
          <h1 className="font-editorial italic font-extrabold text-3xl sm:text-4xl text-[#0e2847]">
            {lang === 'kr' ? '2027 시즌 대회 일정' : '2027 Season Schedule'}
          </h1>
          <p className="text-sm text-[#39506a] mt-1 font-medium">
            {lang === 'kr'
              ? '매월 셋째 주 토요일 정기 투어 일정입니다. (5월 팀 토너먼트 Playoff · 6월 최종 순위전)'
              : 'Held on the 3rd Saturday of every month — featuring May Team Tournament Playoff & June Final Placement Match.'}
          </p>
        </div>
        <div className="ribbon-skew-right bg-[#0e2847] text-white px-5 py-1.5 text-xs font-extrabold tracking-[0.12em] uppercase">
          JAN &ndash; JUN 2027
        </div>
      </div>

      {/* Featured January Talega Season Opener Confirmed Field (28 Players) */}
      <TalegaOpenerSection
        lang={lang}
        teams={teams}
        members={members}
        onSelectMember={onSelectMember}
        onNotify={onNotify}
      />

      <div className="space-y-4">
        {tournaments
          .filter((t) => t.number > 0)
          .map((t) => {
          const isUpcoming = t.status === 'upcoming';
          const isCompleted = t.status === 'completed';
          const isTbd = t.yardage === 'TBD' || t.course.toUpperCase().includes('TBD');
          const champTeam = t.teamChampionId ? teamMap.get(t.teamChampionId) : null;

          return (
            <div
              key={t.id}
              className={`ocgb-card rounded-[9px] overflow-hidden flex flex-col md:flex-row items-stretch transition-all ${
                isUpcoming ? 'ring-2 ring-[#9b1c22]/80' : ''
              }`}
            >
              <div
                className={`md:w-32 shrink-0 flex md:flex-col items-center justify-between md:justify-center px-5 py-3.5 text-white ${
                  isUpcoming
                    ? 'bg-gradient-to-b from-[#9b1c22] to-[#7d1419]'
                    : isCompleted
                      ? 'bg-[#2a3f59]'
                      : 'bg-[#0e2847]'
                }`}
              >
                <div className="text-[11px] font-bold tracking-[0.14em] uppercase opacity-80">
                  {t.dayOfWeek} &bull; #{t.number}
                </div>
                <div className="flex md:flex-col items-baseline md:items-center gap-1.5 md:gap-0">
                  <span className="text-xs font-extrabold tracking-widest uppercase">
                    {t.month}
                  </span>
                  <span className="text-3xl font-black leading-none">{t.day}</span>
                </div>
              </div>

              <div className="flex-1 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isUpcoming && (
                      <span className="px-2 py-0.5 rounded bg-[#9b1c22] text-white text-[10px] font-extrabold tracking-wider uppercase">
                        {lang === 'kr' ? '다음 정기전' : 'NEXT TOURNAMENT'}
                      </span>
                    )}
                    {!isUpcoming && !isCompleted && isTbd && (
                      <span className="px-2 py-0.5 rounded bg-[#fff8e6] border border-[#dfc280] text-[#8a6016] text-[10px] font-extrabold tracking-wider uppercase">
                        COMING SOON &middot; TBD
                      </span>
                    )}
                    {isCompleted && (
                      <span className="px-2 py-0.5 rounded bg-[#0e2847]/10 text-[#0e2847] text-[10px] font-extrabold tracking-wider uppercase">
                        {lang === 'kr' ? '종료' : 'COMPLETED'}
                      </span>
                    )}
                    {t.id === 't1-talega' && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#475d75]">
                        <Users className="w-3.5 h-3.5 text-[#0e2847]" />
                        28 {lang === 'kr' ? '명 확정' : 'Confirmed'}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-1.5 font-editorial italic font-bold text-2xl text-[#0e2847]">
                    {lang === 'kr' ? t.nameKr : t.name}
                  </h2>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[#3f556e]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#9b1c22]" />
                      {isTbd
                        ? lang === 'kr'
                          ? '코스 미정 · TBD (Coming Soon)'
                          : 'Course TBD (Coming Soon)'
                        : `${t.course} (${t.location})`}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Flag className="w-3.5 h-3.5 text-[#0e2847]" />
                      {isTbd
                        ? lang === 'kr'
                          ? t.formatKr
                          : t.format
                        : `Par ${t.par} • ${t.yardage}`}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#0e2847]" />
                      {t.teeTime === 'TBD'
                        ? lang === 'kr'
                          ? '티타임 TBD'
                          : 'Tee Time TBD'
                        : t.teeTime}
                    </span>
                  </div>

                  {t.id === 't1-talega' && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <a
                        href={OCGB_BAND_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#eefaf3] hover:bg-[#dff4e7] border border-[#b7e4c7] text-xs font-extrabold text-[#0c6b37] transition-colors"
                      >
                        <span className="inline-block w-2 h-2 rounded-full bg-[#03c75a] shrink-0" />
                        <span>Sign-up announcement will be posted on BAND on January 1 between 5:00 PM – 6:00 PM.</span>
                      </a>
                      <a
                        href={TALEGA_OPENER_META.venmoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#008CFF] hover:bg-[#0074d9] text-white text-xs font-extrabold transition-colors"
                      >
                        <span>
                          {lang === 'kr' ? '그린피 $139 Venmo 송금 ↗' : 'Pay $139 Green Fee (Venmo) ↗'}
                        </span>
                      </a>
                      <a
                        href={TALEGA_OPENER_META.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#f5efe2] hover:bg-[#e8dec9] border border-[#d6ccb9] text-xs font-extrabold text-[#0e2847] transition-colors"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#9b1c22]" />
                        <span>{lang === 'kr' ? 'Google Maps 길찾기 ↗' : 'Directions ↗'}</span>
                      </a>
                    </div>
                  )}

                  {isCompleted && champTeam && t.individualChampion && (
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs bg-[#faf6ee] border border-[#e6decb] rounded-md px-3 py-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#0e2847]">
                        <img src={champTeam.emblem} alt="" className="w-5 h-5 object-contain" />
                        {lang === 'kr' ? '팀 우승' : 'Team Winner'}:{' '}
                        {lang === 'kr' ? champTeam.koreanName : champTeam.name}
                      </span>
                      <span className="font-bold text-[#0e2847]">
                        {lang === 'kr' ? '메달리스트' : 'Medalist'}: {t.individualChampion.name}{' '}
                        <span className="text-[#9b1c22]">
                          ({formatToPar(t.individualChampion.toPar)})
                        </span>
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenTournament(t)}
                    className={`min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-[5px] text-xs font-bold transition-colors cursor-pointer ${
                      isUpcoming
                        ? 'bg-[#9b1c22] hover:bg-[#82151a] text-white'
                        : 'border border-[#0e2847] text-[#0e2847] hover:bg-[#0e2847] hover:text-white'
                    }`}
                  >
                    <span>
                      {isUpcoming
                        ? lang === 'kr'
                          ? '대회 상세 보기'
                          : 'View Details'
                        : lang === 'kr'
                          ? '대회 상세 정보'
                          : 'Tournament Info'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface ResultsPageProps {
  lang: Lang;
  teams: Team[];
  tournaments: Tournament[];
  seasonTab?: '2026' | '2027';
  onChangeSeasonTab?: (season: '2026' | '2027') => void;
}

export const ResultsPage: React.FC<ResultsPageProps> = ({
  lang,
  teams,
  tournaments,
  seasonTab: seasonTabProp = '2026',
  onChangeSeasonTab,
}) => {
  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const completed2027 = useMemo(
    () => [...tournaments.filter((t) => t.status === 'completed')].reverse(),
    [tournaments],
  );
  const [seasonTab, setSeasonTab] = useState<'2026' | '2027'>(seasonTabProp);

  useEffect(() => {
    setSeasonTab(seasonTabProp);
  }, [seasonTabProp]);

  const selectSeason = (next: '2026' | '2027') => {
    setSeasonTab(next);
    onChangeSeasonTab?.(next);
  };
  const [selectedMonth2026, setSelectedMonth2026] = useState<number>(
    RESULTS_2026[RESULTS_2026.length - 1]?.month ?? 1,
  );
  const [sortMode2026, setSortMode2026] = useState<'net' | 'gross' | 'teetime'>('net');
  const [activeId2027, setActiveId2027] = useState(completed2027[0]?.id ?? '');

  const results2026Map = useMemo(
    () => new Map(RESULTS_2026.map((r) => [r.month, r])),
    [],
  );
  const current2026 = results2026Map.get(selectedMonth2026) ?? RESULTS_2026[0];

  const sorted2026Scores = useMemo<ScoreRow2026[]>(() => {
    if (!current2026) return [];
    const list = [...current2026.scores];
    if (sortMode2026 === 'teetime') return list;
    if (sortMode2026 === 'gross') {
      return list.sort((a, b) => a.grossScore - b.grossScore || (a.netScore ?? 999) - (b.netScore ?? 999));
    }
    // Default: sort by Net score ascending (official award winners on top when tied)
    return list.sort((a, b) => {
      if (a.netScore === null && b.netScore === null) return a.grossScore - b.grossScore;
      if (a.netScore === null) return 1;
      if (b.netScore === null) return -1;
      if (a.netScore !== b.netScore) return a.netScore - b.netScore;
      if (a.award === 'net2') return -1;
      if (b.award === 'net2') return 1;
      return a.grossScore - b.grossScore;
    });
  }, [current2026, sortMode2026]);

  const sorted2026Teams = useMemo<TeamPairScore2026[]>(() => {
    if (!current2026?.teamScores) return [];
    const list = [...current2026.teamScores];
    if (sortMode2026 === 'teetime') return list;
    if (sortMode2026 === 'gross') {
      return list.sort((a, b) => a.teamGross - b.teamGross || a.teamNet - b.teamNet);
    }
    return list.sort((a, b) => a.teamNet - b.teamNet || a.teamGross - b.teamGross);
  }, [current2026, sortMode2026]);

  const formatSigned = (n: number, decimals = 0) => {
    const fixed = decimals > 0 ? n.toFixed(decimals) : String(n);
    if (n > 0) return `+${fixed}`;
    if (n === 0) return 'E';
    return fixed;
  };

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
          <h1 className="font-editorial italic font-extrabold text-3xl sm:text-4xl text-[#0e2847]">
            {lang === 'kr' ? '토너먼트 경기 결과' : 'Tournament Results'}
          </h1>
          <p className="text-sm text-[#39506a] mt-1 font-medium">
            {seasonTab === '2026'
              ? lang === 'kr'
                ? '2026 시즌 월별 개인 스트로크 플레이 공식 스코어카드 (Gross & Net) 기록입니다.'
                : '2026 Season monthly individual stroke-play official Gross & Net scorecards.'
              : lang === 'kr'
                ? '2027 시즌 4팀 리그 토너먼트 최종 스코어카드, 팀 우승 및 개인 메달리스트 기록입니다.'
                : '2027 Season 4-team league official final scorecards, team champions, and individual medalists.'}
          </p>
        </div>
      </div>

      {/* Season Year Tabs: 2026 (Individual Stroke Play) vs 2027 (4-Team League) */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-lg">
        <button
          type="button"
          onClick={() => selectSeason('2026')}
          className={`min-h-[52px] px-4 py-2.5 rounded-xl border-2 flex items-center justify-center gap-2 font-extrabold text-sm transition-all cursor-pointer ${
            seasonTab === '2026'
              ? 'bg-[#0c2340] text-white border-[#0c2340] shadow-md'
              : 'bg-white text-[#0e2847] border-[#d6ccb9] hover:border-[#0e2847]'
          }`}
        >
          <Trophy
            className={`w-4 h-4 shrink-0 ${
              seasonTab === '2026' ? 'text-[#e6c98a]' : 'text-[#9b1c22]'
            }`}
          />
          <span>{lang === 'kr' ? '2026 시즌 (개인전)' : '2026 Season (Individual)'}</span>
        </button>

        <button
          type="button"
          onClick={() => selectSeason('2027')}
          className={`min-h-[52px] px-4 py-2.5 rounded-xl border-2 flex items-center justify-center gap-2 font-extrabold text-sm transition-all cursor-pointer ${
            seasonTab === '2027'
              ? 'bg-[#9b1c22] text-white border-[#9b1c22] shadow-md'
              : 'bg-white text-[#0e2847] border-[#d6ccb9] hover:border-[#9b1c22]'
          }`}
        >
          <Award
            className={`w-4 h-4 shrink-0 ${
              seasonTab === '2027' ? 'text-[#f1d9a4]' : 'text-[#9b1c22]'
            }`}
          />
          <span>{lang === 'kr' ? '2027 시즌 (4팀 리그)' : '2027 Season (4-Team)'}</span>
        </button>
      </div>

      {/* =====================================================================
          2026 SEASON TAB: MONTHLY INDIVIDUAL STROKE PLAY (JAN – DEC)
         ===================================================================== */}
      {seasonTab === '2026' && (
        <div className="space-y-6">
          {/* 12-Month Selector Strip */}
          <div className="ocgb-card rounded-xl p-3.5">
            <div className="text-[11px] font-extrabold tracking-wider uppercase text-[#55677d] mb-2.5 px-1">
              {lang === 'kr'
                ? `2026년 월별 정기전 선택 (${RESULTS_2026.length} / 12개월 등록 완료)`
                : `Select 2026 Monthly Tournament (${RESULTS_2026.length} of 12 Months Recorded)`}
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
              {MONTHS_LIST.map((m) => {
                const hasData = results2026Map.has(m.month);
                const isSelected = selectedMonth2026 === m.month && hasData;
                return (
                  <button
                    key={m.month}
                    type="button"
                    disabled={!hasData}
                    onClick={() => hasData && setSelectedMonth2026(m.month)}
                    className={`min-h-[42px] px-2 py-1.5 rounded-lg text-xs font-extrabold transition-all flex flex-col items-center justify-center ${
                      isSelected
                        ? 'bg-[#9b1c22] text-white shadow-sm cursor-pointer'
                        : hasData
                          ? 'bg-[#0e2847] text-white hover:bg-[#193b63] cursor-pointer'
                          : 'bg-[#f4efe4] text-[#9aa8b8] border border-dashed border-[#dcd3c2] cursor-not-allowed'
                    }`}
                  >
                    <span>{lang === 'kr' ? m.kr : m.en}</span>
                    {hasData && (
                      <span className="text-[9px] font-bold opacity-85">
                        {lang === 'kr' ? '완료' : 'Final'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {current2026 && (
            <div className="ocgb-card rounded-[11px] overflow-hidden">
              {/* Tournament Header Banner */}
              <div className="bg-gradient-to-r from-[#0c2340] to-[#15365f] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.14em] text-[#e6c98a] uppercase">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'kr' ? current2026.dateLabelKr : current2026.dateLabelEn} &bull;{' '}
                      {lang === 'kr' ? current2026.formatKr : current2026.formatEn}
                    </span>
                  </div>
                  <h2 className="font-editorial italic font-bold text-2xl sm:text-3xl mt-1">
                    {lang === 'kr' ? current2026.courseKr : current2026.courseEn}
                  </h2>
                  <p className="text-xs text-white/80 mt-0.5 flex items-center gap-3 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#e6c98a]" />
                      {current2026.location}
                    </span>
                    <span>&bull; Par {current2026.par}</span>
                    <span>
                      &bull;{' '}
                      {current2026.isMatchPlay && current2026.matchPlay
                        ? lang === 'kr'
                          ? `${current2026.matchPlay.matches.length}매치 (${current2026.matchPlay.matches.reduce((s, m) => s + m.teamAPlayers.length + m.teamBPlayers.length, 0)}명 출전)`
                          : `${current2026.matchPlay.matches.length} Matches`
                        : current2026.isTeamEvent
                          ? lang === 'kr'
                            ? `${current2026.teamScores?.length ?? 0}팀 (${(current2026.teamScores?.length ?? 0) * 2}명 참가)`
                            : `${current2026.teamScores?.length ?? 0} Teams (${(current2026.teamScores?.length ?? 0) * 2} Players)`
                          : `${current2026.scores.length} ${lang === 'kr' ? '명 참가' : 'Players'}`}
                    </span>
                  </p>
                </div>
              </div>

              {/* Official Podium Winners Strip */}
              <div className="p-4 sm:p-5 bg-[#faf6ed] border-b border-[#e5decb] space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="rounded-xl bg-white border-2 border-emerald-600/40 px-4 py-3 flex items-center gap-3 shadow-xs">
                    <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-700">
                        {lang === 'kr'
                          ? current2026.awards.slot1TitleKr
                          : current2026.awards.slot1TitleEn}
                      </div>
                      <div className="text-base font-extrabold text-[#0e2847] leading-snug">
                        {current2026.awards.slot1Player}
                      </div>
                      <div className="text-xs font-bold text-[#4a6078]">
                        {current2026.awards.slot1Score}
                      </div>
                    </div>
                  </div>

                  {current2026.awards.slot2Player && (
                    <div className="rounded-xl bg-white border-2 border-amber-500/45 px-4 py-3 flex items-center gap-3 shadow-xs">
                      <div className="w-10 h-10 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0">
                        <Medal className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-700">
                          {lang === 'kr'
                            ? current2026.awards.slot2TitleKr
                            : current2026.awards.slot2TitleEn}
                        </div>
                        <div className="text-base font-extrabold text-[#0e2847] leading-snug">
                          {current2026.awards.slot2Player}
                        </div>
                        <div className="text-xs font-bold text-[#4a6078]">
                          {current2026.awards.slot2Score}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl bg-white border-2 border-[#9b1c22]/40 px-4 py-3 flex items-center gap-3 shadow-xs">
                    <div className="w-10 h-10 rounded-full bg-[#9b1c22] text-white flex items-center justify-center shrink-0">
                      <Award className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#9b1c22]">
                        {lang === 'kr'
                          ? current2026.awards.slot3TitleKr
                          : current2026.awards.slot3TitleEn}
                      </div>
                      <div className="text-base font-extrabold text-[#0e2847] leading-snug">
                        {current2026.awards.slot3Player}
                      </div>
                      <div className="text-xs font-bold text-[#4a6078]">
                        {current2026.awards.slot3Score}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Extra Special Awards (Near Pin, Surprise Award, Lucky Award, etc.) */}
                {current2026.awards.extras && current2026.awards.extras.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {current2026.awards.extras.map((ex, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#ddd3c0] text-xs font-bold text-[#0e2847]"
                      >
                        <span className="text-[#9b1c22] font-extrabold">
                          {lang === 'kr' ? ex.labelKr : ex.labelEn}:
                        </span>
                        <span>{ex.player}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Official Committee Note (e.g., Probation Rule) */}
                {(current2026.noteKr || current2026.noteEn) && (
                  <div className="rounded-lg bg-[#0c2340]/5 border border-[#0c2340]/15 px-3.5 py-2 text-xs font-semibold text-[#1e3550]">
                    * {lang === 'kr' ? current2026.noteKr : current2026.noteEn}
                  </div>
                )}
              </div>

              {/* Sort Controls Bar (Hidden for Head-to-Head Match Play) */}
              {!current2026.isMatchPlay && (
                <div className="px-5 py-3 bg-white border-b border-[#ece5d6] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-extrabold text-[#0e2847]">
                    {current2026.isTeamEvent
                      ? lang === 'kr'
                        ? '2인 1조 팀전 공식 스코어표'
                        : 'Official 2-Player Team Scorecard'
                      : lang === 'kr'
                        ? '전체 참가자 공식 스코어표'
                        : 'Official Full Field Scorecard'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        {
                          id: 'net',
                          label: current2026.isTeamEvent
                            ? lang === 'kr'
                              ? 'Team Net 순위순'
                              : 'By Team Net'
                            : lang === 'kr'
                              ? 'Net 순위순'
                              : 'Sort by Net',
                        },
                        {
                          id: 'gross',
                          label: current2026.isTeamEvent
                            ? lang === 'kr'
                              ? 'Team Gross 순위순'
                              : 'By Team Gross'
                            : lang === 'kr'
                              ? 'Gross 순위순'
                              : 'Sort by Gross',
                        },
                        { id: 'teetime', label: lang === 'kr' ? '티타임 조별' : 'By Tee Time' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSortMode2026(opt.id)}
                        className={`px-3 py-1 rounded-md text-xs font-extrabold cursor-pointer transition-colors ${
                          sortMode2026 === opt.id
                            ? 'bg-[#0c2340] text-white'
                            : 'bg-[#f6f1e6] text-[#2c435e] hover:bg-[#eae2d1]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Full Scorecard Table (Match Play vs Team Event vs Individual Stroke Play) */}
              {current2026.isMatchPlay && current2026.matchPlay ? (
                <div className="p-4 sm:p-6 space-y-5">
                  {/* Head-to-Head Scoreboard Hero */}
                  <div className="rounded-xl overflow-hidden border border-[#dcd2bf] grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-stretch bg-white">
                    <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-700 to-emerald-600 text-white flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[10px] font-extrabold tracking-widest uppercase text-emerald-100">
                          {current2026.matchPlay.winner === 'A'
                            ? lang === 'kr'
                              ? `🏆 ${current2026.matchPlay.scoreLabelKr ?? '최종 우승'}`
                              : `🏆 ${current2026.matchPlay.scoreLabelEn ?? 'CHAMPIONS'}`
                            : 'TEAM A'}
                        </div>
                        <div className="font-editorial italic font-extrabold text-2xl sm:text-3xl">
                          {current2026.matchPlay.teamAName}
                        </div>
                      </div>
                      <div className="text-4xl sm:text-5xl font-black tabular-nums">
                        {current2026.matchPlay.teamATotal}
                      </div>
                    </div>

                    <div className="px-4 py-2 bg-[#0c2340] text-[#e6c98a] font-condensed font-extrabold text-sm tracking-widest uppercase flex items-center justify-center">
                      VS
                    </div>

                    <div className="p-4 sm:p-5 bg-gradient-to-r from-[#1d5a96] to-[#144270] text-white flex items-center justify-between gap-3 sm:flex-row-reverse">
                      <div className="sm:text-right">
                        <div className="text-[10px] font-extrabold tracking-widest uppercase text-sky-200">
                          {current2026.matchPlay.winner === 'B'
                            ? lang === 'kr'
                              ? '🏆 최종 우승'
                              : '🏆 CHAMPIONS'
                            : lang === 'kr'
                              ? '준우승'
                              : 'RUNNER-UP'}
                        </div>
                        <div className="font-editorial italic font-extrabold text-2xl sm:text-3xl">
                          {current2026.matchPlay.teamBName}
                        </div>
                      </div>
                      <div className="text-4xl sm:text-5xl font-black tabular-nums">
                        {current2026.matchPlay.teamBTotal}
                      </div>
                    </div>
                  </div>

                  {/* 7-Match Pairings Table */}
                  <div className="overflow-x-auto rounded-xl border border-[#e3dac8]">
                    <table className="w-full text-left border-collapse min-w-[640px]">
                      <thead>
                        <tr className="bg-[#f8f3e8] border-b border-[#e2d9c6] text-[11px] font-extrabold tracking-wider text-[#4d6278] uppercase">
                          <th className="py-3 pl-4 w-24 text-center">
                            {lang === 'kr' ? '티타임' : 'TEE TIME'}
                          </th>
                          <th className="py-3 text-emerald-800">
                            {current2026.matchPlay.teamAName}
                          </th>
                          <th className="py-3 w-20 text-center text-emerald-800">RESULT</th>
                          <th className="py-3 w-12 text-center text-[#8a99aa]">VS</th>
                          <th className="py-3 text-[#184c82]">
                            {current2026.matchPlay.teamBName}
                          </th>
                          <th className="py-3 pr-4 w-20 text-center text-[#184c82]">RESULT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ede6d7]">
                        {current2026.matchPlay.matches.map((m, idx) => {
                          const aWon = m.teamAPoints !== null && m.teamAPoints > 0;
                          const bWon = m.teamBPoints !== null && m.teamBPoints > 0;
                          return (
                            <tr
                              key={`${m.teeTime}-${idx}`}
                              className="bg-white hover:bg-[#faf6ee]/80 transition-colors"
                            >
                              <td className="py-3.5 pl-4 text-center text-xs font-extrabold text-[#5a6f86] tabular-nums">
                                {m.teeTime}
                              </td>
                              <td
                                className={`py-3.5 px-3 ${aWon ? 'bg-emerald-50/75' : ''}`}
                              >
                                <div className="space-y-0.5">
                                  {m.teamAPlayers.map((p) => (
                                    <div
                                      key={p}
                                      className="text-sm font-bold text-[#0e2847]"
                                    >
                                      {p}
                                    </div>
                                  ))}
                                </div>
                              </td>
                              <td
                                className={`py-3.5 text-center ${aWon ? 'bg-emerald-50/75' : ''}`}
                              >
                                {aWon ? (
                                  <span className="inline-flex items-center justify-center min-w-[44px] px-2.5 py-1 rounded-md bg-emerald-600 text-white text-sm font-black tabular-nums">
                                    {m.teamAPoints}
                                  </span>
                                ) : (
                                  <span className="text-xs text-[#b5c0cc]">—</span>
                                )}
                              </td>
                              <td className="py-3.5 text-center text-[10px] font-extrabold text-[#9aa8b8]">
                                {m.halved ? (
                                  <span className="px-1.5 py-0.5 rounded bg-[#ede7da] text-[#55677d] text-[10px] font-extrabold">
                                    AS
                                  </span>
                                ) : (
                                  'VS'
                                )}
                              </td>
                              <td className={`py-3.5 px-3 ${bWon ? 'bg-sky-50/80' : ''}`}>
                                <div className="space-y-0.5">
                                  {m.teamBPlayers.map((p) => (
                                    <div
                                      key={p}
                                      className="text-sm font-bold text-[#0e2847]"
                                    >
                                      {p}
                                    </div>
                                  ))}
                                </div>
                              </td>
                              <td
                                className={`py-3.5 pr-4 text-center ${bWon ? 'bg-sky-50/80' : ''}`}
                              >
                                {bWon ? (
                                  <span className="inline-flex items-center justify-center min-w-[44px] px-2.5 py-1 rounded-md bg-[#1b5a96] text-white text-sm font-black tabular-nums">
                                    {m.teamBPoints}
                                  </span>
                                ) : (
                                  <span className="text-xs text-[#b5c0cc]">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        {current2026.matchPlay.summaryRows ? (
                          current2026.matchPlay.summaryRows.map((sr, sIdx) => (
                            <tr
                              key={sIdx}
                              className={
                                sr.isFinal
                                  ? 'bg-[#0c2340] text-white font-extrabold'
                                  : 'bg-[#f4eee0] text-[#0e2847] font-bold border-t border-[#ddd3c0]'
                              }
                            >
                              <td
                                colSpan={2}
                                className="py-3 pl-4 text-xs sm:text-sm tracking-wide"
                              >
                                {lang === 'kr' ? sr.labelKr : sr.labelEn}
                              </td>
                              <td
                                className={`py-3 text-center tabular-nums ${
                                  sr.isFinal
                                    ? 'text-lg font-black text-emerald-300'
                                    : 'text-sm font-extrabold text-emerald-700'
                                }`}
                              >
                                {sr.teamAPts}
                              </td>
                              <td
                                className={`py-3 text-center text-xs ${
                                  sr.isFinal ? 'text-white/50' : 'text-[#8a99aa]'
                                }`}
                              >
                                :
                              </td>
                              <td className="py-3 px-3 text-xs sm:text-sm">
                                {sr.isFinal ? current2026.matchPlay?.teamBName : ''}
                              </td>
                              <td
                                className={`py-3 pr-4 text-center tabular-nums ${
                                  sr.isFinal
                                    ? 'text-lg font-black text-sky-300'
                                    : 'text-sm font-extrabold text-[#1b5a96]'
                                }`}
                              >
                                {sr.teamBPts}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr className="bg-[#0c2340] text-white font-extrabold">
                            <td className="py-3.5 pl-4 text-center text-xs tracking-wider uppercase">
                              TOTAL
                            </td>
                            <td className="py-3.5 px-3 text-sm">{current2026.matchPlay.teamAName}</td>
                            <td className="py-3.5 text-center text-lg font-black text-emerald-300 tabular-nums">
                              {current2026.matchPlay.teamATotal}
                            </td>
                            <td className="py-3.5 text-center text-xs text-white/50">:</td>
                            <td className="py-3.5 px-3 text-sm">{current2026.matchPlay.teamBName}</td>
                            <td className="py-3.5 pr-4 text-center text-lg font-black text-sky-300 tabular-nums">
                              {current2026.matchPlay.teamBTotal}
                            </td>
                          </tr>
                        )}
                      </tfoot>
                    </table>
                  </div>
                </div>
              ) : current2026.isTeamEvent ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[740px]">
                    <thead>
                      <tr className="bg-[#f8f3e8] border-b border-[#e2d9c6] text-[11px] font-extrabold tracking-wider text-[#4d6278] uppercase">
                        <th className="py-3 pl-5 w-14 text-center">
                          {sortMode2026 === 'teetime' ? '#' : lang === 'kr' ? '순위' : 'RANK'}
                        </th>
                        <th className="py-3 w-20 text-center">
                          {lang === 'kr' ? '티타임' : 'TEE TIME'}
                        </th>
                        <th className="py-3">{lang === 'kr' ? '팀명' : 'TEAM NAME'}</th>
                        <th className="py-3">
                          {lang === 'kr' ? '선수 (개인 Gross / Net)' : 'PLAYERS (GROSS / NET)'}
                        </th>
                        <th className="py-3 text-center">TEAM HCP</th>
                        <th className="py-3 text-center">TEAM GROSS</th>
                        <th className="py-3 pr-5 text-right">TEAM NET</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ede6d7]">
                      {sorted2026Teams.map((tm, idx) => {
                        const is1 = tm.award === 'team1';
                        const is2 = tm.award === 'team2';
                        const is3 = tm.award === 'team3';
                        return (
                          <tr
                            key={`${tm.teeTime}-${tm.teamName}`}
                            className={`transition-colors hover:bg-[#f7f2e7]/80 ${
                              is1
                                ? 'bg-emerald-50/80'
                                : is2
                                  ? 'bg-amber-50/75'
                                  : is3
                                    ? 'bg-sky-50/65'
                                    : 'bg-white'
                            }`}
                          >
                            <td className="py-3 pl-5 text-center text-xs font-extrabold text-[#0e2847] tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="py-3 text-center text-xs font-bold text-[#5a6f86] tabular-nums">
                              {tm.teeTime}
                            </td>
                            <td className="py-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[14.5px] font-extrabold text-[#0e2847]">
                                  {tm.teamName}
                                </span>
                                {is1 && (
                                  <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold">
                                    {lang === 'kr' ? '1등' : '1ST'}
                                  </span>
                                )}
                                {is2 && (
                                  <span className="px-2 py-0.5 rounded bg-amber-500 text-white text-[10px] font-extrabold">
                                    {lang === 'kr' ? '2등' : '2ND'}
                                  </span>
                                )}
                                {is3 && (
                                  <span className="px-2 py-0.5 rounded bg-[#0e2847] text-white text-[10px] font-extrabold">
                                    {lang === 'kr' ? '3등' : '3RD'}
                                  </span>
                                )}
                                {tm.specialAward && (
                                  <span className="px-2 py-0.5 rounded bg-purple-700 text-white text-[10px] font-extrabold">
                                    {tm.specialAward}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3">
                              <div className="space-y-1 text-xs">
                                {tm.players.map((pl) => (
                                  <div
                                    key={pl.name}
                                    className="flex items-center justify-between gap-3 max-w-[280px]"
                                  >
                                    <span className="font-bold text-[#0e2847]">{pl.name}</span>
                                    <span className="text-[#4a6078] font-semibold tabular-nums">
                                      G {formatSigned(pl.grossScore)} / N{' '}
                                      {formatSigned(pl.netScore, 1)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </td>
                            <td className="py-3 text-center text-xs font-bold text-[#4e647b] tabular-nums">
                              {tm.teamHcp.toFixed(1)}
                            </td>
                            <td className="py-3 text-center text-sm font-extrabold text-[#0e2847] tabular-nums">
                              {formatSigned(tm.teamGross)}
                            </td>
                            <td className="py-3 pr-5 text-right">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded text-sm font-extrabold tabular-nums ${
                                  is1
                                    ? 'bg-emerald-600 text-white'
                                    : is2
                                      ? 'bg-amber-500 text-white'
                                      : is3
                                        ? 'bg-[#0e2847] text-white'
                                        : tm.teamNet < 0
                                          ? 'text-emerald-700'
                                          : 'text-[#0e2847]'
                                }`}
                              >
                                {formatSigned(tm.teamNet, 1)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[640px]">
                    <thead>
                      <tr className="bg-[#f8f3e8] border-b border-[#e2d9c6] text-[11px] font-extrabold tracking-wider text-[#4d6278] uppercase">
                        <th className="py-3 pl-5 w-14 text-center">
                          {sortMode2026 === 'teetime' ? '#' : lang === 'kr' ? '순위' : 'RANK'}
                        </th>
                        <th className="py-3 w-24 text-center">
                          {lang === 'kr' ? '티타임' : 'TEE TIME'}
                        </th>
                        <th className="py-3">{lang === 'kr' ? '선수명' : 'PLAYER'}</th>
                        <th className="py-3 text-center">
                          {lang === 'kr' ? 'GROSS (오버파)' : 'GROSS (+/-)'}
                        </th>
                        <th className="py-3 text-center">HCP INDEX</th>
                        <th className="py-3 text-center">COURSE HCP</th>
                        <th className="py-3 pr-5 text-right">NET SCORE</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ede6d7]">
                      {sorted2026Scores.map((row, idx) => {
                        const isNet1 = row.award === 'net1';
                        const isNet2 = row.award === 'net2';
                        const isGross1 = row.award === 'gross1';
                        return (
                          <tr
                            key={`${row.teeTime}-${row.player}`}
                            className={`transition-colors hover:bg-[#f7f2e7]/80 ${
                              isNet1
                                ? 'bg-emerald-50/75'
                                : isNet2
                                  ? 'bg-amber-50/75'
                                  : isGross1
                                    ? 'bg-rose-50/55'
                                    : 'bg-white'
                            }`}
                          >
                            <td className="py-3 pl-5 text-center text-xs font-extrabold text-[#0e2847] tabular-nums">
                              {sortMode2026 === 'net' && row.netScore === null ? '—' : idx + 1}
                            </td>
                            <td className="py-3 text-center text-xs font-bold text-[#5a6f86] tabular-nums whitespace-nowrap">
                              {row.teeTime}
                            </td>
                            <td className="py-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[14.5px] font-bold text-[#0e2847]">
                                  {row.player}
                                </span>
                                {row.star && (
                                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                                )}
                                {isNet1 && (
                                  <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold">
                                    {lang === 'kr' ? 'Net 1위' : 'NET 1ST'}
                                  </span>
                                )}
                                {isNet2 && (
                                  <span className="px-2 py-0.5 rounded bg-amber-500 text-white text-[10px] font-extrabold">
                                    {lang === 'kr' ? 'Net 2위' : 'NET 2ND'}
                                  </span>
                                )}
                                {isGross1 && (
                                  <span className="px-2 py-0.5 rounded bg-[#9b1c22] text-white text-[10px] font-extrabold">
                                    {lang === 'kr' ? 'Gross 1위' : 'GROSS 1ST'}
                                  </span>
                                )}
                                {row.specialAward && (
                                  <span className="px-2 py-0.5 rounded bg-purple-700 text-white text-[10px] font-extrabold">
                                    {row.specialAward}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 text-center">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded text-sm font-extrabold tabular-nums ${
                                  isGross1 ? 'bg-[#9b1c22] text-white' : 'text-[#0e2847]'
                                }`}
                              >
                                {formatSigned(row.grossScore)}
                              </span>
                            </td>
                            <td className="py-3 text-center text-xs font-semibold text-[#4e647b] tabular-nums">
                              {row.hcpIndex === null ? (
                                <span className="px-2 py-0.5 rounded bg-[#ede7da] text-[#6d7f93] text-[10px] font-extrabold">
                                  NH
                                </span>
                              ) : (
                                row.hcpIndex.toFixed(1)
                              )}
                            </td>
                            <td className="py-3 text-center text-xs font-bold text-[#2b425c] tabular-nums">
                              {row.courseHcp === null ? 'NH' : row.courseHcp.toFixed(1)}
                            </td>
                            <td className="py-3 pr-5 text-right">
                              {row.netScore === null ? (
                                <span className="text-xs font-bold text-[#8b9aab]">NH</span>
                              ) : (
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded text-sm font-extrabold tabular-nums ${
                                    isNet1
                                      ? 'bg-emerald-600 text-white'
                                      : isNet2
                                        ? 'bg-amber-500 text-white'
                                        : row.netScore < 0
                                          ? 'text-emerald-700'
                                          : 'text-[#0e2847]'
                                  }`}
                                >
                                  {formatSigned(row.netScore, 1)}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          2027 SEASON TAB: 4-TEAM GUARDIAN CUP LEAGUE RESULTS
         ===================================================================== */}
      {seasonTab === '2027' && (
        <div className="space-y-5">
          {completed2027.length === 0 ? (
            <div className="ocgb-card rounded-xl p-10 text-center">
              <Trophy className="w-10 h-10 text-[#b48a3e] mx-auto mb-3" />
              <h3 className="font-editorial italic font-bold text-2xl text-[#0e2847]">
                {lang === 'kr'
                  ? '2027 시즌 개막전 준비 중 (1월 16일 · Talega)'
                  : '2027 Season Opener Coming Up (Jan 16 · Talega)'}
              </h3>
              <p className="mt-2 text-sm text-[#4c627a] max-w-md mx-auto">
                {lang === 'kr'
                  ? '2027년 1월 16일 탈레가 개막전이 종료되면 4팀 리그 경기 결과와 스코어카드가 이곳에 업데이트됩니다.'
                  : 'Official 4-team league scorecards and champions will be posted here after the Jan 16, 2027 Talega Season Opener.'}
              </p>
            </div>
          ) : (
            completed2027.map((t) => {
              const champTeam = t.teamChampionId ? teamMap.get(t.teamChampionId) : null;
              const isOpen = activeId2027 === t.id;
              return (
                <div key={t.id} className="ocgb-card rounded-[9px] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setActiveId2027(isOpen ? '' : t.id)}
                    className="w-full text-left bg-gradient-to-r from-[#0c2340] to-[#133259] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-4 cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.14em] text-[#e6c98a] uppercase">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>
                          #{t.number} &bull; {lang === 'kr' ? t.fullDateKr : t.fullDate}
                        </span>
                      </div>
                      <h2 className="font-editorial italic font-bold text-2xl mt-0.5">
                        {lang === 'kr' ? t.nameKr : t.name}
                      </h2>
                      <p className="text-xs text-white/75 mt-0.5">
                        {t.course} &middot; {t.location} (Par {t.par})
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      {champTeam && (
                        <div className="flex items-center gap-2 bg-white/10 rounded-md px-3 py-1.5">
                          <img
                            src={champTeam.emblem}
                            alt={champTeam.name}
                            className="w-7 h-7 object-contain bg-white rounded-full p-0.5"
                          />
                          <div>
                            <div className="text-[9.5px] uppercase tracking-wider text-white/70 font-bold">
                              {lang === 'kr' ? '팀 우승' : 'Team Champion'}
                            </div>
                            <div className="text-xs font-extrabold">
                              {lang === 'kr' ? champTeam.koreanName : champTeam.name}
                            </div>
                          </div>
                        </div>
                      )}
                      {t.individualChampion && (
                        <div className="flex items-center gap-2 bg-white/10 rounded-md px-3 py-1.5">
                          <Award className="w-5 h-5 text-[#e6c98a]" />
                          <div>
                            <div className="text-[9.5px] uppercase tracking-wider text-white/70 font-bold">
                              {lang === 'kr' ? '개인 우승' : 'Medalist'}
                            </div>
                            <div className="text-xs font-extrabold">
                              {t.individualChampion.name} ({formatToPar(t.individualChampion.toPar)})
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-7">
                        <h3 className="font-condensed font-bold text-base tracking-[0.07em] uppercase text-[#0e2847] mb-3 flex items-center gap-2">
                          <Trophy className="w-4 h-4 text-[#9b1c22]" />
                          {lang === 'kr' ? '상위 성적' : 'Top Individual Finishers'}
                        </h3>
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-[#e5decb] text-[10.5px] font-bold tracking-wider text-[#55677d] uppercase">
                              <th className="py-2 w-10">POS</th>
                              <th className="py-2">{lang === 'kr' ? '선수' : 'PLAYER'}</th>
                              <th className="py-2">{lang === 'kr' ? '팀' : 'TEAM'}</th>
                              <th className="py-2 text-center">{lang === 'kr' ? '타수' : 'SCORE'}</th>
                              <th className="py-2 text-right">{lang === 'kr' ? '파 대비' : 'TO PAR'}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#ede6d7]">
                            {t.topScores.map((row) => {
                              const team = teamMap.get(row.teamId);
                              return (
                                <tr key={`${t.id}-${row.player}`}>
                                  <td className="py-2.5 text-xs font-extrabold text-[#0e2847]">
                                    {row.rank}
                                  </td>
                                  <td className="py-2.5 text-sm font-bold text-[#0e2847]">
                                    {row.player}
                                  </td>
                                  <td className="py-2.5">
                                    {team && (
                                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#384e68]">
                                        <img
                                          src={team.emblem}
                                          alt=""
                                          className="w-5 h-5 object-contain"
                                        />
                                        {lang === 'kr' ? team.koreanName : team.name}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 text-center text-sm font-bold text-[#0e2847]">
                                    {row.score}
                                  </td>
                                  <td className="py-2.5 text-right text-sm font-extrabold text-[#9b1c22]">
                                    {formatToPar(row.toPar)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="lg:col-span-5 bg-[#faf7ef] border border-[#e5decb] rounded-lg p-4">
                        <h3 className="font-condensed font-bold text-base tracking-[0.07em] uppercase text-[#0e2847] mb-2.5">
                          {lang === 'kr' ? '대회 하이라이트' : 'Tournament Recap & Highlights'}
                        </h3>
                        <ul className="space-y-2 text-sm text-[#2d435e]">
                          {t.highlights.map((h, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#9b1c22] shrink-0" />
                              <span>{h}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
