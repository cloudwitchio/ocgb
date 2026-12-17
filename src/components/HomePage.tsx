import React from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  Camera,
  Flag,
  History,
  MapPin,
  Newspaper,
  Trophy,
  Users,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import {
  formatToPar,
  type BoardPost,
  type Member,
  type NavTab,
  type Team,
  type TeamId,
  type Tournament,
} from '../types/api';
import {
  HeroCloudBottomLeft,
  HeroCloudTopLeft,
  HeroCloudTopRight,
  TeamCardCloudWatermark,
} from './KoreanAccents';
import { assetUrl } from '../utils/assetUrl';

interface HomePageProps {
  lang: Lang;
  teams: Team[];
  members: Member[];
  tournaments: Tournament[];
  latestNews: BoardPost[];
  onNavigate: (tab: NavTab) => void;
  onSelectTeam: (teamId: TeamId) => void;
  onOpenTournament: (tournament: Tournament) => void;
  onSelectMember: (member: Member) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  lang,
  teams,
  members,
  tournaments,
  latestNews,
  onNavigate,
  onSelectTeam,
  onOpenTournament,
  onSelectMember,
}) => {
  const tr = TRANSLATIONS[lang];
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const topFivePlayers = members.slice(0, 5);
  const upcomingTournament =
    tournaments.find((t) => t.status === 'upcoming') ?? tournaments[0];
  const recentTournament = tournaments.find((t) => t.status === 'completed');
  const recentChampTeam = recentTournament?.teamChampionId
    ? teamMap.get(recentTournament.teamChampionId) ?? teams[0]
    : teams[0];

  return (
    <div>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[#d8cebc] bg-[#f8f4ea]">
        <div
          className="absolute inset-0 bg-cover bg-no-repeat"
          style={{
            backgroundImage: `url('${assetUrl('/assets/hero-golf-coast.jpg')}')`,
            backgroundPosition: 'right 74%',
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-[#f8f4ea]/78 md:bg-transparent"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 hidden md:block"
          style={{
            background:
              'linear-gradient(90deg, rgba(248,244,234,0.97) 0%, rgba(248,244,234,0.92) 34%, rgba(248,244,234,0.62) 53%, rgba(248,244,234,0.12) 70%, rgba(248,244,234,0.0) 100%)',
          }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#f8f4ea]/60 to-transparent"
          aria-hidden="true"
        />

        <HeroCloudTopLeft className="pointer-events-none hidden md:block absolute top-4 left-0 w-44 opacity-85" />
        <HeroCloudTopRight className="pointer-events-none hidden md:block absolute top-2 right-12 w-56 lg:w-64 drop-shadow-sm" />
        <HeroCloudBottomLeft className="pointer-events-none hidden sm:block absolute -bottom-1 left-0 w-56 lg:w-64" />

        <div className="relative max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12 lg:py-14">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-6 md:gap-8 lg:gap-10 max-w-[840px]">
            {/* Official Full OCGB Logo */}
            <div className="flex flex-col items-center shrink-0 md:pl-1">
              <img
                src={assetUrl('/assets/logo-ocgb-full.png')}
                alt="OCGB Korean Golf League Official Logo"
                className="w-[175px] sm:w-[205px] lg:w-[225px] h-auto object-contain drop-shadow-[0_4px_12px_rgba(14,40,71,0.14)]"
              />
            </div>

            <div className="hidden md:block w-px self-stretch my-2 bg-[#0e2847]/20 shrink-0" />

            {/* Editorial Headline */}
            <div className="max-w-[490px]">
              <h1 className="font-editorial italic font-extrabold text-[42px] sm:text-[52px] lg:text-[58px] leading-[1.02] tracking-[-0.01em]">
                <span className="block text-[#0e2847]">{tr.hero.line1}</span>
                <span className="block text-[#9b1c22]">{tr.hero.line2}</span>
              </h1>
              <p className="mt-4 text-[12px] sm:text-[13px] font-extrabold tracking-[0.14em] text-[#0e2847] uppercase">
                {tr.hero.subtitle}
              </p>
              <p className="mt-2.5 text-[14px] sm:text-[15px] leading-[1.62] text-[#1e334d] font-medium">
                {tr.hero.desc}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <span className="inline-block w-10 h-[3px] bg-[#9b1c22] rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2025 SEASON OVERVIEW SECTION */}
      <section className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <h2 className="text-[20px] sm:text-[24px] font-extrabold tracking-[0.04em] text-[#0e2847] uppercase">
              {tr.overview.title}
            </h2>
            <span className="hidden sm:inline-block w-8 h-px bg-[#b8ad99]" />
            <p className="text-[11px] sm:text-[11.5px] font-bold tracking-[0.12em] text-[#334b66] uppercase">
              {tr.overview.meta}
            </p>
          </div>

          <div className="flex items-center gap-1">
            <div className="ribbon-skew-right bg-gradient-to-r from-[#8d171d] to-[#a72026] text-white px-5 py-1.5 text-[11.5px] font-extrabold tracking-[0.12em] uppercase shadow-sm">
              {tr.overview.seasonBadge}
            </div>
            <div className="hidden sm:flex items-center gap-[3px] pl-0.5" aria-hidden="true">
              <span className="w-[3px] h-6 bg-[#9b1c22]/85 -skew-x-[20deg]" />
              <span className="w-[3px] h-6 bg-[#9b1c22]/60 -skew-x-[20deg]" />
              <span className="w-[3px] h-6 bg-[#9b1c22]/35 -skew-x-[20deg]" />
            </div>
          </div>
        </div>

        {/* 3-Column Bento Dashboard */}
        <div className="grid grid-cols-1 lg:grid-cols-[0.98fr_1.22fr_1.05fr] gap-4 items-stretch">
          {/* CARD 1: TEAM STANDINGS */}
          <div className="ocgb-card rounded-[7px] overflow-hidden flex flex-col">
            <div className="h-[44px] bg-gradient-to-r from-[#0c2340] to-[#133259] text-white px-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <Trophy className="w-4 h-4 text-[#e2c685] shrink-0" />
                <h3 className="font-condensed font-bold text-[16.5px] tracking-[0.06em] uppercase">
                  {tr.overview.teamStandings}
                </h3>
              </div>
              <span className="text-[9.5px] font-semibold tracking-[0.11em] text-white/75 uppercase whitespace-nowrap">
                {tr.overview.regularSeason}
              </span>
            </div>

            <div className="flex-1 px-3 py-2">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#e5decb] text-[10.5px] font-bold tracking-[0.08em] text-[#55677d] uppercase">
                    <th className="py-2 pl-1.5 w-8">#</th>
                    <th className="py-2">{tr.overview.colTeam}</th>
                    <th className="py-2 text-center w-8">{lang === 'kr' ? '승' : 'W'}</th>
                    <th className="py-2 text-center w-8">{lang === 'kr' ? '패' : 'L'}</th>
                    <th className="py-2 text-center w-8">{lang === 'kr' ? '무' : 'T'}</th>
                    <th className="py-2 pr-1.5 text-right w-11">{tr.overview.colPts}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ede6d7]">
                  {teams.map((team) => (
                    <tr
                      key={team.id}
                      onClick={() => onSelectTeam(team.id)}
                      className="group hover:bg-[#f4eee0]/80 transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 pl-1.5">
                        {team.rank === 1 && team.points > 0 ? (
                          <span className="inline-flex items-center justify-center w-6 h-5 rounded-[3px] bg-[#9b1c22] text-white text-[12px] font-extrabold">
                            {team.rank}
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-6 text-[13px] font-bold text-[#19304d]">
                            {team.rank}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={team.emblem}
                            alt={team.name}
                            className="w-8 h-7 object-contain shrink-0 transition-transform group-hover:scale-110"
                          />
                          <span className="text-[13.5px] font-bold text-[#0e2847] group-hover:text-[#9b1c22] transition-colors whitespace-nowrap">
                            {lang === 'kr' ? `${team.koreanName} (${team.name.split(' ')[1]})` : team.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 text-center text-[13px] font-semibold text-[#1a324f]">
                        {team.wins}
                      </td>
                      <td className="py-2.5 text-center text-[13px] font-semibold text-[#1a324f]">
                        {team.losses}
                      </td>
                      <td className="py-2.5 text-center text-[13px] font-semibold text-[#1a324f]">
                        {team.ties}
                      </td>
                      <td
                        className={`py-2.5 pr-1.5 text-right text-[14.5px] font-extrabold ${
                          team.rank === 1 && team.points > 0 ? 'text-[#9b1c22]' : 'text-[#0e2847]'
                        }`}
                      >
                        {team.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* CARD 2: INDIVIDUAL STANDINGS */}
          <div className="ocgb-card rounded-[7px] overflow-hidden flex flex-col">
            <div className="h-[44px] bg-gradient-to-r from-[#0c2340] to-[#133259] text-white px-3 sm:px-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <Flag className="w-4 h-4 text-[#e2c685] shrink-0" />
                <h3 className="font-condensed font-bold text-[15px] sm:text-[16.5px] tracking-[0.05em] uppercase truncate">
                  {tr.overview.individualStandings}
                </h3>
              </div>
              <span className="text-[8.5px] sm:text-[9px] font-semibold tracking-[0.06em] text-white/75 uppercase whitespace-nowrap shrink-0">
                {tr.overview.strokePlay}
              </span>
            </div>

            <div className="flex-1 px-3 py-2 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#e5decb] text-[10px] font-bold tracking-[0.07em] text-[#55677d] uppercase">
                    <th className="py-2 pl-1 w-7">#</th>
                    <th className="py-2">{tr.overview.colPlayer}</th>
                    <th className="py-2">{tr.overview.colTeam}</th>
                    <th className="py-2 text-center">{tr.overview.colRounds}</th>
                    <th className="py-2 text-center">{tr.overview.colTotal}</th>
                    <th className="py-2 pr-1 text-right">{tr.overview.colToPar}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ede6d7]">
                  {topFivePlayers.map((player) => {
                    const team = teamMap.get(player.teamId);
                    return (
                      <tr
                        key={player.id}
                        onClick={() => onSelectMember(player)}
                        className="group hover:bg-[#f4eee0]/80 transition-colors cursor-pointer"
                      >
                        <td className="py-2 pl-1">
                          {player.rank === 1 && player.rounds > 0 ? (
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-[3px] bg-[#9b1c22] text-white text-[11.5px] font-extrabold">
                              {player.rank}
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center w-5 text-[12.5px] font-bold text-[#19304d]">
                              {player.rank}
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-1 text-[13px] font-bold text-[#0e2847] group-hover:text-[#9b1c22] transition-colors whitespace-nowrap">
                          {player.name}
                        </td>
                        <td className="py-2 pr-1">
                          {team && (
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              <img
                                src={team.emblem}
                                alt={team.name}
                                className="w-5 h-5 object-contain shrink-0"
                              />
                              <span className="text-[11.5px] font-medium text-[#3b4f67]">
                                {lang === 'kr' ? team.koreanName : team.name}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-2 text-center text-[12.5px] font-semibold text-[#233b57]">
                          {player.rounds}
                        </td>
                        <td className="py-2 text-center text-[12.5px] font-bold text-[#0e2847]">
                          {player.total}
                        </td>
                        <td
                          className={`py-2 pr-1 text-right text-[13.5px] font-extrabold whitespace-nowrap ${
                            player.rounds > 0 && player.toPar < 0 ? 'text-[#9b1c22]' : 'text-[#0e2847]'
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

          {/* CARD 3: UPCOMING TOURNAMENT */}
          {upcomingTournament && (
            <div className="ocgb-card rounded-[7px] overflow-hidden flex flex-col">
              <div className="h-[44px] bg-gradient-to-r from-[#0c2340] to-[#133259] text-white px-4 flex items-center justify-between">
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <Calendar className="w-4 h-4 text-[#e2c685] shrink-0" />
                  <h3 className="font-condensed font-bold text-[16.5px] tracking-[0.06em] uppercase">
                    {tr.overview.upcomingTournament}
                  </h3>
                </div>
              </div>

              <div className="relative flex-1 min-h-[168px] overflow-hidden group">
                <img
                  src={upcomingTournament.image}
                  alt={upcomingTournament.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(10,27,49,0.12) 0%, rgba(10,27,49,0.38) 45%, rgba(8,22,40,0.88) 100%)',
                  }}
                />

                <div className="absolute inset-x-0 bottom-0 p-3.5 flex items-end justify-between gap-3">
                  <div className="text-white min-w-0">
                    <p className="text-[10px] font-extrabold tracking-[0.14em] text-[#e6d5ad] uppercase">
                      {tr.overview.tournamentNum} #{upcomingTournament.number}
                    </p>
                    <h4 className="font-editorial italic font-bold text-[23px] sm:text-[25px] leading-[1.1] text-white drop-shadow-sm truncate">
                      {lang === 'kr' ? upcomingTournament.nameKr : upcomingTournament.name}
                    </h4>
                    <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-white/90">
                      <MapPin className="w-3 h-3 text-[#e6c98a] shrink-0" />
                      <span className="truncate">
                        {upcomingTournament.course} &nbsp;|&nbsp; {upcomingTournament.teeTime}
                      </span>
                    </p>
                  </div>

                  <div className="shrink-0 bg-white/95 rounded-[5px] px-2.5 py-1.5 text-center shadow-md border border-white min-w-[54px]">
                    <div className="text-[9px] font-extrabold tracking-[0.1em] text-[#50647c] uppercase leading-tight">
                      {upcomingTournament.dayOfWeek}
                    </div>
                    <div className="text-[11px] font-extrabold tracking-[0.06em] text-[#0e2847] uppercase leading-tight">
                      {upcomingTournament.month}
                    </div>
                    <div className="text-[22px] font-black text-[#0e2847] leading-none mt-0.5">
                      {upcomingTournament.day}
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[#fbf8f1] border-t border-[#e3dac9] px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="grid grid-cols-3 gap-2 flex-1 text-[9.5px] leading-[1.2] font-semibold text-[#233a56] whitespace-pre-line">
                  <div className="flex items-center gap-1.5">
                    <Flag className="w-3.5 h-3.5 text-[#0e2847] shrink-0" />
                    <span>{tr.overview.holesStroke}</span>
                  </div>
                  <div className="flex items-center gap-1.5 border-l border-[#e3dac9] pl-2">
                    <Users className="w-3.5 h-3.5 text-[#0e2847] shrink-0" />
                    <span>{tr.overview.fullLeague}</span>
                  </div>
                  <div className="flex items-center gap-1.5 border-l border-[#e3dac9] pl-2">
                    <Trophy className="w-3.5 h-3.5 text-[#0e2847] shrink-0" />
                    <span>{tr.overview.teamIndPts}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenTournament(upcomingTournament)}
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-[4px] bg-gradient-to-b from-[#a02026] to-[#83151a] hover:from-[#b3252c] hover:to-[#92181e] text-white text-[11px] font-bold tracking-wide shadow-xs transition-all cursor-pointer"
                >
                  <span>{tr.overview.viewDetails}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RECENT RESULTS HORIZONTAL STRIP */}
        {recentTournament && recentChampTeam && (
          <div className="mt-5 ocgb-card rounded-[7px] overflow-hidden flex flex-col lg:flex-row items-stretch lg:items-center justify-between">
            <div className="lg:ribbon-tab-left bg-gradient-to-r from-[#0b223e] to-[#123157] text-white px-5 lg:pr-9 py-3.5 flex items-center gap-2.5 shrink-0">
              <Flag className="w-4 h-4 text-white fill-white/20" />
              <span className="font-condensed font-bold text-[16px] tracking-[0.09em] uppercase whitespace-nowrap">
                {tr.overview.recentResults}
              </span>
            </div>

            <div className="flex-1 flex flex-col md:flex-row md:items-center justify-around divide-y md:divide-y-0 md:divide-x divide-[#e4dccb] px-4 py-2.5 lg:py-2 min-w-0">
              <div className="flex items-center gap-2.5 py-1.5 md:py-0 md:pr-5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#b48a3e]/15 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 text-[#a97d2d]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9.5px] font-extrabold tracking-[0.12em] text-[#5d6f84] uppercase">
                    {recentTournament.number === 0
                      ? lang === 'kr'
                        ? '직전 시즌 결과'
                        : 'LAST EVENT RESULT'
                      : `${tr.overview.tournamentNum} #${recentTournament.number}`}
                  </p>
                  <p className="text-[14px] font-extrabold text-[#0e2847] md:whitespace-nowrap truncate">
                    {lang === 'kr' ? recentTournament.nameKr : recentTournament.name}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 py-1.5 md:py-0 md:px-5 flex-wrap sm:flex-nowrap md:whitespace-nowrap">
                <img
                  src={recentChampTeam.emblem}
                  alt={recentChampTeam.name}
                  className="w-8 h-8 object-contain shrink-0"
                />
                <span className="text-[10px] font-extrabold tracking-[0.1em] text-[#5d6f84] uppercase">
                  {tr.overview.teamChampion}
                </span>
                <span className="text-[14.5px] font-extrabold text-[#0e2847]">
                  {lang === 'kr' ? recentChampTeam.koreanName : recentChampTeam.name}
                </span>
              </div>

              <div className="flex items-center gap-2.5 py-1.5 md:py-0 md:pl-5 flex-wrap sm:flex-nowrap md:whitespace-nowrap">
                <div className="w-8 h-8 rounded-full bg-[#b48a3e]/15 flex items-center justify-center shrink-0">
                  <Award className="w-4 h-4 text-[#a97d2d]" />
                </div>
                <span className="text-[10px] font-extrabold tracking-[0.1em] text-[#5d6f84] uppercase">
                  {tr.overview.indChampion}
                </span>
                <span className="text-[14.5px] font-extrabold text-[#0e2847]">
                  {recentTournament.individualChampion?.name}{' '}
                  <span className="text-[#9b1c22]">
                    ({formatToPar(recentTournament.individualChampion?.toPar ?? -7)})
                  </span>
                </span>
              </div>
            </div>

            <div className="px-4 pb-3 lg:pb-0 lg:py-2 lg:pl-2 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('results')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] border border-[#0e2847]/70 bg-white hover:bg-[#0e2847] hover:text-white text-[#0e2847] text-[12px] font-bold transition-colors cursor-pointer"
              >
                <span>{tr.overview.viewAllResults}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* CLUBHOUSE QUICK ACCESS STRIP (Senior-Friendly Large Cards for New Features) */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              tab: 'players' as NavTab,
              icon: Users,
              title:
                lang === 'kr'
                  ? `정회원 ${members.length}인 · GHIN & WITB`
                  : `${members.length} Members · GHIN & WITB`,
              desc:
                lang === 'kr'
                  ? '전 회원 GHIN 핸디캡과 드라이버·아이언·퍼터 장비 보기'
                  : 'Inspect all Oc Golfbang GHIN indexes & full bag setups',
            },
            {
              tab: 'gallery' as NavTab,
              icon: Camera,
              title: lang === 'kr' ? '포토 갤러리' : 'Photo Gallery',
              desc:
                lang === 'kr'
                  ? '정기전·시상식·명문 코스 사진 감상 및 업로드'
                  : 'Tournament moments, banquets & photo uploads',
            },
            {
              tab: 'history' as NavTab,
              icon: History,
              title: lang === 'kr' ? '역대 운영진 · 연혁' : 'History & Leadership',
              desc:
                lang === 'kr'
                  ? '1기~4기 역대 회장단 프로필과 사신수 컵 역사'
                  : 'Past & present executive boards (1st–4th terms)',
            },
            {
              tab: 'board' as NavTab,
              icon: Newspaper,
              title: lang === 'kr' ? '데일리 골프뉴스 · 게시판' : 'Daily Golf News & Board',
              desc:
                latestNews[0]?.title
                  ? latestNews[0].title.slice(0, 48) + '...'
                  : lang === 'kr'
                    ? '매일 자동 수집되는 골프 뉴스 및 동아리 소통 공간'
                    : 'Auto-synced daily golf news & club forum',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.tab}
                type="button"
                onClick={() => onNavigate(card.tab)}
                className="ocgb-card rounded-[9px] p-4 text-left hover:border-[#9b1c22]/60 hover:-translate-y-0.5 transition-all cursor-pointer group flex items-start gap-3.5"
              >
                <div className="w-11 h-11 rounded-lg bg-[#0e2847] text-[#e6c98a] flex items-center justify-center shrink-0 group-hover:bg-[#9b1c22] group-hover:text-white transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#0e2847] group-hover:text-[#9b1c22] transition-colors flex items-center gap-1">
                    <span>{card.title}</span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-60 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                  <p className="mt-1 text-xs text-[#4b6078] line-clamp-2 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* THE FOUR TEAMS + COASTAL HILLS BACKDROP */}
      <section className="relative pt-3 pb-24 sm:pb-28 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[215px] sm:h-[245px] bg-cover bg-bottom opacity-95"
          style={{ backgroundImage: `url('${assetUrl('/assets/footer-hills.jpg')}')` }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-[105px] h-36 bg-gradient-to-b from-[#f7f2e7] via-[#f7f2e7]/92 to-transparent"
          aria-hidden="true"
        />

        <div className="relative max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-center">
            <div className="xl:col-span-3 pr-2 rounded-lg bg-[#f7f2e7]/70 backdrop-blur-[1px] py-2">
              <span className="block w-8 h-[3px] bg-[#9b1c22] rounded-full mb-2.5" />
              <h2 className="text-[22px] sm:text-[25px] font-extrabold tracking-[0.03em] text-[#0e2847] uppercase leading-tight">
                {tr.overview.theFourTeams}
              </h2>
              <p className="mt-1.5 text-[11px] sm:text-[11.5px] font-bold tracking-[0.08em] text-[#2f455f] uppercase leading-relaxed">
                {tr.overview.fourTeamsSub}
              </p>
            </div>

            <div className="xl:col-span-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {teams.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => onSelectTeam(team.id)}
                  style={{ borderColor: team.borderColor }}
                  className="group relative text-left rounded-[10px] border-[1.8px] bg-gradient-to-b from-white via-[#fefcf7] to-[#f7f3ea] p-3 pb-2.5 shadow-[0_6px_18px_rgba(14,40,71,0.10)] hover:shadow-[0_10px_26px_rgba(14,40,71,0.18)] hover:-translate-y-1 transition-all duration-200 overflow-hidden cursor-pointer flex flex-col justify-between min-h-[138px]"
                >
                  <TeamCardCloudWatermark
                    color={team.cloudTint}
                    className="pointer-events-none absolute right-0 bottom-5 w-32 opacity-75"
                  />

                  <div className="relative z-10 flex items-center gap-2.5">
                    <img
                      src={team.emblem}
                      alt={team.name}
                      className="w-[74px] h-[74px] object-contain shrink-0 transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="min-w-0">
                      <h3
                        style={{ color: team.accentColor }}
                        className="font-condensed italic font-extrabold text-[19px] leading-[1.02] tracking-[0.02em] uppercase"
                      >
                        {team.name.split(' ')[0]}
                        <br />
                        {team.name.split(' ')[1]}
                      </h3>
                      <p
                        style={{ color: team.accentColor }}
                        className="font-kr font-bold text-[15px] mt-1 tracking-wide opacity-90"
                      >
                        {team.koreanName}
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 mt-2.5 flex justify-end">
                    <div
                      style={{ backgroundColor: team.pillBg }}
                      className="pill-skew-left text-white pl-4 pr-3 py-1 rounded-r-[4px] text-[10.5px] font-extrabold tracking-[0.08em] uppercase inline-flex items-center gap-1.5 shadow-xs"
                    >
                      {team.badgeText && (
                        <span className="text-[#f1d9a4]">
                          {lang === 'kr' ? '선두' : team.badgeText}
                        </span>
                      )}
                      <span>{team.recordLabel}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
