import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Crown,
  History as HistoryIcon,
  Landmark,
  MapPin,
  Quote,
  Trophy,
  X,
  ZoomIn,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import type { HistoryMilestone, LeadershipMember, Member, Team } from '../types/api';
import { assetUrl } from '../utils/assetUrl';
import type { HistorySection } from '../utils/router';
import { ClubAccountSection } from './ClubAccountSection';

interface HistoryPageProps {
  lang: Lang;
  teams: Team[];
  members: Member[];
  leadership: LeadershipMember[];
  milestones: HistoryMilestone[];
  currentUser: Member | null;
  section?: HistorySection;
  onChangeSection?: (sec: HistorySection) => void;
  onSelectMember: (member: Member) => void;
  onRequireLogin: () => void;
  onNotify: (msg: string) => void;
}

interface ClubChampionRecord {
  year: number;
  name: string;
  courseEn: string;
  courseKr: string;
  score: string;
  photo: string;
  captionEn: string;
  captionKr: string;
}

const CLUB_CHAMPIONS: ClubChampionRecord[] = [
  {
    year: 2026,
    name: 'Paul Kim',
    courseEn: 'Tijeras Creek Golf Club',
    courseKr: 'Tijeras Creek Golf Club',
    score: '+4',
    photo: '/assets/champion-2026-paul-kim.jpg',
    captionEn: '2026 OCGB Club Championship Winner — Trophy Presentation at Tijeras Creek',
    captionKr: '2026 OCGB 클럽 챔피언십 우승 · Tijeras Creek Golf Club (+4)',
  },
  {
    year: 2025,
    name: 'Jehyung Kim',
    courseEn: 'Talega Golf Club',
    courseKr: 'Talega Golf Club',
    score: '+1',
    photo: '/assets/champion-2025-jehyung-kim.jpg',
    captionEn: '2025 OCGB Club Championship Winner — Championship Award at Talega',
    captionKr: '2025 OCGB 클럽 챔피언십 우승 · Talega Golf Club (+1)',
  },
];

const OFFICER_NAME_ALIASES: Record<string, string> = {
  'chanyoung yun': 'nathan yun',
  'chanyoung yoon': 'nathan yun',
  'eung jin jeon': 'ej jeon',
  'chaechun yun': 'chae yun',
  'jin ho choi': 'jimmy choi',
  'jinho choi': 'jimmy choi',
};

