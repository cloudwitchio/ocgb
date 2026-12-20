import React, { useMemo, useState } from 'react';
import { Award, Crown, Dices, MapPin, RotateCcw, Shield, Users } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { formatToPar, type Member, type Team, type TeamId } from '../types/api';
import {
  CaptainDrawModal,
  isOfficialCaptainCandidate,
  OFFICIAL_CAPTAIN_NAMES,
} from './CaptainDrawModal';
import { TeamCardCloudWatermark } from './KoreanAccents';

interface TeamsPageProps {
  lang: Lang;
  teams: Team[];
  members: Member[];
  selectedTeamId: TeamId;
  onSelectTeam: (teamId: TeamId) => void;
  onSelectMember: (member: Member) => void;
  onNotify?: (msg: string) => void;
}

export const TeamsPage: React.FC<TeamsPageProps> = ({
  lang,
  teams,
  members,
  selectedTeamId,
  onSelectTeam,
  onSelectMember,
  onNotify,
}) => {
  const [drawOpen, setDrawOpen] = useState(false);
  const [drawnCaptains, setDrawnCaptains] = useState<Partial<Record<TeamId, Member>>>({});

  const activeTeam = teams.find((t) => t.id === selectedTeamId) ?? teams[0];
  if (!activeTeam) return null;

  const officialCaptainByTeam = useMemo(() => {
    const map: Partial<Record<TeamId, Member>> = {};
    for (const t of teams) {
      const cap =
        members.find(
          (m) =>
            m.teamId === t.id &&
            m.name.trim().toLowerCase() === t.captain.trim().toLowerCase(),
        ) ??
        members.find((m) => m.teamId === t.id && m.role === 'captain');
      if (cap) map[t.id] = cap;
    }
    return map;
  }, [teams, members]);

  const captainNominees = useMemo(() => {
    // Show the 4 official captains in team order (White Tigers -> Blue Dragons -> Red Phoenix -> Black Tortoises)
    const ordered = teams
      .map((t) => officialCaptainByTeam[t.id])
      .filter((m): m is Member => Boolean(m));
    if (ordered.length === 4) return ordered;
    return OFFICIAL_CAPTAIN_NAMES.map((n) =>
      members.find((m) => m.name.trim().toLowerCase() === n.toLowerCase()),
    ).filter((m): m is Member => Boolean(m));
  }, [teams, officialCaptainByTeam, members]);

  const hasLiveDraw = Object.keys(drawnCaptains).length > 0;
  const assignedCaptain = hasLiveDraw
    ? (drawnCaptains[activeTeam.id] ?? null)
    : (officialCaptainByTeam[activeTeam.id] ?? null);

  // Place the team's Captain at the very top, followed by the remaining 11 team members sorted by GHIN Index ascending
  const roster = useMemo(() => {
    const base = members
      .filter((p) => {
        if (p.teamId !== activeTeam.id) return false;
        if (assignedCaptain && p.id === assignedCaptain.id) return false;
        if (hasLiveDraw && isOfficialCaptainCandidate(p.name)) return false;
        return true;
      })
      .sort((a, b) => a.handicap - b.handicap || a.name.localeCompare(b.name));
    return assignedCaptain ? [assignedCaptain, ...base] : base;
  }, [members, activeTeam.id, assignedCaptain, hasLiveDraw]);

  const isCaptain = (p: Member) => Boolean(assignedCaptain && p.id === assignedCaptain.id);

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
          <h1 className="font-editorial italic font-extrabold text-3xl sm:text-4xl text-[#0e2847]">
            {lang === 'kr' ? '사신수 4개 팀 소개' : 'The Four Guardian Teams'}
          </h1>
          <p className="text-sm text-[#39506a] mt-1 font-medium">
            {lang === 'kr'
              ? '한국 전통 사신수(백호·청룡·주작·현무)를 상징하는 OCGB 4개 팀과 소속 로스터입니다.'
              : 'Inspired by 사신수 (Four Guardian Beasts of Korean Tradition) — Baekho, Cheongnyong, Jujak, and Hyeonmu.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDrawOpen(true)}
          className="min-h-[46px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#9b1c22] to-[#b5242b] hover:from-[#82151a] hover:to-[#9b1c22] text-white text-xs sm:text-sm font-extrabold shadow-md transition-all active:scale-[0.98] cursor-pointer"
        >
          <Dices className="w-4 h-4 text-[#f5dda4]" />
          <span>
            {lang === 'kr' ? '4팀 캡틴 랜덤 추첨 이벤트' : 'Random Captain Draw Event'}
          </span>
        </button>
      </div>

      {/* 4 Official 2027 Team Captains Strip */}
      <div className="mb-6 ocgb-card rounded-[11px] p-4 bg-gradient-to-r from-[#fffaf2] to-[#fbf6ea] border border-[#e3d7be]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Crown className="w-4 h-4 text-[#9b1c22]" />
            <span className="text-xs sm:text-sm font-extrabold text-[#0e2847]">
              {lang === 'kr'
                ? '2027 사신수 4개 팀 공식 캡틴'
                : '2027 Official Guardian Team Captains'}
            </span>
          </div>
          {hasLiveDraw && (
            <button
              type="button"
              onClick={() => setDrawnCaptains({})}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#9b1c22] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{lang === 'kr' ? '공식 배정으로 복원' : 'Restore Official Captains'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {captainNominees.map((cap) => {
            const assignedTeam = hasLiveDraw
              ? teams.find((t) => drawnCaptains[t.id]?.id === cap.id)
              : teams.find((t) => officialCaptainByTeam[t.id]?.id === cap.id);
            return (
              <button
                key={cap.id}
                type="button"
                onClick={() => onSelectMember(cap)}
                style={assignedTeam ? { borderColor: `${assignedTeam.accentColor}55` } : undefined}
                className="rounded-lg border border-[#e3dac9] p-2.5 bg-white text-left flex items-center gap-2.5 hover:border-[#0e2847] transition-all cursor-pointer"
              >
                <img
                  src={cap.profilePhoto}
                  alt={cap.name}
                  className="w-10 h-10 rounded-full object-cover border border-[#d6ccb9] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#0e2847] truncate">{cap.name}</div>
                  <div className="text-[11px] font-bold text-[#5a6f86]">
                    HCP {cap.handicap.toFixed(1)}
                  </div>
                  {assignedTeam && (
                    <span
                      style={{ backgroundColor: assignedTeam.pillBg }}
                      className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded text-white text-[9.5px] font-extrabold"
                    >
                      <img src={assignedTeam.emblem} alt="" className="w-3 h-3 object-contain bg-white rounded-full p-[1px]" />
                      <span>
                        {lang === 'kr'
                          ? `${assignedTeam.koreanName} 캡틴`
                          : `${assignedTeam.name} Cap`}
                      </span>
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Team Selector Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {teams.map((team) => {
          const isSelected = team.id === activeTeam.id;
          return (
            <button
              key={team.id}
              type="button"
              onClick={() => onSelectTeam(team.id)}
              style={{ borderColor: isSelected ? team.accentColor : '#d9d0be' }}
              className={`relative text-left rounded-[10px] border-2 p-3.5 transition-all cursor-pointer overflow-hidden ${
                isSelected
                  ? 'bg-white shadow-[0_8px_24px_rgba(14,40,71,0.14)] -translate-y-0.5'
                  : 'bg-[#fcf9f2] hover:bg-white opacity-85 hover:opacity-100'
              }`}
            >
              <TeamCardCloudWatermark
                color={team.cloudTint}
                className="pointer-events-none absolute right-0 bottom-4 w-28 opacity-70"
              />
              <div className="relative z-10 flex items-center gap-3">
                <img
                  src={team.emblem}
                  alt={team.name}
                  className="w-16 h-16 object-contain shrink-0"
                />
                <div>
                  <div
                    style={{ color: team.accentColor }}
                    className="font-condensed italic font-extrabold text-lg leading-tight uppercase"
                  >
                    {team.name}
                  </div>
                  <div
                    style={{ color: team.accentColor }}
                    className="font-kr font-bold text-sm mt-0.5"
                  >
                    {team.koreanName} &middot; {team.hanja}
                  </div>
                  <div className="mt-1.5 text-[11px] font-extrabold text-[#475d75]">
                    #{team.rank} &bull; {team.wins}-{team.losses}-{team.ties} ({team.points} pts)
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Team Spotlight */}
      <div className="ocgb-card rounded-[10px] overflow-hidden">
        <div
          style={{ backgroundColor: activeTeam.pillBg }}
          className="text-white px-6 py-6 sm:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
        >
          <div className="flex items-center gap-5">
            <div className="w-24 h-24 rounded-xl bg-white p-2.5 shadow-lg shrink-0 flex items-center justify-center">
              <img
                src={activeTeam.emblem}
                alt={activeTeam.name}
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold tracking-[0.14em] text-[#ebd49d] uppercase">
                <span>{lang === 'kr' ? activeTeam.directionKr : activeTeam.directionEn}</span>
                <span>&bull;</span>
                <span>{lang === 'kr' ? activeTeam.elementKr : activeTeam.elementEn}</span>
              </div>
              <h2 className="font-editorial italic font-extrabold text-3xl sm:text-4xl mt-1">
                {activeTeam.name}{' '}
                <span className="font-kr not-italic font-bold text-2xl opacity-90 ml-1">
                  {activeTeam.koreanName}
                </span>
              </h2>
              <p className="text-sm text-white/85 mt-1.5 max-w-xl italic">
                &ldquo;{lang === 'kr' ? activeTeam.mottoKr : activeTeam.mottoEn}&rdquo;
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 bg-white/10 rounded-lg px-5 py-3 text-center shrink-0">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/70">
                {lang === 'kr' ? '순위' : 'RANK'}
              </div>
              <div className="text-2xl font-black">#{activeTeam.rank}</div>
            </div>
            <div className="border-x border-white/15 px-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/70">
                {lang === 'kr' ? '전적' : 'RECORD'}
              </div>
              <div className="text-2xl font-black">
                {activeTeam.wins}-{activeTeam.losses}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/70">
                {lang === 'kr' ? '승점' : 'POINTS'}
              </div>
              <div className="text-2xl font-black text-[#f4d793]">{activeTeam.points}</div>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-7">
            <div className="rounded-lg bg-[#faf7ef] border border-[#e5decb] p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#55677d]">
                <Shield className="w-4 h-4 text-[#9b1c22]" />
                {lang === 'kr' ? '팀 주장' : 'Team Captain'}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="text-base font-extrabold text-[#0e2847]">
                  {assignedCaptain
                    ? assignedCaptain.name
                    : lang === 'kr'
                      ? '미정 (추첨 예정)'
                      : 'TBD (Live Draw)'}
                </p>
                {!assignedCaptain && (
                  <button
                    type="button"
                    onClick={() => setDrawOpen(true)}
                    className="text-[11px] font-extrabold text-[#9b1c22] hover:underline cursor-pointer"
                  >
                    {lang === 'kr' ? '추첨하기 →' : 'Draw →'}
                  </button>
                )}
              </div>
            </div>
            <div className="rounded-lg bg-[#faf7ef] border border-[#e5decb] p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#55677d]">
                <MapPin className="w-4 h-4 text-[#9b1c22]" />
                {lang === 'kr' ? '홈 코스' : 'Home Course'}
              </div>
              <p className="mt-1.5 text-base font-extrabold text-[#0e2847]">{activeTeam.homeCourse}</p>
            </div>
            <div className="rounded-lg bg-[#faf7ef] border border-[#e5decb] p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#55677d]">
                <Users className="w-4 h-4 text-[#9b1c22]" />
                {lang === 'kr' ? '소속 회원' : 'Active Roster'}
              </div>
              <p className="mt-1.5 text-base font-extrabold text-[#0e2847]">
                {roster.length} {lang === 'kr' ? '명 활동 중' : 'Active Golfers'}
              </p>
            </div>
          </div>

          <p className="text-sm text-[#2c425c] leading-relaxed mb-7">
            {lang === 'kr' ? activeTeam.descriptionKr : activeTeam.descriptionEn}
          </p>

          <h3 className="font-condensed font-bold text-lg tracking-[0.06em] text-[#0e2847] uppercase mb-3 flex items-center gap-2">
            <Award className="w-4 h-4 text-[#9b1c22]" />
            {lang === 'kr'
              ? `소속 회원 명단 (캡틴 최상단 · 핸디캡순 ${roster.length}명)`
              : `2027 Roster (Captain First · By GHIN Index · ${roster.length} Members)`}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {roster.map((player, idx) => {
              const captain = isCaptain(player);
              return (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => onSelectMember(player)}
                  className={`text-left flex items-center justify-between gap-4 rounded-lg border p-4 hover:border-[#0e2847]/60 hover:shadow-sm transition-all cursor-pointer ${
                    captain
                      ? 'border-[#9b1c22] bg-[#fffaf5] ring-1 ring-[#9b1c22]/25 md:col-span-2'
                      : 'border-[#e3dac9] bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-6 text-center text-xs font-extrabold shrink-0 ${
                        captain ? 'text-[#9b1c22]' : 'text-[#62758a]'
                      }`}
                    >
                      {captain ? '★' : assignedCaptain ? idx : idx + 1}
                    </span>
                    <img
                      src={player.profilePhoto}
                      alt={player.name}
                      className="w-16 h-16 rounded-xl object-cover border border-[#d6ccb9] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-[#0e2847] text-base">{player.name}</span>
                        {captain && (
                          <span className="px-2 py-0.5 rounded bg-[#9b1c22] text-white text-[10px] font-extrabold uppercase tracking-wider">
                            CAPTAIN
                          </span>
                        )}
                        {!captain && player.titleEn.includes('Non-counting') && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Non-counting
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-xs text-[#4b6078] font-medium">
                        <span>GHIN #{player.ghin.number}</span>
                        <span>Avg {player.avgScore.toFixed(1)}</span>
                        <span>Season {formatToPar(player.toPar)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#62758a]">
                      GHIN INDEX
                    </div>
                    <div className="text-lg font-extrabold text-[#0e2847]">
                      {player.handicap.toFixed(1)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <CaptainDrawModal
        open={drawOpen}
        onClose={() => setDrawOpen(false)}
        lang={lang}
        teams={teams}
        members={members}
        initialWinners={drawnCaptains}
        onApplyWinners={(assigned) => setDrawnCaptains(assigned)}
        onNotify={onNotify}
      />
    </div>
  );
};
