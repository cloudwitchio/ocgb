import type { BoardHubSection } from '../components/BoardPage';
import type { NavTab, TeamId } from '../types/api';

export type HistorySection = 'board' | 'champions' | 'account';
export type StandingsDivision = 'both' | 'gross' | 'net';
export type ResultsSeason = '2026' | '2027';

export interface RouteState {
  tab: NavTab;
  historySection: HistorySection;
  teamId: TeamId;
  standingsDivision: StandingsDivision;
  resultsSeason: ResultsSeason;
  boardSection: BoardHubSection;
  scrollTarget?: 'talega-opener-field';
}

export interface NavSubItem {
  id: string;
  labelEn: string;
  labelKr: string;
  descEn?: string;
  descKr?: string;
  path: string;
  route: Partial<RouteState> & { tab: NavTab };
  membersOnly?: boolean;
}

const VALID_TEAMS: TeamId[] = [
  'white-tigers',
  'blue-dragons',
  'red-phoenix',
  'black-tortoises',
];

export const DEFAULT_ROUTE: RouteState = {
  tab: 'home',
  historySection: 'board',
  teamId: 'white-tigers',
  standingsDivision: 'both',
  resultsSeason: '2026',
  boardSection: 'club',
};

export function getBasePrefix(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

export function buildRoutePath(state: Partial<RouteState> & { tab: NavTab }): string {
  const prefix = getBasePrefix();
  let sub = '/';

  switch (state.tab) {
    case 'home':
      sub = '/';
      break;
    case 'history':
      if (state.historySection === 'champions') sub = '/history/club-champions';
      else if (state.historySection === 'account') sub = '/history/account';
      else sub = '/history/board-members';
      break;
    case 'players':
      sub = '/members';
      break;
    case 'teams':
      sub = `/teams/${state.teamId || 'white-tigers'}`;
      break;
    case 'leaderboard':
      if (state.standingsDivision === 'gross') sub = '/standings/gross';
      else if (state.standingsDivision === 'net') sub = '/standings/net';
      else sub = '/standings';
      break;
    case 'schedule':
      sub = state.scrollTarget === 'talega-opener-field' ? '/schedule/talega-opener' : '/schedule';
      break;
    case 'results':
      sub = state.resultsSeason === '2027' ? '/results/2027' : '/results/2026';
      break;
    case 'gallery':
      sub = '/board/gallery';
      break;
    case 'board': {
      const sec = state.boardSection || 'club';
      if (sec === 'gallery') sub = '/board/gallery';
      else if (sec === 'news') sub = '/board/news';
      else if (sec === 'leaderboard') sub = '/board/tour';
      else sub = '/board/club';
      break;
    }
    default:
      sub = '/';
  }

  return `${prefix}${sub}` || '/';
}

export function parseLocationToRoute(pathname: string): RouteState {
  const prefix = getBasePrefix();
  let clean = pathname || '/';
  if (prefix && clean.startsWith(prefix)) {
    clean = clean.slice(prefix.length) || '/';
  }
  const parts = clean
    .toLowerCase()
    .split('/')
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0 || parts[0] === 'home') {
    return { ...DEFAULT_ROUTE, tab: 'home' };
  }

  const [first, second] = parts;

  if (first === 'history') {
    const historySection: HistorySection =
      second === 'club-champions' || second === 'champions'
        ? 'champions'
        : second === 'account' || second === 'accounting'
          ? 'account'
          : 'board';
    return { ...DEFAULT_ROUTE, tab: 'history', historySection };
  }

  if (first === 'members' || first === 'players') {
    return { ...DEFAULT_ROUTE, tab: 'players' };
  }

  if (first === 'teams') {
    const teamId: TeamId = VALID_TEAMS.includes(second as TeamId)
      ? (second as TeamId)
      : 'white-tigers';
    return { ...DEFAULT_ROUTE, tab: 'teams', teamId };
  }

  if (first === 'standings' || first === 'leaderboard') {
    const standingsDivision: StandingsDivision =
      second === 'gross' ? 'gross' : second === 'net' ? 'net' : 'both';
    return { ...DEFAULT_ROUTE, tab: 'leaderboard', standingsDivision };
  }

  if (first === 'schedule') {
    const scrollTarget =
      second === 'talega-opener' || second === 'talega' ? 'talega-opener-field' : undefined;
    return { ...DEFAULT_ROUTE, tab: 'schedule', scrollTarget };
  }

  if (first === 'results') {
    const resultsSeason: ResultsSeason = second === '2027' ? '2027' : '2026';
    return { ...DEFAULT_ROUTE, tab: 'results', resultsSeason };
  }

  if (first === 'gallery') {
    return { ...DEFAULT_ROUTE, tab: 'board', boardSection: 'gallery' };
  }

  if (first === 'board') {
    let boardSection: BoardHubSection = 'club';
    if (second === 'gallery') boardSection = 'gallery';
    else if (second === 'news') boardSection = 'news';
    else if (second === 'tour' || second === 'leaderboard') boardSection = 'leaderboard';
    return { ...DEFAULT_ROUTE, tab: 'board', boardSection };
  }

  return { ...DEFAULT_ROUTE, tab: 'home' };
}