export const HistoryPage: React.FC<HistoryPageProps> = ({
  lang,
  teams,
  members,
  leadership,
  milestones,
  currentUser,
  section = 'board',
  onChangeSection,
  onSelectMember,
  onRequireLogin,
  onNotify,
}) => {
  const tr = TRANSLATIONS[lang];
  const [activeSection, setActiveSection] = useState<HistorySection>(section);

  useEffect(() => {
    setActiveSection(section);
  }, [section]);

  const selectSection = (next: HistorySection) => {
    setActiveSection(next);
    onChangeSection?.(next);
  };
  const [selectedTerm, setSelectedTerm] = useState<number | 'all'>('all');
  const [zoomedChampion, setZoomedChampion] = useState<ClubChampionRecord | null>(null);
  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const memberByName = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of members) {
      map.set(m.name.trim().toLowerCase(), m);
    }
    return map;
  }, [members]);

  const findLinkedMember = (officerName: string): Member | undefined => {
    const key = officerName.trim().toLowerCase();
    return memberByName.get(key) ?? memberByName.get(OFFICER_NAME_ALIASES[key] ?? '');
  };

  const terms = useMemo(() => {
    const map = new Map<
      number,
      { termNumber: number; years: string; labelEn: string; labelKr: string; members: LeadershipMember[] }
    >();
    for (const l of leadership) {
      if (!map.has(l.termNumber)) {
        map.set(l.termNumber, {
          termNumber: l.termNumber,
          years: l.years,
          labelEn: l.termLabelEn,
          labelKr: l.termLabelKr,
          members: [],
        });
      }
      map.get(l.termNumber)!.members.push(l);
    }
    return Array.from(map.values()).sort((a, b) => b.termNumber - a.termNumber);
  }, [leadership]);

  const visibleTerms =
    selectedTerm === 'all' ? terms : terms.filter((t) => t.termNumber === selectedTerm);

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28">
      {/* Header + Section Switcher (Board Member / Club Champion) */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
        <div>
          <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
          <h1 className="font-editorial italic font-extrabold text-3xl sm:text-4xl text-[#0e2847]">
            {tr.history.title}
          </h1>
          <p className="text-sm text-[#39506a] mt-1 font-medium max-w-2xl">
            {tr.history.subtitle}
          </p>
        </div>

        {/* Primary Section Tabs: Board Members / Club Champions / Club Account (Members Only) */}
        <div className="inline-flex flex-wrap rounded-xl bg-[#ebe3d3] p-1.5 border border-[#d6ccb9] self-start md:self-auto shrink-0 gap-1">
          <button
            type="button"
            onClick={() => selectSection('board')}
            className={`min-h-[44px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeSection === 'board'
                ? 'bg-[#0e2847] text-white shadow-sm'
                : 'text-[#28405c] hover:text-[#0e2847]'
            }`}
          >
            <Crown className={`w-4 h-4 ${activeSection === 'board' ? 'text-[#e6c98a]' : 'text-[#9b1c22]'}`} />
            <span>{lang === 'kr' ? '역대 운영진 (Board Members)' : 'Board Members'}</span>
          </button>
          <button
            type="button"
            onClick={() => selectSection('champions')}
            className={`min-h-[44px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              activeSection === 'champions'
                ? 'bg-[#9b1c22] text-white shadow-sm'
                : 'text-[#28405c] hover:text-[#0e2847]'
            }`}
          >
            <Trophy className={`w-4 h-4 ${activeSection === 'champions' ? 'text-[#f5dda4]' : 'text-[#b48a3e]'}`} />
            <span>{lang === 'kr' ? '클럽 챔피언 (Club Champions)' : 'Club Champions'}</span>
          </button>
          {currentUser && (
            <button
              type="button"
              onClick={() => selectSection('account')}
              className={`min-h-[44px] inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                activeSection === 'account'
                  ? 'bg-[#0f4c45] text-white shadow-sm'
                  : 'text-[#28405c] hover:text-[#0e2847]'
              }`}
            >
              <Landmark className={`w-4 h-4 ${activeSection === 'account' ? 'text-[#a7f3d0]' : 'text-emerald-700'}`} />
              <span>{lang === 'kr' ? '클럽 회계 (Account)' : 'Club Account'}</span>
            </button>
          )}
        </div>
      </div>

      {activeSection === 'account' ? (
        <ClubAccountSection
          lang={lang}
          teams={teams}
          members={members}
          currentUser={currentUser}
          onRequireLogin={onRequireLogin}
          onNotify={onNotify}
        />
      ) : activeSection === 'champions' ? (
        /* =====================================================================
           SECTION: CLUB CHAMPIONS (HALL OF CHAMPIONS)
           ===================================================================== */
        <section className="space-y-8">
          {/* Hall of Champions Prestige Banner */}
          <div className="ocgb-card rounded-[14px] overflow-hidden border border-[#d9c79f]">
            <div className="bg-gradient-to-r from-[#0b1f38] via-[#133259] to-[#7a161b] text-white px-6 py-6 sm:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e6c98a]/20 border border-[#e6c98a]/40 text-[#f5dda4] text-[10.5px] font-extrabold tracking-[0.14em] uppercase mb-2">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>OCGB HALL OF CHAMPIONS</span>
                </div>
                <h2 className="font-editorial italic font-extrabold text-2xl sm:text-3xl text-white">
                  {lang === 'kr' ? 'OCGB 역대 클럽 챔피언' : 'OCGB Club Champions'}
                </h2>
                <p className="text-xs sm:text-sm text-white/80 mt-1 max-w-2xl">
                  {lang === 'kr'
                    ? '매년 OCGB 최고의 영예인 클럽 챔피언십 우승자의 기록과 시상 순간을 영구히 기립니다.'
                    : 'Honoring the annual winners of the OCGB Club Championship — our league’s highest individual honor.'}
                </p>
              </div>

              {/* Compact Honor Roll Pill Summary */}
              <div className="flex flex-wrap gap-2 shrink-0">
                {CLUB_CHAMPIONS.map((c) => (
                  <div
                    key={`pill-${c.year}`}
                    className="rounded-lg bg-white/10 border border-white/20 px-3.5 py-2 text-left backdrop-blur-xs"
                  >
                    <div className="text-[10px] font-extrabold tracking-widest text-[#f5dda4] uppercase">
                      {c.year} CHAMPION
                    </div>
                    <div className="text-sm font-extrabold text-white">
                      {c.name}{' '}
                      <span className="text-[#f5dda4] font-black ml-0.5">({c.score})</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Champion Feature Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
            {CLUB_CHAMPIONS.map((champ) => {
              const linked = findLinkedMember(champ.name);
              const team = linked?.teamId ? teamMap.get(linked.teamId) : undefined;
              return (
                <div
                  key={champ.year}
                  className="ocgb-card rounded-[14px] overflow-hidden border-2 border-[#dcc89c] bg-white shadow-md flex flex-col"
                >
                  {/* Top Championship Header Bar */}
                  <div className="bg-gradient-to-r from-[#0c2340] to-[#173b66] text-white px-5 py-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#f3d488] to-[#b8892c] text-[#0c2340] flex items-center justify-center shrink-0 shadow-sm">
                        <Trophy className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10.5px] font-extrabold tracking-[0.14em] text-[#f5dda4] uppercase">
                          {champ.year} OCGB CLUB CHAMPION
                        </div>
                        <h3 className="font-editorial italic font-extrabold text-2xl sm:text-[26px] leading-tight text-white truncate">
                          {champ.name}
                        </h3>
                      </div>
                    </div>

                    {/* Winning Score Medal */}
                    <div className="shrink-0 rounded-xl bg-[#9b1c22] border border-[#f5dda4]/60 px-3.5 py-1.5 text-center shadow-sm">
                      <div className="text-[9px] font-extrabold tracking-[0.12em] text-[#f5dda4] uppercase leading-tight">
                        SCORE
                      </div>
                      <div className="font-condensed font-black text-2xl text-white leading-none mt-0.5 tabular-nums">
                        {champ.score}
                      </div>
                    </div>
                  </div>

                  {/* Full Uncropped Champion Photo Stage */}
                  <button
                    type="button"
                    onClick={() => setZoomedChampion(champ)}
                    className="group relative w-full h-[420px] sm:h-[470px] bg-gradient-to-b from-[#0b192c] to-[#132842] flex items-center justify-center overflow-hidden cursor-zoom-in"
                  >
                    <img
                      src={assetUrl(champ.photo)}
                      alt={`${champ.year} OCGB Club Champion ${champ.name}`}
                      className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 text-white text-[11px] font-bold backdrop-blur-xs opacity-90 group-hover:opacity-100">
                      <ZoomIn className="w-3.5 h-3.5 text-[#f5dda4]" />
                      <span>{lang === 'kr' ? '사진 크게 보기' : 'Zoom Photo'}</span>
                    </span>
                  </button>

                  {/* Champion Metadata & Profile Link */}
                  <div className="p-5 bg-gradient-to-b from-[#fffdf8] to-[#f8f3e7] border-t border-[#e5decb] flex-1 flex flex-col justify-between gap-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-lg bg-white border border-[#e5decb] px-3.5 py-2.5">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#62758a] flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#9b1c22]" />
                          <span>{lang === 'kr' ? '개최 골프장' : 'Championship Course'}</span>
                        </div>
                        <div className="mt-1 text-sm font-extrabold text-[#0e2847]">
                          {lang === 'kr' ? champ.courseKr : champ.courseEn}
                        </div>
                      </div>

                      <div className="rounded-lg bg-white border border-[#e5decb] px-3.5 py-2.5">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#62758a] flex items-center gap-1">
                          <Award className="w-3.5 h-3.5 text-[#b48a3e]" />
                          <span>{lang === 'kr' ? '우승 스코어 · 소속팀' : 'Winning Score & Team'}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="text-sm font-black text-[#9b1c22] tabular-nums">
                            {champ.score}
                          </span>
                          {team && (
                            <span
                              className="inline-flex items-center gap-1 text-xs font-extrabold"
                              style={{ color: team.accentColor }}
                            >
                              <img src={team.emblem} alt="" className="w-4 h-4 object-contain" />
                              <span>{lang === 'kr' ? team.koreanName : team.name}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#e8e0cf]">
                      <p className="text-xs font-semibold text-[#455c74]">
                        {lang === 'kr' ? champ.captionKr : champ.captionEn}
                      </p>
                      {linked && (
                        <button
                          type="button"
                          onClick={() => onSelectMember(linked)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0e2847] hover:bg-[#9b1c22] text-white text-xs font-extrabold transition-colors cursor-pointer shrink-0"
                        >
                          <span>{lang === 'kr' ? '챔피언 프로필 · WITB' : 'Champion Profile & WITB'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        /* =====================================================================
           SECTION: BOARD MEMBERS & LEAGUE TIMELINE
           ===================================================================== */
        <>
          <section className="mb-12">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h2 className="font-condensed font-extrabold text-2xl tracking-[0.05em] uppercase text-[#0e2847] flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#9b1c22]" />
                <span>{tr.history.leadershipHeading}</span>
              </h2>

              {/* Term Filter Pills */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTerm('all')}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                    selectedTerm === 'all'
                      ? 'bg-[#0e2847] text-white'
                      : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
                  }`}
                >
                  {tr.history.allTerms}
                </button>
                {terms.map((t) => (
                  <button
                    key={t.termNumber}
                    type="button"
                    onClick={() => setSelectedTerm(t.termNumber)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                      selectedTerm === t.termNumber
                        ? 'bg-[#9b1c22] text-white'
                        : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
                    }`}
                  >
                    {lang === 'kr' ? `${t.termNumber}기 (${t.years})` : `${t.years}`}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-8">
              {visibleTerms.map((term) => (
                <div key={term.termNumber} className="ocgb-card rounded-[12px] overflow-hidden">
                  <div className="bg-gradient-to-r from-[#0c2340] to-[#14345c] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-0.5 rounded bg-[#9b1c22] text-white text-xs font-extrabold">
                        {term.years}
                      </span>
                      <h3 className="font-condensed font-bold text-xl tracking-wide uppercase">
                        {lang === 'kr' ? term.labelKr : term.labelEn}
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-[#e6c98a]">
                      {term.members.length} {lang === 'kr' ? '명의 임원진' : 'Board Officers'}
                    </span>
                  </div>

                  <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {term.members.map((officer) => {
                      const linked = findLinkedMember(officer.name);
                      const effectiveTeamId = linked ? linked.teamId : officer.teamId;
                      const team = effectiveTeamId ? teamMap.get(effectiveTeamId) : undefined;
                      const displayPhoto = linked?.profilePhoto || officer.photoUrl;
                      return (
                        <div
                          key={officer.id}
                          role={linked ? 'button' : undefined}
                          tabIndex={linked ? 0 : undefined}
                          onClick={() => linked && onSelectMember(linked)}
                          onKeyDown={(e) => {
                            if (linked && (e.key === 'Enter' || e.key === ' ')) {
                              e.preventDefault();
                              onSelectMember(linked);
                            }
                          }}
                          className={`group rounded-xl bg-white border border-[#e3dac9] p-4 sm:p-5 flex flex-col sm:flex-row items-center sm:items-stretch gap-5 transition-all ${
                            linked
                              ? 'hover:border-[#9b1c22]/60 hover:shadow-md hover:-translate-y-0.5 cursor-pointer'
                              : 'hover:shadow-sm'
                          }`}
                        >
                          <div className="w-48 h-48 sm:w-44 sm:h-44 lg:w-48 lg:h-48 rounded-xl overflow-hidden border-2 border-[#d8cebc] group-hover:border-[#9b1c22] transition-colors shrink-0 bg-[#f7f2e7] shadow-xs">
                            <img
                              src={displayPhoto}
                              alt={officer.name}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                            />
                          </div>
                          <div className="min-w-0 flex-1 flex flex-col justify-between w-full">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="px-2.5 py-0.5 rounded bg-[#0e2847]/10 text-[#0e2847] text-[11px] font-extrabold uppercase">
                                {lang === 'kr' ? officer.roleKr : officer.roleEn}
                              </span>
                              {team && (
                                <span
                                  className="inline-flex items-center gap-1 text-xs font-bold"
                                  style={{ color: team.accentColor }}
                                >
                                  <img src={team.emblem} alt="" className="w-4 h-4 object-contain" />
                                  <span>{lang === 'kr' ? team.koreanName : team.name}</span>
                                </span>
                              )}
                            </div>

                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <h4 className="text-lg font-extrabold text-[#0e2847] group-hover:text-[#9b1c22] transition-colors">
                                {officer.name}
                              </h4>
                              {linked && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#f5efe2] group-hover:bg-[#0e2847] group-hover:text-white text-[#0e2847] text-[10.5px] font-extrabold transition-colors shrink-0">
                                  <span>{lang === 'kr' ? '프로필' : 'Profile'}</span>
                                  <ArrowRight className="w-3 h-3" />
                                </span>
                              )}
                            </div>

                            <p className="mt-2 text-xs text-[#3b5169] italic flex items-start gap-1.5">
                              <Quote className="w-3.5 h-3.5 text-[#9b1c22] shrink-0 mt-0.5" />
                              <span>{lang === 'kr' ? officer.quoteKr : officer.quoteEn}</span>
                            </p>

                            <div className="mt-2.5 pt-2.5 border-t border-[#eee7d8] text-xs font-semibold text-[#1e3550] flex items-start gap-1.5">
                              <Award className="w-3.5 h-3.5 text-[#b48a3e] shrink-0 mt-0.5" />
                              <span>{lang === 'kr' ? officer.achievementsKr : officer.achievementsEn}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* League Timeline */}
          <section>
            <h2 className="font-condensed font-extrabold text-2xl tracking-[0.05em] uppercase text-[#0e2847] flex items-center gap-2 mb-5">
              <HistoryIcon className="w-5 h-5 text-[#9b1c22]" />
              <span>{tr.history.timelineHeading}</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {milestones.map((ms) => {
                const champ = ms.championTeamId ? teamMap.get(ms.championTeamId) : null;
                return (
                  <div
                    key={ms.id}
                    className="ocgb-card rounded-[11px] p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-condensed font-black text-3xl text-[#9b1c22] leading-none">
                          {ms.year}
                        </span>
                        <span className="px-2.5 py-1 rounded bg-[#0e2847]/8 text-[#0e2847] text-[11px] font-extrabold uppercase tracking-wider">
                          {lang === 'kr' ? ms.seasonLabelKr : ms.seasonLabelEn}
                        </span>
                      </div>
                      <h3 className="mt-2 font-editorial italic font-bold text-xl text-[#0e2847]">
                        {lang === 'kr' ? ms.titleKr : ms.titleEn}
                      </h3>
                      <p className="mt-2 text-sm text-[#354c66] leading-relaxed">
                        {lang === 'kr' ? ms.descriptionKr : ms.descriptionEn}
                      </p>
                    </div>

                    {(champ || ms.mvpName) && (
                      <div className="mt-4 pt-3.5 border-t border-[#e6decb] flex flex-wrap items-center justify-between gap-3 text-xs">
                        {champ && (
                          <div className="flex items-center gap-2 font-bold text-[#0e2847]">
                            <Trophy className="w-4 h-4 text-[#b48a3e]" />
                            <span className="text-[#5a6d82]">{tr.history.seasonChampion}:</span>
                            <img src={champ.emblem} alt="" className="w-5 h-5 object-contain" />
                            <span>{lang === 'kr' ? champ.koreanName : champ.name}</span>
                          </div>
                        )}
                        {ms.mvpName && (
                          <div className="font-bold text-[#0e2847]">
                            <span className="text-[#5a6d82]">{tr.history.seasonMvp}: </span>
                            <span className="text-[#9b1c22]">{ms.mvpName}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Fullscreen Lightbox for Champion Photo */}
      {zoomedChampion && (
        <div
          className="fixed inset-0 z-50 bg-[#050e1a]/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomedChampion(null)}
        >
          <div
            className="relative max-w-4xl w-full max-h-[92vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedChampion(null)}
              className="absolute -top-2 -right-2 z-10 w-10 h-10 rounded-full bg-white text-[#0e2847] hover:bg-[#9b1c22] hover:text-white flex items-center justify-center shadow-lg cursor-pointer transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={assetUrl(zoomedChampion.photo)}
              alt={`${zoomedChampion.year} OCGB Club Champion ${zoomedChampion.name}`}
              className="max-h-[80vh] w-auto max-w-full rounded-xl object-contain shadow-2xl border-2 border-[#e6c98a]/60"
            />
            <div className="mt-3 px-4 py-2 rounded-full bg-[#0e2847]/90 border border-[#e6c98a]/40 text-white text-xs sm:text-sm font-bold text-center">
              🏆 {zoomedChampion.year} OCGB Club Champion · {zoomedChampion.name} ({zoomedChampion.score}) — {zoomedChampion.courseEn}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
