import React, { useMemo, useState } from 'react';
import { ArrowRight, Award, Crown, History as HistoryIcon, Quote, Trophy } from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import type { HistoryMilestone, LeadershipMember, Member, Team } from '../types/api';

interface HistoryPageProps {
  lang: Lang;
  teams: Team[];
  members: Member[];
  leadership: LeadershipMember[];
  milestones: HistoryMilestone[];
  onSelectMember: (member: Member) => void;
}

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
  onSelectMember,
}) => {
  const tr = TRANSLATIONS[lang];
  const [selectedTerm, setSelectedTerm] = useState<number | 'all'>('all');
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
      {/* Header */}
      <div className="mb-8">
        <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
        <h1 className="font-editorial italic font-extrabold text-3xl sm:text-4xl text-[#0e2847]">
          {tr.history.title}
        </h1>
        <p className="text-sm text-[#39506a] mt-1 font-medium max-w-2xl">
          {tr.history.subtitle}
        </p>
      </div>

      {/* Section 1: 역대 운영진 프로필 */}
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

      {/* Section 2: League Timeline & Hall of Champions */}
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
    </div>
  );
};