export const NAV_SUBMENUS: Partial<Record<NavTab, NavSubItem[]>> = {
  history: [
    {
      id: 'history-board',
      labelEn: 'Board Members',
      labelKr: '역대 임원진 (Board Members)',
      descEn: '1st – 4th Term Leadership',
      descKr: '1기 ~ 4기 운영진 소개',
      path: '/history/board-members',
      route: { tab: 'history', historySection: 'board' },
    },
    {
      id: 'history-champions',
      labelEn: 'Club Champions',
      labelKr: '역대 클럽 챔피언 (Club Champions)',
      descEn: '2025 · 2026 Championship Honor Roll',
      descKr: '2025 · 2026 역대 챔피언 명예의 전당',
      path: '/history/club-champions',
      route: { tab: 'history', historySection: 'champions' },
    },
    {
      id: 'history-account',
      labelEn: 'Club Account',
      labelKr: '클럽 회계 (Account)',
      descEn: 'Members-Only Ledger & Receipts',
      descKr: '회원 전용 회비 · 후원 · 그린피 출납부',
      path: '/history/account',
      route: { tab: 'history', historySection: 'account' },
      membersOnly: true,
    },
  ],
  teams: [
    {
      id: 'team-white-tigers',
      labelEn: 'White Tigers (백호)',
      labelKr: '백호 · White Tigers',
      descEn: 'Captain Jonathan Cho · Talega',
      descKr: '캡틴 Jonathan Cho · Talega',
      path: '/teams/white-tigers',
      route: { tab: 'teams', teamId: 'white-tigers' },
    },
    {
      id: 'team-blue-dragons',
      labelEn: 'Blue Dragons (청룡)',
      labelKr: '청룡 · Blue Dragons',
      descEn: 'Captain Kiho Choi · Coyote Hills',
      descKr: '캡틴 Kiho Choi · Coyote Hills',
      path: '/teams/blue-dragons',
      route: { tab: 'teams', teamId: 'blue-dragons' },
    },
    {
      id: 'team-red-phoenix',
      labelEn: 'Red Phoenix (주작)',
      labelKr: '주작 · Red Phoenix',
      descEn: 'Captain Eric Lee · Strawberry Farms',
      descKr: '캡틴 Eric Lee · Strawberry Farms',
      path: '/teams/red-phoenix',
      route: { tab: 'teams', teamId: 'red-phoenix' },
    },
    {
      id: 'team-black-tortoises',
      labelEn: 'Black Tortoises (현무)',
      labelKr: '현무 · Black Tortoises',
      descEn: 'Captain Ilam Park · Tijeras Creek',
      descKr: '캡틴 Ilam Park · Tijeras Creek',
      path: '/teams/black-tortoises',
      route: { tab: 'teams', teamId: 'black-tortoises' },
    },
  ],
  leaderboard: [
    {
      id: 'standings-all',
      labelEn: 'Team & All Standings',
      labelKr: '팀 + 개인 전체 순위',
      path: '/standings',
      route: { tab: 'leaderboard', standingsDivision: 'both' },
    },
    {
      id: 'standings-gross',
      labelEn: 'Individual Gross',
      labelKr: '개인 Gross 순위',
      path: '/standings/gross',
      route: { tab: 'leaderboard', standingsDivision: 'gross' },
    },
    {
      id: 'standings-net',
      labelEn: 'Individual Net',
      labelKr: '개인 Net 순위',
      path: '/standings/net',
      route: { tab: 'leaderboard', standingsDivision: 'net' },
    },
  ],
  schedule: [
    {
      id: 'schedule-talega',
      labelEn: 'Jan Talega Opener (28 Players)',
      labelKr: '1월 Talega 개막전 명단 (28명)',
      descEn: 'Sat Jan 16 · 10:40 AM · Top 4 Net Team Scoring',
      descKr: '1월 16일(토) · 10:40 AM · 상위 4인 NET 합산',
      path: '/schedule/talega-opener',
      route: { tab: 'schedule', scrollTarget: 'talega-opener-field' },
    },
    {
      id: 'schedule-all',
      labelEn: '2027 Full Season Schedule',
      labelKr: '2027 전체 정규 시즌 일정',
      path: '/schedule',
      route: { tab: 'schedule' },
    },
  ],
  results: [
    {
      id: 'results-2026',
      labelEn: '2026 Season Results',
      labelKr: '2026 시즌 월별 결과',
      descEn: 'Jan – Dec 2026 Full Scorecards',
      descKr: '1월 ~ 12월 전체 스코어카드',
      path: '/results/2026',
      route: { tab: 'results', resultsSeason: '2026' },
    },
    {
      id: 'results-2027',
      labelEn: '2027 Season Results',
      labelKr: '2027 시즌 결과',
      path: '/results/2027',
      route: { tab: 'results', resultsSeason: '2027' },
    },
  ],
  board: [
    {
      id: 'board-club',
      labelEn: 'Club Board',
      labelKr: '동호회 게시판',
      descEn: 'Announcements, Reviews & Tips',
      descKr: '공지 · 라운드 후기 · 골프 팁',
      path: '/board/club',
      route: { tab: 'board', boardSection: 'club' },
    },
    {
      id: 'board-gallery',
      labelEn: 'Photo Gallery',
      labelKr: '포토 갤러리',
      descEn: 'Tournament Photos & Videos',
      descKr: '토너먼트 사진 · 동영상 앨범',
      path: '/board/gallery',
      route: { tab: 'board', boardSection: 'gallery' },
    },
    {
      id: 'board-news',
      labelEn: 'Daily Golf News',
      labelKr: '데일리 골프 뉴스',
      descEn: 'KR & US Daily Golf Feed',
      descKr: '매일 자동 업데이트 한·미 골프 뉴스',
      path: '/board/news',
      route: { tab: 'board', boardSection: 'news' },
    },
    {
      id: 'board-tour',
      labelEn: 'Pro Tour Leaderboard',
      labelKr: '프로 투어 리더보드',
      descEn: 'PGA · LPGA · KPGA · KLPGA · DP',
      descKr: 'PGA · LPGA · KPGA · KLPGA · DP',
      path: '/board/tour',
      route: { tab: 'board', boardSection: 'leaderboard' },
    },
  ],
};
