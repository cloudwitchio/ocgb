import React, { useCallback, useEffect, useState } from 'react';
import { BackgroundMusicPlayer } from './components/BackgroundMusicPlayer';
import { BoardPage, type BoardHubSection } from './components/BoardPage';
import { DonationMarquee } from './components/DonationMarquee';
import { Footer } from './components/Footer';
import { HistoryPage } from './components/HistoryPage';
import { HomePage } from './components/HomePage';
import { LeaderboardPage } from './components/LeaderboardPage';
import { LoginModal, TournamentModal } from './components/Modals';
import { Navbar } from './components/Navbar';
import { MemberWitbModal, PlayersPage } from './components/PlayersPage';
import { ResultsPage, SchedulePage } from './components/ScheduleResultsPages';
import { TeamsPage } from './components/TeamsPage';
import { TRANSLATIONS, type Lang } from './i18n/translations';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { assetUrl } from './utils/assetUrl';
import {
  buildRoutePath,
  parseLocationToRoute,
  type HistorySection,
  type ResultsSeason,
  type RouteState,
  type StandingsDivision,
} from './utils/router';
import {
  api,
  type BoardPost,
  type Donation,
  type GalleryPhoto,
  type HistoryMilestone,
  type LeadershipMember,
  type Member,
  type NavTab,
  type NewsSyncLog,
  type ProLeaderboard,
  type Team,
  type TeamId,
  type Tournament,
} from './types/api';

const LANG_KEY = 'ocgb_lang';
const LARGE_TEXT_KEY = 'ocgb_large_text';

