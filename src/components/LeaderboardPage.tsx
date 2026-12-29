import React, { useEffect, useMemo, useState } from 'react';
import { Flag, Search, Trophy } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { formatToPar, type Member, type Team, type TeamId } from '../types/api';

interface LeaderboardPageProps {
  lang: Lang;
  teams: Team[];
  members: Member[];
  divisionView?: 'both' | 'gross' | 'net';
  onChangeDivisionView?: (view: 'both' | 'gross' | 'net') => void;
  onSelectTeam: (teamId: TeamId) => void;
  onSelectMember: (member: Member) => void;
}

export const LeaderboardPage: React.FC<LeaderboardPageProps> = ({
  lang,
  teams,
  members,
  divisionView: divisionViewProp = 'both',
  onChangeDivisionView,
  onSelectTeam,
  onSelectMember,
}) => {
  const [selectedTeam, setSelectedTeam] = useState<TeamId | 'all'>('all');
  const [divisionView, setDivisionView] = useState<'both' | 'gross' | 'net'>(divisionViewProp);

  useEffect(() => {
    setDivisionView(divisionViewProp);
  }, [divisionViewProp]);

  const selectDivision = (next: 'both' | 'gross' | 'net') => {
    setDivisionView(next);
    onChangeDivisionView?.(next);
  };
  const [query, setQuery] = useState('');
  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);

  const filteredPlayers = useMemo(() => {
    return members.filter((p) => {
      const matchesTeam = selectedTeam === 'all' || p.teamId === selectedTeam;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.koreanName.toLowerCase().includes(q);
      return matchesTeam && matchesQuery;
    });
  }, [members, selectedTeam, query]);

  const grossStandings = useMemo(() => {
    return [...filteredPlayers].sort((a, b) => {
      if ((a.rounds > 0) !== (b.rounds > 0)) return a.rounds > 0 ? -1 : 1;
      if (a.rounds > 0 && b.rounds > 0 && a.toPar !== b.toPar) return a.toPar - b.toPar;
      return a.handicap - b.handicap || a.name.localeCompare(b.name);
    });
  }, [filteredPlayers]);

  const netStandings = useMemo(() => {
    return [...filteredPlayers].sort((a, b) => {
      if ((a.rounds > 0) !== (b.rounds > 0)) return a.rounds > 0 ? -1 : 1;
      if (a.rounds > 0 && b.rounds > 0) {
        const aNet = a.toPar - a.handicap * a.rounds;
        const bNet = b.toPar - b.handicap * b.rounds;
        if (aNet !== bNet) return aNet - bNet;
      }
      return a.handicap - b.handicap || a.name.localeCompare(b.name);
    });
  }, [filteredPlayers]);

  const formatSignedDecimal = (v: number) => {
    const rounded = Number(v.toFixed(1));
    if (rounded === 0) return 'E';
    return rounded > 0 ? `+${rounded}` : `${rounded}`;
  };

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
          <h1 className="font-editorial italic font-extrabold text-3xl sm:text-4xl text-[#0e2847]">
            {lang === 'kr' ? '2027 시즌 공식 순위표' : '2027 Season Leaderboard'}
          </h1>
          <p className="text-sm text-[#39506a] mt-1 font-medium">
            {lang === 'kr'
              ? `정규 시즌 팀 승점 및 전체 ${members.length}명 회원 Gross · Net 개인 순위입니다. 선수를 클릭하면 WITB 장비를 볼 수 있습니다.`
              : `Official regular season team points & ${members.length}-member Gross & Net individual standings. Click any golfer to inspect their WITB.`}
          </p>
        </div>

        <div className="ribbon-skew-right bg-[#9b1c22] text-white px-5 py-1.5 text-xs font-extrabold tracking-[0.12em] uppercase">
          {lang === 'kr' ? '2027 시즌' : '2027 SEASON'}
        </div>
      </div>

      {/* Team Standings Full Card */}
      <div className="ocgb-card rounded-[8px] overflow-hidden mb-7">
        <div className="bg-gradient-to-r from-[#0c2340] to-[#133259] text-white px-5 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#e2c685]" />
            <h2 className="font-condensed font-bold text-lg tracking-[0.07em] uppercase">
              {lang === 'kr' ? '팀 순위 — 사신수 컵 레이스' : 'TEAM STANDINGS — GUARDIAN CUP RACE'}
            </h2>
          </div>
          <span className="text-[11px] font-semibold tracking-wider text-white/75 uppercase">
            {lang === 'kr' ? '승 2점 · 무 1점' : '2 PTS WIN • 1 PT TIE'}
          </span>
        </div>

        <div className="overflow-x-auto px-4 py-2">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-[#e5decb] text-[11px] font-bold tracking-[0.08em] text-[#55677d] uppercase">
                <th className="py-2.5 pl-2 w-12">{lang === 'kr' ? '순위' : 'RANK'}</th>
                <th className="py-2.5">{lang === 'kr' ? '팀명' : 'TEAM'}</th>
                <th className="py-2.5">{lang === 'kr' ? '주장' : 'CAPTAIN'}</th>
                <th className="py-2.5 text-center">{lang === 'kr' ? '승' : 'W'}</th>
                <th className="py-2.5 text-center">{lang === 'kr' ? '패' : 'L'}</th>
                <th className="py-2.5 text-center">{lang === 'kr' ? '무' : 'T'}</th>
                <th className="py-2.5 text-center">{lang === 'kr' ? '승률' : 'WIN %'}</th>
                <th className="py-2.5 pr-2 text-right">{lang === 'kr' ? '승점' : 'POINTS'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ede6d7]">
              {teams.map((team) => {
                const games = Math.max(1, team.wins + team.losses + team.ties);
                const winPct = ((team.wins / games) * 100).toFixed(0);
                return (
                  <tr
                    key={team.id}
                    onClick={() => onSelectTeam(team.id)}
                    className="hover:bg-[#f4eee0]/80 transition-colors cursor-pointer"
                  >
                    <td className="py-3 pl-2">
                      {team.rank === 1 && team.points > 0 ? (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-[4px] bg-[#9b1c22] text-white text-xs font-extrabold">
                          {team.rank}
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-6 text-sm font-bold text-[#0e2847]">
                          {team.rank}
                        </span>
                      )}
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={team.emblem}
                          alt={team.name}
                          className="w-9 h-9 object-contain"
                        />
                        <div>
                          <div className="font-bold text-[#0e2847] text-sm">{team.name}</div>
                          <div className="font-kr text-xs font-semibold text-[#55677d]">
                            {team.koreanName} ({team.hanja}) &middot; {team.memberCount}
                            {lang === 'kr' ? '명' : ' players'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-sm font-semibold text-[#2a405a]">{team.captain}</td>
                    <td className="py-3 text-center text-sm font-bold text-[#0e2847]">{team.wins}</td>
                    <td className="py-3 text-center text-sm font-semibold text-[#475d75]">{team.losses}</td>
                    <td className="py-3 text-center text-sm font-semibold text-[#475d75]">{team.ties}</td>
                    <td className="py-3 text-center text-xs font-bold text-[#35506d]">{winPct}%</td>
                    <td
                      className={`py-3 pr-2 text-right text-lg font-extrabold ${
                        team.rank === 1 && team.points > 0 ? 'text-[#9b1c22]' : 'text-[#0e2847]'
                      }`}
                    >
                      {team.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Standings Controls (Division Filter + Team Filter + Search) */}
      <div className="ocgb-card rounded-[8px] overflow-hidden mb-6">
        <div className="bg-gradient-to-r from-[#0c2340] to-[#133259] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-[#e2c685]" />
            <h2 className="font-condensed font-bold text-lg tracking-[0.07em] uppercase">
              {lang === 'kr'
                ? `개인 순위 — GROSS & NET (전체 ${members.length}명)`
                : `INDIVIDUAL STANDINGS — GROSS & NET (${members.length} GOLFERS)`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center rounded-md bg-white/10 p-0.5">
              {(
                [
                  { id: 'both', label: lang === 'kr' ? '전체 (Gross+Net)' : 'Both' },
                  { id: 'gross', label: 'Gross' },
                  { id: 'net', label: 'Net' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => selectDivision(opt.id)}
                  className={`px-3 py-1 rounded text-xs font-extrabold transition-colors cursor-pointer ${
                    divisionView === opt.id
                      ? opt.id === 'net'
                        ? 'bg-[#1b6b4a] text-white'
                        : 'bg-[#9b1c22] text-white'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'kr' ? '선수 이름 검색...' : 'Search golfer...'}
                className="pl-9 pr-3 py-1.5 rounded bg-white/10 border border-white/20 text-sm text-white placeholder:text-white/60 focus:outline-none focus:bg-white/15"
              />
            </div>
          </div>
        </div>

        {/* Team Filter Pills */}
        <div className="px-4 py-3 bg-[#fbf8f0] flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedTeam('all')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              selectedTeam === 'all'
                ? 'bg-[#0e2847] text-white'
                : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
            }`}
          >
            {lang === 'kr' ? `전체 (${members.length}명)` : `All Teams (${members.length})`}
          </button>
          {teams.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTeam(t.id)}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                selectedTeam === t.id
                  ? 'text-white'
                  : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
              }`}
              style={selectedTeam === t.id ? { backgroundColor: t.pillBg } : undefined}
            >
              <img src={t.emblem} alt="" className="w-4 h-4 object-contain" />
              <span>{lang === 'kr' ? t.koreanName : t.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 1: GROSS INDIVIDUAL STANDINGS */}
      {(divisionView === 'both' || divisionView === 'gross') && (
        <div className="ocgb-card rounded-[8px] overflow-hidden mb-7">
          <div className="bg-gradient-to-r from-[#7a161b] to-[#9b1c22] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#f5dda4]" />
              <h3 className="font-condensed font-bold text-lg tracking-[0.07em] uppercase">
                {lang === 'kr'
                  ? `GROSS 개인 순위 (${grossStandings.length}명)`
                  : `GROSS INDIVIDUAL STANDINGS (${grossStandings.length})`}
              </h3>
            </div>
            <span className="text-[11px] font-bold tracking-wider text-white/85 uppercase">
              {lang === 'kr' ? '핸디캡 미적용 · 실제 타수 기준' : 'SCRATCH • ACTUAL GROSS SCORE'}
            </span>
          </div>

          <div className="overflow-x-auto px-4 py-2">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#e5decb] text-[11px] font-bold tracking-[0.07em] text-[#55677d] uppercase">
                  <th className="py-2.5 pl-2 w-12">{lang === 'kr' ? '순위' : 'POS'}</th>
                  <th className="py-2.5">{lang === 'kr' ? '선수' : 'PLAYER'}</th>
                  <th className="py-2.5">{lang === 'kr' ? '팀' : 'TEAM'}</th>
                  <th className="py-2.5 text-center">R1</th>
                  <th className="py-2.5 text-center">R2</th>
                  <th className="py-2.5 text-center">R3</th>
                  <th className="py-2.5 text-center">R4</th>
                  <th className="py-2.5 text-center">HCP</th>
                  <th className="py-2.5 text-center">{lang === 'kr' ? '그로스 합계' : 'GROSS'}</th>
                  <th className="py-2.5 pr-2 text-right">{lang === 'kr' ? '파 대비' : 'TO PAR'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ede6d7]">
                {grossStandings.map((player, index) => {
                  const team = player.teamId ? teamMap.get(player.teamId) : undefined;
                  const pos = index + 1;
                  return (
                    <tr
                      key={`gross-${player.id}`}
                      onClick={() => onSelectMember(player)}
                      className="hover:bg-[#f4eee0]/80 transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 pl-2">
                        {pos === 1 && player.rounds > 0 ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-[4px] bg-[#9b1c22] text-white text-xs font-extrabold">
                            {pos}
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-6 text-sm font-bold text-[#0e2847]">
                            {pos}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={player.profilePhoto}
                            alt={player.name}
                            className="w-8 h-8 rounded-full object-cover border border-[#d6ccb9] shrink-0"
                          />
                          <div className="font-bold text-sm text-[#0e2847]">{player.name}</div>
                        </div>
                      </td>
                      <td className="py-2.5">
                        {team ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#233b56]">
                            <img src={team.emblem} alt="" className="w-5 h-5 object-contain" />
                            <span>{lang === 'kr' ? team.koreanName : team.name}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#f5efe2] text-[#7a5b20] text-[11px] font-bold">
                            {lang === 'kr' ? '팀 미정' : 'Team TBD'}
                          </span>
                        )}
                      </td>
                      {[0, 1, 2, 3].map((idx) => {
                        const s = player.roundScores[idx];
                        return (
                          <td
                            key={idx}
                            className={`py-2.5 text-center text-xs font-semibold tabular-nums ${
                              s && s <= 68 ? 'text-[#9b1c22] font-bold' : 'text-[#394f68]'
                            }`}
                          >
                            {s ?? '—'}
                          </td>
                        );
                      })}
                      <td className="py-2.5 text-center text-xs font-semibold text-[#475e78] tabular-nums">
                        {player.handicap.toFixed(1)}
                      </td>
                      <td className="py-2.5 text-center text-sm font-extrabold text-[#0e2847] tabular-nums">
                        {player.total}
                      </td>
                      <td
                        className={`py-2.5 pr-2 text-right text-sm font-extrabold tabular-nums ${
                          player.rounds > 0 && player.toPar < 0
                            ? 'text-[#9b1c22]'
                            : 'text-[#0e2847]'
                        }`}
                      >
                        {player.rounds > 0 ? formatToPar(player.toPar) : '0'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 2: NET INDIVIDUAL STANDINGS */}
      {(divisionView === 'both' || divisionView === 'net') && (
        <div className="ocgb-card rounded-[8px] overflow-hidden">
          <div className="bg-gradient-to-r from-[#124d36] to-[#1b6b4a] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-[#f5dda4]" />
              <h3 className="font-condensed font-bold text-lg tracking-[0.07em] uppercase">
                {lang === 'kr'
                  ? `NET 개인 순위 (${netStandings.length}명)`
                  : `NET INDIVIDUAL STANDINGS (${netStandings.length})`}
              </h3>
            </div>
            <span className="text-[11px] font-bold tracking-wider text-white/85 uppercase">
              {lang === 'kr' ? 'GHIN 핸디캡 적용 · 넷 스코어 기준' : 'HANDICAP ADJUSTED • NET SCORE'}
            </span>
          </div>

          <div className="overflow-x-auto px-4 py-2">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#e5decb] text-[11px] font-bold tracking-[0.07em] text-[#55677d] uppercase">
                  <th className="py-2.5 pl-2 w-12">{lang === 'kr' ? '순위' : 'POS'}</th>
                  <th className="py-2.5">{lang === 'kr' ? '선수' : 'PLAYER'}</th>
                  <th className="py-2.5">{lang === 'kr' ? '팀' : 'TEAM'}</th>
                  <th className="py-2.5 text-center">R1</th>
                  <th className="py-2.5 text-center">R2</th>
                  <th className="py-2.5 text-center">R3</th>
                  <th className="py-2.5 text-center">R4</th>
                  <th className="py-2.5 text-center">HCP</th>
                  <th className="py-2.5 text-center">{lang === 'kr' ? '넷 합계' : 'NET'}</th>
                  <th className="py-2.5 pr-2 text-right">{lang === 'kr' ? '넷 파 대비' : 'NET TO PAR'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ede6d7]">
                {netStandings.map((player, index) => {
                  const team = player.teamId ? teamMap.get(player.teamId) : undefined;
                  const pos = index + 1;
                  const netTotal =
                    player.rounds > 0
                      ? Number((player.total - player.handicap * player.rounds).toFixed(1))
                      : 0;
                  const netToPar =
                    player.rounds > 0
                      ? Number((player.toPar - player.handicap * player.rounds).toFixed(1))
                      : 0;
                  return (
                    <tr
                      key={`net-${player.id}`}
                      onClick={() => onSelectMember(player)}
                      className="hover:bg-[#f4eee0]/80 transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 pl-2">
                        {pos === 1 && player.rounds > 0 ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-[4px] bg-[#1b6b4a] text-white text-xs font-extrabold">
                            {pos}
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-6 text-sm font-bold text-[#0e2847]">
                            {pos}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={player.profilePhoto}
                            alt={player.name}
                            className="w-8 h-8 rounded-full object-cover border border-[#d6ccb9] shrink-0"
                          />
                          <div className="font-bold text-sm text-[#0e2847]">{player.name}</div>
                        </div>
                      </td>
                      <td className="py-2.5">
                        {team ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#233b56]">
                            <img src={team.emblem} alt="" className="w-5 h-5 object-contain" />
                            <span>{lang === 'kr' ? team.koreanName : team.name}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#f5efe2] text-[#7a5b20] text-[11px] font-bold">
                            {lang === 'kr' ? '팀 미정' : 'Team TBD'}
                          </span>
                        )}
                      </td>
                      {[0, 1, 2, 3].map((idx) => {
                        const s = player.roundScores[idx];
                        const netRound =
                          s !== undefined ? Number((s - player.handicap).toFixed(1)) : undefined;
                        return (
                          <td
                            key={idx}
                            className={`py-2.5 text-center text-xs font-semibold tabular-nums ${
                              netRound !== undefined && netRound <= 70
                                ? 'text-[#1b6b4a] font-bold'
                                : 'text-[#394f68]'
                            }`}
                          >
                            {netRound ?? '—'}
                          </td>
                        );
                      })}
                      <td className="py-2.5 text-center text-xs font-semibold text-[#475e78] tabular-nums">
                        {player.handicap.toFixed(1)}
                      </td>
                      <td className="py-2.5 text-center text-sm font-extrabold text-[#0e2847] tabular-nums">
                        {netTotal}
                      </td>
                      <td
                        className={`py-2.5 pr-2 text-right text-sm font-extrabold tabular-nums ${
                          player.rounds > 0 && netToPar < 0 ? 'text-[#1b6b4a]' : 'text-[#0e2847]'
                        }`}
                      >
                        {player.rounds > 0 ? formatSignedDecimal(netToPar) : '0'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
