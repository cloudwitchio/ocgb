import React, { useCallback, useEffect, useState } from 'react';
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

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [boardSection, setBoardSection] = useState<BoardHubSection>('club');
  const [boardTourKey, setBoardTourKey] = useState<string>('pga');
  const [boardInitialPostId, setBoardInitialPostId] = useState<string | null>(null);
  const [galleryInitialPhotoId, setGalleryInitialPhotoId] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<TeamId>('white-tigers');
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

  // Support deep-link URLs shared to Naver BAND (/?post=..., /?photo=..., /?tournament=...)
  useEffect(() => {
    if (loading) return;
    const params = new URLSearchParams(window.location.search);
    const postParam = params.get('post');
    const photoParam = params.get('photo');
    const tournamentParam = params.get('tournament');
    if (!postParam && !photoParam && !tournamentParam) return;

    if (postParam) {
      const found = posts.find((p) => p.id === postParam);
      setBoardSection(found?.isAutoNews ? 'news' : 'club');
      setBoardInitialPostId(postParam);
      setActiveTab('board');
    } else if (photoParam) {
      setGalleryInitialPhotoId(photoParam);
      setBoardSection('gallery');
      setActiveTab('board');
    } else if (tournamentParam) {
      setActiveTournamentId(tournamentParam);
      setActiveTab('schedule');
    }

    // Clean query params so browser refresh stays clean
    const cleanUrl = `${window.location.pathname}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);
  }, [loading, posts]);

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
    setSelectedTeamId(teamId);
    setActiveTab('teams');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectMember = (member: Member) => {
    setSelectedMember(member);
  };

  const handleOpenClubBoard = (postId?: string) => {
    setBoardSection('club');
    setBoardInitialPostId(postId ?? null);
    setActiveTab('board');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenNewsSection = (postId?: string) => {
    setBoardSection('news');
    setBoardInitialPostId(postId ?? null);
    setActiveTab('board');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTourLeaderboard = (tourKey?: string) => {
    setBoardSection('leaderboard');
    if (tourKey) setBoardTourKey(tourKey);
    setBoardInitialPostId(null);
    setActiveTab('board');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (tab: NavTab) => {
    if (tab === 'gallery') {
      setBoardSection('gallery');
      setActiveTab('board');
      return;
    }
    if (tab === 'board') {
      setBoardSection('club');
    }
    setActiveTab(tab);
  };

  const handleOpenGalleryPhoto = (photoId?: string) => {
    setGalleryInitialPhotoId(photoId ?? null);
    setBoardSection('gallery');
    setActiveTab('board');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTalegaField = () => {
    setActiveTab('schedule');
    window.setTimeout(() => {
      const el = document.getElementById('talega-opener-field');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 60);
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
    await loadAll();
    notify(lang === 'kr' ? '로그아웃 되었습니다.' : 'Signed out.');
  };

  const handleMemberUpdated = (updated: Member) => {
    setMembers((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    if (currentUser?.id === updated.id) {
      setCurrentUser(updated);
    }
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
        onNavigate={handleNavigate}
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
              onSelectTeam={setSelectedTeamId}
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
            <ResultsPage lang={lang} teams={teams} tournaments={tournaments} />
          )}
          {activeTab === 'history' && (
            <HistoryPage
              lang={lang}
              teams={teams}
              members={members}
              leadership={leadership}
              milestones={milestones}
              onSelectMember={handleSelectMember}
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
