import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  Trophy,
  Users,
} from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { formatToPar, type Team, type Tournament } from '../types/api';

interface SchedulePageProps {
  lang: Lang;
  teams: Team[];
  tournaments: Tournament[];
  onOpenTournament: (tournament: Tournament) => void;
}

export const SchedulePage: React.FC<SchedulePageProps> = ({
  lang,
  teams,
  tournaments,
  onOpenTournament,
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
              ? '오렌지카운티 및 남가주 명문 해안 코스 8개 정기 투어 일정입니다.'
              : '8 premier Orange County & Southern California coastal tournament stops.'}
          </p>
        </div>
        <div className="ribbon-skew-right bg-[#0e2847] text-white px-5 py-1.5 text-xs font-extrabold tracking-[0.12em] uppercase">
          JAN &ndash; JUL 2027
        </div>
      </div>

      <div className="space-y-4">
        {tournaments
          .filter((t) => t.number > 0)
          .map((t) => {
          const isUpcoming = t.status === 'upcoming';
          const isCompleted = t.status === 'completed';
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
                    {isCompleted && (
                      <span className="px-2 py-0.5 rounded bg-[#0e2847]/10 text-[#0e2847] text-[10px] font-extrabold tracking-wider uppercase">
                        {lang === 'kr' ? '종료' : 'COMPLETED'}
                      </span>
                    )}
                    {t.isRegistered && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-extrabold tracking-wider uppercase">
                        <CheckCircle2 className="w-3 h-3" />
                        {lang === 'kr' ? '참가 신청 완료' : 'RSVP CONFIRMED'}
                      </span>
                    )}
                    {!isCompleted && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#475d75]">
                        <Users className="w-3.5 h-3.5 text-[#0e2847]" />
                        {t.rsvpCount} {lang === 'kr' ? '명 신청 중' : 'attending'}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-1.5 font-editorial italic font-bold text-2xl text-[#0e2847]">
                    {lang === 'kr' ? t.nameKr : t.name}
                  </h2>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[#3f556e]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#9b1c22]" />
                      {t.course} ({t.location})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Flag className="w-3.5 h-3.5 text-[#0e2847]" />
                      Par {t.par} &bull; {t.yardage}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#0e2847]" />
                      {t.teeTime}
                    </span>
                  </div>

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
                          ? '상세 보기 & 참가 신청'
                          : 'View Details & RSVP'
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
}

export const ResultsPage: React.FC<ResultsPageProps> = ({ lang, teams, tournaments }) => {
  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const completed = useMemo(
    () => [...tournaments.filter((t) => t.status === 'completed')].reverse(),
    [tournaments],
  );
  const [activeId, setActiveId] = useState(completed[0]?.id ?? 't4-coto-de-caza');

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      <div className="mb-6">
        <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
        <h1 className="font-editorial italic font-extrabold text-3xl sm:text-4xl text-[#0e2847]">
          {lang === 'kr' ? '2027 토너먼트 경기 결과' : '2027 Tournament Results'}
        </h1>
        <p className="text-sm text-[#39506a] mt-1 font-medium">
          {lang === 'kr'
            ? '완료된 정규 토너먼트의 최종 스코어카드, 팀 우승 및 개인 메달리스트 기록입니다.'
            : 'Official final scorecards, team champions, and individual medalists across Orange County.'}
        </p>
      </div>

      <div className="space-y-5">
        {completed.map((t) => {
          const champTeam = t.teamChampionId ? teamMap.get(t.teamChampionId) : null;
          const isOpen = activeId === t.id;
          return (
            <div key={t.id} className="ocgb-card rounded-[9px] overflow-hidden">
              <button
                type="button"
                onClick={() => setActiveId(isOpen ? '' : t.id)}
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
        })}
      </div>
    </div>
  );
};