export const App: React.FC = () => {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'kr' ? 'kr' : 'en';
  });
  const [largeText, setLargeText] = useState<boolean>(
    () => localStorage.getItem(LARGE_TEXT_KEY) === 'true',
  );

  const [initialRoute] = useState<RouteState>(() =>
    parseLocationToRoute(window.location.pathname),
  );
  const [activeTab, setActiveTab] = useState<NavTab>(initialRoute.tab);
  const [historySection, setHistorySection] = useState<HistorySection>(
    initialRoute.historySection,
  );
  const [standingsDivision, setStandingsDivision] = useState<StandingsDivision>(
    initialRoute.standingsDivision,
  );
  const [resultsSeason, setResultsSeason] = useState<ResultsSeason>(initialRoute.resultsSeason);
  const [scheduleScrollTarget, setScheduleScrollTarget] = useState<
    'talega-opener-field' | undefined
  >(initialRoute.scrollTarget);
  const [boardSection, setBoardSection] = useState<BoardHubSection>(initialRoute.boardSection);
  const [boardTourKey, setBoardTourKey] = useState<string>('pga');
  const [boardInitialPostId, setBoardInitialPostId] = useState<string | null>(null);
  const [galleryInitialPhotoId, setGalleryInitialPhotoId] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<TeamId>(initialRoute.teamId);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [activeTournamentId, setActiveTournamentId] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<Member | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [leadership, setLeadership] = useState<LeadershipMember[]>([]);
  const [milestones, setMilestones] = useState<HistoryMilestone[]>([]);
  const [posts, setPosts] = useState<BoardPost[]>([]);
  const [proLeaderboards, setProLeaderboards] = useState<ProLeaderboard[]>([]);
  const [lastNewsSync, setLastNewsSync] = useState<NewsSyncLog | null>(null);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang === 'kr' ? 'ko' : 'en';
  }, [lang]);

  useEffect(() => {
    localStorage.setItem(LARGE_TEXT_KEY, String(largeText));
    document.documentElement.classList.toggle('large-text', largeText);
  }, [largeText]);

  const loadAll = useCallback(async () => {
    try {
      const [meRes, teamsRes, membersRes, tournRes, galRes, histRes, boardRes, donRes] =
        await Promise.all([
          api.getMe(),
          api.getTeams(),
          api.getMembers(),
          api.getTournaments(),
          api.getGallery(),
          api.getHistory(),
          api.getBoard(),
          api.getDonations(),
        ]);
      setCurrentUser(meRes.user);
      setTeams(teamsRes);
      setMembers(membersRes);
      setTournaments(tournRes);
      setPhotos(galRes);
      setLeadership(histRes.leadership);
      setMilestones(histRes.milestones);
      setPosts(boardRes.posts);
      setProLeaderboards(boardRes.proLeaderboards ?? []);
      setLastNewsSync(boardRes.lastNewsSync);
      setDonations(donRes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const syncBrowserUrl = useCallback(
    (next: Partial<RouteState> & { tab: NavTab }, replace = false) => {
      const targetPath = buildRoutePath(next);
      if (window.location.pathname !== targetPath || window.location.search) {
        if (replace) {
          window.history.replaceState({}, '', targetPath);
        } else {
          window.history.pushState({}, '', targetPath);
        }
      }
    },
    [],
  );

  const applyRouteState = useCallback((next: RouteState, scroll = true) => {
    setActiveTab(next.tab);
    setHistorySection(next.historySection);
    setSelectedTeamId(next.teamId);
    setStandingsDivision(next.standingsDivision);
    setResultsSeason(next.resultsSeason);
    setBoardSection(next.boardSection);
    setScheduleScrollTarget(next.scrollTarget);

    if (scroll) {
      if (next.tab === 'schedule' && next.scrollTarget) {
        window.setTimeout(() => {
          const el = document.getElementById(next.scrollTarget!);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }, 70);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, []);

  const navigateRoute = useCallback(
    (partial: Partial<RouteState> & { tab: NavTab }, options?: { replace?: boolean; scroll?: boolean }) => {
      const normalizedTab: NavTab = partial.tab === 'gallery' ? 'board' : partial.tab;
      const merged: RouteState = {
        tab: normalizedTab,
        historySection: partial.historySection ?? historySection,
        teamId: partial.teamId ?? selectedTeamId,
        standingsDivision: partial.standingsDivision ?? standingsDivision,
        resultsSeason: partial.resultsSeason ?? resultsSeason,
        boardSection:
          partial.tab === 'gallery'
            ? 'gallery'
            : (partial.boardSection ?? boardSection),
        scrollTarget: partial.scrollTarget,
      };
      applyRouteState(merged, options?.scroll ?? true);
      syncBrowserUrl(merged, options?.replace ?? false);
    },
    [
      applyRouteState,
      boardSection,
      historySection,
      resultsSeason,
      selectedTeamId,
      standingsDivision,
      syncBrowserUrl,
    ],
  );

  // Sync browser Back / Forward buttons with full URL paths
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseLocationToRoute(window.location.pathname);
      applyRouteState(parsed, true);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyRouteState]);

  // Scroll cleanly on initial load if landed directly on /schedule/talega-opener
  useEffect(() => {
    if (loading || activeTab !== 'schedule' || !scheduleScrollTarget) return;
    window.setTimeout(() => {
      const el = document.getElementById(scheduleScrollTarget);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, [loading, activeTab, scheduleScrollTarget]);

  // Support deep-link URLs shared to Naver BAND (/?post=..., /board/club?post=..., /board/gallery?photo=..., /schedule?tournament=...)
  useEffect(() => {
    if (loading) return;
    const params = new URLSearchParams(window.location.search);
    const postParam = params.get('post');
    const photoParam = params.get('photo');
    const tournamentParam = params.get('tournament');
    if (!postParam && !photoParam && !tournamentParam) return;

    if (postParam) {
      const found = posts.find((p) => p.id === postParam);
      const sec: BoardHubSection = found?.isAutoNews ? 'news' : 'club';
      setBoardSection(sec);
      setBoardInitialPostId(postParam);
      setActiveTab('board');
      syncBrowserUrl({ tab: 'board', boardSection: sec }, true);
    } else if (photoParam) {
      setGalleryInitialPhotoId(photoParam);
      setBoardSection('gallery');
      setActiveTab('board');
      syncBrowserUrl({ tab: 'board', boardSection: 'gallery' }, true);
    } else if (tournamentParam) {
      setActiveTab('schedule');
      if (tournamentParam === 't1-talega') {
        setScheduleScrollTarget('talega-opener-field');
        syncBrowserUrl({ tab: 'schedule', scrollTarget: 'talega-opener-field' }, true);
      } else {
        setActiveTournamentId(tournamentParam);
        syncBrowserUrl({ tab: 'schedule' }, true);
      }
    }
  }, [loading, posts, syncBrowserUrl]);

  // Keep user session synchronized when returning from email verification or signing in/out
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'SIGNED_OUT') {
        void loadAll();
      }
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadAll]);

  const refreshGallery = useCallback(async () => {
    const galRes = await api.getGallery();
    setPhotos(galRes);
  }, []);

  const refreshBoard = useCallback(async () => {
    const boardRes = await api.getBoard();
    setPosts(boardRes.posts);
    setProLeaderboards(boardRes.proLeaderboards ?? []);
    setLastNewsSync(boardRes.lastNewsSync);
  }, []);

  const refreshTournaments = useCallback(async () => {
    const tournRes = await api.getTournaments();
    setTournaments(tournRes);
  }, []);

  const refreshDonations = useCallback(async () => {
    const donRes = await api.getDonations();
    setDonations(donRes);
  }, []);

  const handleSelectTeam = (teamId: TeamId) => {
    navigateRoute({ tab: 'teams', teamId });
  };

  const handleSelectMember = (member: Member) => {
    setSelectedMember(member);
  };

  const handleOpenClubBoard = (postId?: string) => {
    setBoardInitialPostId(postId ?? null);
    navigateRoute({ tab: 'board', boardSection: 'club' });
  };

  const handleOpenNewsSection = (postId?: string) => {
    setBoardInitialPostId(postId ?? null);
    navigateRoute({ tab: 'board', boardSection: 'news' });
  };

  const handleOpenTourLeaderboard = (tourKey?: string) => {
    if (tourKey) setBoardTourKey(tourKey);
    setBoardInitialPostId(null);
    navigateRoute({ tab: 'board', boardSection: 'leaderboard' });
  };

  const handleNavigate = (tab: NavTab) => {
    if (tab === 'gallery') {
      navigateRoute({ tab: 'board', boardSection: 'gallery' });
      return;
    }
    if (tab === 'board') {
      navigateRoute({ tab: 'board', boardSection: 'club' });
      return;
    }
    if (tab === 'schedule') {
      navigateRoute({ tab: 'schedule', scrollTarget: undefined });
      return;
    }
    navigateRoute({ tab });
  };

  const handleOpenGalleryPhoto = (photoId?: string) => {
    setGalleryInitialPhotoId(photoId ?? null);
    navigateRoute({ tab: 'board', boardSection: 'gallery' });
  };

  const handleOpenTalegaField = () => {
    navigateRoute({ tab: 'schedule', scrollTarget: 'talega-opener-field' });
  };

  const handleToggleRegister = async (tournamentId: string) => {
    const res = await api.toggleRsvp(tournamentId);
    await refreshTournaments();
    notify(
      res.isRegistered
        ? lang === 'kr'
          ? '대회 참가 신청(RSVP)이 완료되었습니다!'
          : 'Tournament RSVP confirmed!'
        : lang === 'kr'
          ? '대회 참가 신청이 취소되었습니다.'
          : 'Tournament RSVP cancelled.',
    );
  };

  const handleAuthenticated = async (user: Member) => {
    setCurrentUser(user);
    await loadAll();
    notify(
      lang === 'kr'
        ? `${user.name}님 환영합니다! (자동 로그인 유지)`
        : `Welcome back, ${user.name}!`,
    );
  };

  const handleLogout = async () => {
    await api.logout();
    setCurrentUser(null);
    if (activeTab === 'history' && historySection === 'account') {
      navigateRoute({ tab: 'history', historySection: 'board' }, { replace: true });
    }
    await loadAll();
    notify(lang === 'kr' ? '로그아웃 되었습니다.' : 'Signed out.');
  };

  const handleMemberUpdated = (updated: Member) => {
    setMembers((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    if (currentUser?.id === updated.id) {
      setCurrentUser(updated);
    }
  };

  const currentRoute: RouteState = {
    tab: activeTab,
    historySection,
    teamId: selectedTeamId,
    standingsDivision,
    resultsSeason,
    boardSection,
    scrollTarget: scheduleScrollTarget,
  };

  const activeTournament = tournaments.find((t) => t.id === activeTournamentId) ?? null;
  const clubPosts = posts.filter((p) => !p.isAutoNews);
  const latestNews = posts.filter((p) => p.isAutoNews);
  const tr = TRANSLATIONS[lang];

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      <DonationMarquee
        lang={lang}
        donations={donations}
        currentUser={currentUser}
        onRefresh={refreshDonations}
        onNotify={notify}
      />

      <Navbar
        activeTab={activeTab}
        currentRoute={currentRoute}
        onNavigate={handleNavigate}
        onNavigateRoute={(r) => navigateRoute(r)}
        onOpenLogin={() => setLoginOpen(true)}
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenMyWitb={() => {
          if (currentUser) handleSelectMember(currentUser);
        }}
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'kr' : 'en'))}
        largeText={largeText}
        onToggleLargeText={() => setLargeText((prev) => !prev)}
      />

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center py-28 gap-4">
          <img
            src={assetUrl('/assets/emblem-ocgb.png')}
            alt="OCGB"
            className="w-20 h-20 object-contain animate-pulse"
          />
          <p className="text-sm font-bold text-[#0e2847] tracking-wide">{tr.common.loading}</p>
        </div>
      ) : (
        <main className="flex-1">
          {activeTab === 'home' && (
            <HomePage
              lang={lang}
              teams={teams}
              members={members}
              tournaments={tournaments}
              photos={photos}
              clubPosts={clubPosts}
              latestNews={latestNews}
              proLeaderboards={proLeaderboards}
              onNavigate={handleNavigate}
              onSelectTeam={handleSelectTeam}
              onOpenTournament={(t) => setActiveTournamentId(t.id)}
              onOpenTalegaField={handleOpenTalegaField}
              onSelectMember={handleSelectMember}
              onOpenClubBoard={handleOpenClubBoard}
              onOpenNewsSection={handleOpenNewsSection}
              onOpenTourLeaderboard={handleOpenTourLeaderboard}
              onOpenGalleryPhoto={handleOpenGalleryPhoto}
            />
          )}
          {activeTab === 'leaderboard' && (
            <LeaderboardPage
              lang={lang}
              teams={teams}
              members={members}
              divisionView={standingsDivision}
              onChangeDivisionView={(v) =>
                navigateRoute({ tab: 'leaderboard', standingsDivision: v }, { scroll: false })
              }
              onSelectTeam={handleSelectTeam}
              onSelectMember={handleSelectMember}
            />
          )}
          {activeTab === 'teams' && (
            <TeamsPage
              lang={lang}
              teams={teams}
              members={members}
              selectedTeamId={selectedTeamId}
              onSelectTeam={(tid) => navigateRoute({ tab: 'teams', teamId: tid }, { scroll: false })}
              onSelectMember={handleSelectMember}
              onNotify={notify}
            />
          )}
          {activeTab === 'players' && (
            <PlayersPage
              lang={lang}
              teams={teams}
              members={members}
              currentUser={currentUser}
              onSelectMember={setSelectedMember}
              onRefreshAll={loadAll}
              onNotify={notify}
            />
          )}
          {activeTab === 'schedule' && (
            <SchedulePage
              lang={lang}
              teams={teams}
              members={members}
              tournaments={tournaments}
              onOpenTournament={(t) => setActiveTournamentId(t.id)}
              onSelectMember={handleSelectMember}
              onNotify={notify}
            />
          )}
          {activeTab === 'results' && (
            <ResultsPage
              lang={lang}
              teams={teams}
              tournaments={tournaments}
              seasonTab={resultsSeason}
              onChangeSeasonTab={(s) =>
                navigateRoute({ tab: 'results', resultsSeason: s }, { scroll: false })
              }
            />
          )}
          {activeTab === 'history' && (
            <HistoryPage
              lang={lang}
              teams={teams}
              members={members}
              leadership={leadership}
              milestones={milestones}
              currentUser={currentUser}
              section={historySection}
              onChangeSection={(sec) =>
                navigateRoute({ tab: 'history', historySection: sec }, { scroll: false })
              }
              onSelectMember={handleSelectMember}
              onRequireLogin={() => setLoginOpen(true)}
              onNotify={notify}
            />
          )}
          {activeTab === 'board' && (
            <BoardPage
              lang={lang}
              posts={posts}
              photos={photos}
              proLeaderboards={proLeaderboards}
              lastNewsSync={lastNewsSync}
              currentUser={currentUser}
              initialSection={boardSection}
              initialTourKey={boardTourKey}
              initialPostId={boardInitialPostId}
              initialPhotoId={galleryInitialPhotoId}
              onChangeSection={(sec) =>
                navigateRoute({ tab: 'board', boardSection: sec }, { scroll: false })
              }
              onClearInitialPost={() => setBoardInitialPostId(null)}
              onClearInitialPhoto={() => setGalleryInitialPhotoId(null)}
              onRefresh={refreshBoard}
              onRefreshGallery={refreshGallery}
              onRequireLogin={() => setLoginOpen(true)}
              onNotify={notify}
            />
          )}
        </main>
      )}

      <Footer lang={lang} onNavigate={handleNavigate} />

      <TournamentModal
        lang={lang}
        tournament={activeTournament}
        currentUser={currentUser}
        onClose={() => setActiveTournamentId(null)}
        onToggleRegister={handleToggleRegister}
        onOpenTalegaField={handleOpenTalegaField}
        onRequireLogin={() => setLoginOpen(true)}
        onNotify={notify}
      />

      {selectedMember && (
        <MemberWitbModal
          key={selectedMember.id}
          lang={lang}
          member={selectedMember}
          team={selectedMember.teamId ? teams.find((t) => t.id === selectedMember.teamId) : undefined}
          canEdit={currentUser?.id === selectedMember.id || currentUser?.role === 'admin'}
          onClose={() => setSelectedMember(null)}
          onSaved={(updated, customMsg) => {
            handleMemberUpdated(updated);
            setSelectedMember(updated);
            notify(
              customMsg ??
                (lang === 'kr' ? '프로필 및 WITB가 저장되었습니다!' : 'Profile & WITB saved!'),
            );
          }}
        />
      )}

      <LoginModal
        lang={lang}
        open={loginOpen}
        members={members}
        onClose={() => setLoginOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      {/* Floating Persistent OCGB Theme Song Background Music Player */}
      <BackgroundMusicPlayer lang={lang} />

      {/* Floating Toast Feedback */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 px-5 py-3 rounded-xl bg-[#0e2847] text-white text-sm font-bold shadow-2xl border border-[#e6c98a]/40 animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
