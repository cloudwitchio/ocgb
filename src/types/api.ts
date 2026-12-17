import { assetUrl } from '../utils/assetUrl';

export type TeamId = 'white-tigers' | 'blue-dragons' | 'red-phoenix' | 'black-tortoises';

export type NavTab =
  | 'home'
  | 'leaderboard'
  | 'teams'
  | 'players'
  | 'schedule'
  | 'results'
  | 'gallery'
  | 'history'
  | 'board';

export interface Team {
  id: TeamId;
  name: string;
  koreanName: string;
  hanja: string;
  directionEn: string;
  directionKr: string;
  elementEn: string;
  elementKr: string;
  rank: number;
  wins: number;
  losses: number;
  ties: number;
  points: number;
  recordLabel: string;
  badgeText?: string;
  captain: string;
  homeCourse: string;
  mottoEn: string;
  mottoKr: string;
  descriptionEn: string;
  descriptionKr: string;
  emblem: string;
  accentColor: string;
  borderColor: string;
  pillBg: string;
  softBg: string;
  cloudTint: string;
  memberCount: number;
}

export interface MemberWitb {
  driver: string;
  wood: string;
  hybrid: string;
  irons: string;
  wedges: string;
  putter: string;
  ball: string;
  bag: string;
}

export interface MemberGhin {
  number: string;
  index: number;
  club: string;
  expireDate: string;
  status: 'active' | 'expiring_soon' | 'expired' | 'unlinked';
  lastSynced: string;
}

export interface Member {
  id: string;
  memberNo: number;
  email: string;
  role: string;
  rank: number;
  name: string;
  koreanName: string;
  teamId: TeamId;
  titleEn: string;
  titleKr: string;
  joinedYear: number;
  profilePhoto: string;
  handicap: number;
  rounds: number;
  total: number;
  toPar: number;
  avgScore: number;
  bestRound: number;
  birdies: number;
  roundScores: number[];
  favoriteCourse: string;
  bioEn: string;
  bioKr: string;
  witb: MemberWitb;
  ghin: MemberGhin;
}

export interface Tournament {
  id: string;
  number: number;
  name: string;
  nameKr: string;
  course: string;
  location: string;
  dayOfWeek: string;
  month: string;
  day: string;
  fullDate: string;
  fullDateKr: string;
  par: number;
  yardage: string;
  format: string;
  formatKr: string;
  field: string;
  pointsType: string;
  status: 'completed' | 'upcoming' | 'scheduled';
  image: string;
  teeTime: string;
  entryFee: string;
  teamChampionId?: TeamId;
  individualChampion?: {
    name: string;
    toPar: number;
    score: number;
    teamId: TeamId;
  };
  highlights: string[];
  topScores: {
    rank: number;
    player: string;
    teamId: TeamId;
    score: number;
    toPar: number;
  }[];
  rsvpCount: number;
  isRegistered: boolean;
}

export interface GalleryComment {
  id: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface GalleryPhoto {
  id: string;
  titleEn: string;
  titleKr: string;
  captionEn: string;
  captionKr: string;
  album: string;
  eventDate: string;
  imageUrl: string;
  photographer: string;
  likesCount: number;
  likedByMe: boolean;
  comments: GalleryComment[];
}

export interface LeadershipMember {
  id: string;
  termNumber: number;
  termLabelEn: string;
  termLabelKr: string;
  years: string;
  roleEn: string;
  roleKr: string;
  name: string;
  koreanName: string;
  teamId: TeamId;
  photoUrl: string;
  quoteEn: string;
  quoteKr: string;
  achievementsEn: string;
  achievementsKr: string;
}

export interface HistoryMilestone {
  id: string;
  year: string;
  seasonLabelEn: string;
  seasonLabelKr: string;
  titleEn: string;
  titleKr: string;
  descriptionEn: string;
  descriptionKr: string;
  championTeamId: TeamId | null;
  mvpName: string | null;
}

export interface ProLeaderboardRow {
  pos: number;
  player: string;
  country: string;
  score: string;
  rounds: string[];
}

export interface ProTourScheduleItem {
  name: string;
  startDate: string;
  endDate: string;
  status: 'completed' | 'live' | 'upcoming';
  isMajor: boolean;
}

export interface ProLeaderboard {
  tourKey: string;
  tourName: string;
  eventName: string;
  courseName: string;
  statusText: string;
  eventDate: string;
  updatedAt: string;
  leaders: ProLeaderboardRow[];
  schedule?: ProTourScheduleItem[];
}

export interface BoardPost {
  id: string;
  category: string;
  newsTag?: string;
  newsLang?: string;
  title: string;
  content: string;
  authorId: string | null;
  authorName: string;
  authorTeamId: TeamId | null;
  sourceName: string | null;
  sourceUrl: string | null;
  imageUrl: string | null;
  isPinned: boolean;
  isAutoNews: boolean;
  views: number;
  publishedAt: string;
  likesCount: number;
  likedByMe: boolean;
  comments: GalleryComment[];
}

export interface NewsSyncLog {
  ran_at: string;
  status: string;
  added_count: number;
  message: string;
}

export interface Donation {
  id: string;
  donorName: string;
  noteEn: string;
  noteKr: string;
  donatedAt: string;
  displayOrder: number;
}

export function formatToPar(toPar: number): string {
  if (toPar === 0) return 'E';
  return toPar > 0 ? `+${toPar}` : `${toPar}`;
}

interface StaticBundle {
  generatedAt: string;
  teams: Team[];
  members: Member[];
  tournaments: Tournament[];
  gallery: GalleryPhoto[];
  history: { leadership: LeadershipMember[]; milestones: HistoryMilestone[] };
  board: { lastNewsSync: NewsSyncLog | null; proLeaderboards?: ProLeaderboard[]; posts: BoardPost[] };
  donations?: Donation[];
}

const STATIC_STORE_KEY = 'ocgb_static_store_v10';
const STATIC_USER_KEY = 'ocgb_static_user_id_v10';

let backendModePromise: Promise<'backend' | 'static'> | null = null;
let staticStoreCache: StaticBundle | null = null;

function computeGhinStatus(
  ghinNumber: string,
  expireDate: string,
): MemberGhin['status'] {
  if (!ghinNumber.trim()) return 'unlinked';
  if (!expireDate.trim()) return 'active';
  const expMs = Date.parse(`${expireDate}T23:59:59Z`);
  if (Number.isNaN(expMs)) return 'active';
  const diffDays = (expMs - Date.now()) / (1000 * 60 * 60 * 24);
  if (diffDays < 0) return 'expired';
  if (diffDays <= 30) return 'expiring_soon';
  return 'active';
}

function normalizeTeam(t: Team): Team {
  return { ...t, emblem: assetUrl(t.emblem) };
}

function normalizeMember(m: Member): Member {
  return { ...m, profilePhoto: assetUrl(m.profilePhoto) };
}

function normalizeTournament(t: Tournament): Tournament {
  return { ...t, image: assetUrl(t.image) };
}

function normalizePhoto(p: GalleryPhoto): GalleryPhoto {
  return { ...p, imageUrl: assetUrl(p.imageUrl) };
}

function normalizePost(p: BoardPost): BoardPost {
  return { ...p, imageUrl: p.imageUrl ? assetUrl(p.imageUrl) : null };
}

async function detectMode(): Promise<'backend' | 'static'> {
  if (!backendModePromise) {
    backendModePromise = (async () => {
      try {
        const res = await fetch('/api/health', { credentials: 'include' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          return 'backend';
        }
      } catch {
        // Static hosting fallback (GitHub Pages)
      }
      return 'static';
    })();
  }
  return backendModePromise;
}

async function loadStaticStore(): Promise<StaticBundle> {
  if (staticStoreCache) return staticStoreCache;

  const base = import.meta.env.BASE_URL || '/';
  // Always fetch latest deployed static-data.json so daily automated golf news & leaderboards
  // are never shadowed by stale localStorage cache, then merge any local user-authored edits!
  const cacheBust = Math.floor(Date.now() / 60000);
  const res = await fetch(`${base}static-data.json?v=${cacheBust}`);
  if (!res.ok) {
    throw new Error('Failed to load static league snapshot.');
  }
  const fresh = (await res.json()) as StaticBundle;

  const savedRaw = localStorage.getItem(STATIC_STORE_KEY);
  if (savedRaw) {
    try {
      const saved = JSON.parse(savedRaw) as StaticBundle;
      // Preserve local user-written club posts while always using fresh auto-news & pro leaderboards
      const freshIds = new Set(fresh.board.posts.map((p) => p.id));
      const userPosts = (saved.board?.posts ?? []).filter(
        (p) => !p.isAutoNews && !freshIds.has(p.id),
      );
      fresh.board.posts = [...userPosts, ...fresh.board.posts];
      if (saved.tournaments?.length) {
        const rsvpMap = new Map(saved.tournaments.map((t) => [t.id, t]));
        fresh.tournaments = fresh.tournaments.map((t) => {
          const prev = rsvpMap.get(t.id);
          return prev ? { ...t, isRegistered: prev.isRegistered, rsvpCount: prev.rsvpCount } : t;
        });
      }
    } catch {
      localStorage.removeItem(STATIC_STORE_KEY);
    }
  }

  staticStoreCache = fresh;
  try {
    localStorage.setItem(STATIC_STORE_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore quota limits
  }
  return fresh;
}

function saveStaticStore(store: StaticBundle) {
  staticStoreCache = store;
  try {
    localStorage.setItem(STATIC_STORE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota limits
  }
}

function getStaticUserId(): string | null {
  return localStorage.getItem(STATIC_USER_KEY) || sessionStorage.getItem(STATIC_USER_KEY);
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getMe: async () => {
    if ((await detectMode()) === 'backend') {
      const res = await request<{ authenticated: boolean; user: Member | null }>('/api/auth/me');
      return { ...res, user: res.user ? normalizeMember(res.user) : null };
    }
    const store = await loadStaticStore();
    const uid = getStaticUserId();
    const user = uid ? store.members.find((m) => m.id === uid) ?? null : null;
    return { authenticated: Boolean(user), user: user ? normalizeMember(user) : null };
  },

  login: async (email: string, password: string, rememberMe: boolean) => {
    if ((await detectMode()) === 'backend') {
      const res = await request<{ authenticated: boolean; rememberMe: boolean; user: Member }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password, rememberMe }),
        },
      );
      return { ...res, user: normalizeMember(res.user) };
    }
    const store = await loadStaticStore();
    const found = store.members.find((m) => m.email.toLowerCase() === email.trim().toLowerCase());
    if (!found || password.length < 4) {
      throw new Error('Invalid email or password. (Demo password: ocgb2025)');
    }
    if (rememberMe) {
      localStorage.setItem(STATIC_USER_KEY, found.id);
      sessionStorage.removeItem(STATIC_USER_KEY);
    } else {
      sessionStorage.setItem(STATIC_USER_KEY, found.id);
      localStorage.removeItem(STATIC_USER_KEY);
    }
    return { authenticated: true, rememberMe, user: normalizeMember(found) };
  },

  register: async (payload: {
    name: string;
    koreanName: string;
    email: string;
    password: string;
    teamId: TeamId;
    handicap: number;
  }) => {
    if ((await detectMode()) === 'backend') {
      const res = await request<{ authenticated: boolean; user: Member }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return { ...res, user: normalizeMember(res.user) };
    }
    const store = await loadStaticStore();
    const newMember: Member = {
      id: `${payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}`,
      memberNo: 1051 + store.members.length,
      email: payload.email.trim().toLowerCase(),
      role: 'member',
      rank: store.members.length + 1,
      name: payload.name.trim(),
      koreanName: payload.koreanName.trim() || payload.name.trim(),
      teamId: payload.teamId,
      titleEn: '',
      titleKr: '',
      joinedYear: 2025,
      profilePhoto: '/assets/emblem-ocgb.png',
      handicap: payload.handicap,
      rounds: 0,
      total: 0,
      toPar: 0,
      avgScore: 0,
      bestRound: 0,
      birdies: 0,
      roundScores: [],
      favoriteCourse: 'Pelican Hill Golf Club',
      bioEn: 'New 2025 OCGB member!',
      bioKr: '2025년 OCGB 신규 정회원입니다!',
      witb: {
        driver: 'Titleist GT2 10°',
        wood: 'Titleist GT2 15° 3W',
        hybrid: 'Titleist TSR2 21°',
        irons: 'Titleist T150 5-PW',
        wedges: 'Vokey SM10 52°/56°/60°',
        putter: 'Scotty Cameron Newport 2',
        ball: 'Titleist Pro V1',
        bag: 'Vessel Player IV Stand',
      },
      ghin: {
        number: String(10490000 + store.members.length),
        index: payload.handicap,
        club: 'OCGB Korean Golf League (SCGA)',
        expireDate: '2027-12-31',
        status: 'active',
        lastSynced: new Date().toISOString(),
      },
    };
    store.members.push(newMember);
    saveStaticStore(store);
    localStorage.setItem(STATIC_USER_KEY, newMember.id);
    return { authenticated: true, user: normalizeMember(newMember) };
  },

  logout: async () => {
    if ((await detectMode()) === 'backend') {
      return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    }
    localStorage.removeItem(STATIC_USER_KEY);
    sessionStorage.removeItem(STATIC_USER_KEY);
    return { ok: true };
  },

  getTeams: async () => {
    if ((await detectMode()) === 'backend') {
      const list = await request<Team[]>('/api/teams');
      return list.map(normalizeTeam);
    }
    const store = await loadStaticStore();
    return store.teams.map((t) => ({
      ...normalizeTeam(t),
      memberCount: store.members.filter((m) => m.teamId === t.id).length,
    }));
  },

  getMembers: async (params?: { teamId?: string; q?: string }) => {
    if ((await detectMode()) === 'backend') {
      const qs = new URLSearchParams();
      if (params?.teamId) qs.set('teamId', params.teamId);
      if (params?.q) qs.set('q', params.q);
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      const list = await request<Member[]>(`/api/members${suffix}`);
      return list.map(normalizeMember);
    }
    const store = await loadStaticStore();
    return store.members.map(normalizeMember);
  },

  updateMyWitb: async (
    payload: MemberWitb & {
      favoriteCourse: string;
      bioEn: string;
      bioKr: string;
      handicap: number;
    },
  ) => {
    if ((await detectMode()) === 'backend') {
      const updated = await request<Member>('/api/members/me/witb', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      return normalizeMember(updated);
    }
    const store = await loadStaticStore();
    const uid = getStaticUserId();
    const idx = store.members.findIndex((m) => m.id === uid);
    if (idx === -1) throw new Error('Please sign in first.');
    store.members[idx] = {
      ...store.members[idx],
      favoriteCourse: payload.favoriteCourse,
      bioEn: payload.bioEn,
      bioKr: payload.bioKr,
      handicap: payload.handicap,
      witb: {
        driver: payload.driver,
        wood: payload.wood,
        hybrid: payload.hybrid,
        irons: payload.irons,
        wedges: payload.wedges,
        putter: payload.putter,
        ball: payload.ball,
        bag: payload.bag,
      },
    };
    saveStaticStore(store);
    return normalizeMember(store.members[idx]);
  },

  uploadMyPhoto: async (file: File) => {
    if ((await detectMode()) === 'backend') {
      const fd = new FormData();
      fd.append('photo', file);
      const updated = await request<Member>('/api/members/me/photo', { method: 'POST', body: fd });
      return normalizeMember(updated);
    }
    const store = await loadStaticStore();
    const uid = getStaticUserId();
    const idx = store.members.findIndex((m) => m.id === uid);
    if (idx === -1) throw new Error('Please sign in first.');
    const dataUrl = await fileToDataUrl(file);
    store.members[idx] = { ...store.members[idx], profilePhoto: dataUrl };
    saveStaticStore(store);
    return normalizeMember(store.members[idx]);
  },

  syncMemberGhin: async (
    targetId: string,
    payload: {
      ghinNumber: string;
      ghinIndex?: number;
      ghinExpireDate?: string;
      ghinClub?: string;
      mode: 'api' | 'manual';
    },
  ) => {
    if ((await detectMode()) === 'backend') {
      const res = await request<{
        member: Member;
        syncSource: 'usga_api' | 'scga_sandbox' | 'manual';
        apiConfigured: boolean;
        note: string;
      }>(`/api/members/${encodeURIComponent(targetId)}/ghin/sync`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return { ...res, member: normalizeMember(res.member) };
    }
    const store = await loadStaticStore();
    const uid = getStaticUserId();
    const resolvedId = targetId === 'me' ? uid : targetId;
    const idx = store.members.findIndex((m) => m.id === resolvedId);
    if (idx === -1) throw new Error('Member not found.');
    const nextIndex = Number.isFinite(Number(payload.ghinIndex))
      ? Number(payload.ghinIndex)
      : store.members[idx].handicap;
    const nextExp = payload.ghinExpireDate || store.members[idx].ghin.expireDate || '2027-12-31';
    const nextNum = payload.ghinNumber.replace(/[^0-9]/g, '');
    store.members[idx] = {
      ...store.members[idx],
      handicap: nextIndex,
      ghin: {
        number: nextNum,
        index: nextIndex,
        club: payload.ghinClub || store.members[idx].ghin.club,
        expireDate: nextExp,
        status: computeGhinStatus(nextNum, nextExp),
        lastSynced: new Date().toISOString(),
      },
    };
    saveStaticStore(store);
    return {
      member: normalizeMember(store.members[idx]),
      syncSource: (payload.mode === 'api' ? 'scga_sandbox' : 'manual') as 'scga_sandbox' | 'manual',
      apiConfigured: false,
      note: 'Saved in browser storage (Static GitHub Pages mode).',
    };
  },

  importGhinCsv: async (payload: { csv: string; importNew: boolean; replaceDemo: boolean }) => {
    if ((await detectMode()) === 'backend') {
      return request<{
        ok: boolean;
        updatedCount: number;
        createdCount: number;
        removedCount: number;
        totalMembers: number;
        unmatchedRows: string[];
      }>('/api/ghin/import-csv', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    const store = await loadStaticStore();
    const lines = payload.csv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) throw new Error('CSV must include header + rows.');
    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const idxGhin = headers.findIndex((h) => h.includes('ghin'));
    const idxFirst = headers.findIndex((h) => h.includes('first'));
    const idxLast = headers.findIndex((h) => h.includes('last'));
    const idxName = headers.findIndex((h) => h.includes('name') && !h.includes('first') && !h.includes('last'));
    const idxKorean = headers.findIndex((h) => h.includes('korean') || h.includes('한글'));
    const idxHcp = headers.findIndex((h) => h.includes('index') || h.includes('handicap'));
    const idxExp = headers.findIndex((h) => h.includes('exp') || h.includes('renew'));

    const uid = getStaticUserId();
    const keptIds = new Set<string>(uid ? [uid] : []);
    let updatedCount = 0;
    let createdCount = 0;
    const teamIds: TeamId[] = ['white-tigers', 'blue-dragons', 'red-phoenix', 'black-tortoises'];

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
      const ghinNo = idxGhin >= 0 ? (cols[idxGhin] ?? '').replace(/[^0-9]/g, '') : '';
      const name =
        idxName >= 0
          ? cols[idxName] ?? ''
          : `${cols[idxFirst] ?? ''} ${cols[idxLast] ?? ''}`.trim();
      const koreanName = (idxKorean >= 0 ? cols[idxKorean] ?? '' : '').trim() || name;
      const hcpVal = Number((cols[idxHcp] ?? '').replace(/^\+/, '-'));
      const expDate = (idxExp >= 0 ? cols[idxExp] ?? '' : '').trim() || '2027-12-31';
      if (!Number.isFinite(hcpVal) || (!ghinNo && !name)) continue;

      const idx = store.members.findIndex(
        (m) =>
          (ghinNo && m.ghin.number === ghinNo) ||
          (name && m.name.toLowerCase() === name.toLowerCase()),
      );
      if (idx >= 0) {
        store.members[idx] = {
          ...store.members[idx],
          handicap: hcpVal,
          ghin: {
            ...store.members[idx].ghin,
            number: ghinNo || store.members[idx].ghin.number,
            index: hcpVal,
            expireDate: expDate,
            status: computeGhinStatus(ghinNo || store.members[idx].ghin.number, expDate),
            lastSynced: new Date().toISOString(),
          },
        };
        keptIds.add(store.members[idx].id);
        updatedCount += 1;
      } else if (payload.importNew && name) {
        const newId = `ghin-${ghinNo || i}-${Date.now().toString(36)}`;
        store.members.push({
          id: newId,
          memberNo: 1100 + store.members.length,
          email: `${name.toLowerCase().replace(/\s+/g, '.')}@ocgbgolf.org`,
          role: 'member',
          rank: store.members.length + 1,
          name,
          koreanName,
          teamId: teamIds[(i - 1) % teamIds.length],
          titleEn: '',
          titleKr: '',
          joinedYear: 2025,
          profilePhoto: '/assets/emblem-ocgb.png',
          handicap: hcpVal,
          rounds: 0,
          total: 0,
          toPar: 0,
          avgScore: 0,
          bestRound: 0,
          birdies: 0,
          roundScores: [],
          favoriteCourse: 'Pelican Hill Golf Club',
          bioEn: 'Verified SCGA / USGA GHIN member.',
          bioKr: 'SCGA / USGA GHIN 공인 정회원입니다.',
          witb: {
            driver: 'Update in My WITB',
            wood: '—',
            hybrid: '—',
            irons: '—',
            wedges: '—',
            putter: '—',
            ball: 'Titleist Pro V1',
            bag: 'OCGB Stand Bag',
          },
          ghin: {
            number: ghinNo,
            index: hcpVal,
            club: 'OCGB Korean Golf League (SCGA)',
            expireDate: expDate,
            status: computeGhinStatus(ghinNo, expDate),
            lastSynced: new Date().toISOString(),
          },
        });
        keptIds.add(newId);
        createdCount += 1;
      }
    }

    let removedCount = 0;
    if (payload.replaceDemo && (updatedCount > 0 || createdCount > 0)) {
      const before = store.members.length;
      store.members = store.members.filter((m) => keptIds.has(m.id));
      removedCount = before - store.members.length;
    }

    saveStaticStore(store);
    return {
      ok: true,
      updatedCount,
      createdCount,
      removedCount,
      totalMembers: store.members.length,
      unmatchedRows: [],
    };
  },

  getTournaments: async () => {
    if ((await detectMode()) === 'backend') {
      const list = await request<Tournament[]>('/api/tournaments');
      return list.map(normalizeTournament);
    }
    const store = await loadStaticStore();
    return store.tournaments.map(normalizeTournament);
  },

  toggleRsvp: async (tournamentId: string) => {
    if ((await detectMode()) === 'backend') {
      return request<{ tournamentId: string; isRegistered: boolean; rsvpCount: number }>(
        `/api/tournaments/${tournamentId}/rsvp`,
        { method: 'POST' },
      );
    }
    const store = await loadStaticStore();
    const t = store.tournaments.find((x) => x.id === tournamentId);
    if (!t) throw new Error('Tournament not found.');
    t.isRegistered = !t.isRegistered;
    t.rsvpCount = Math.max(0, t.rsvpCount + (t.isRegistered ? 1 : -1));
    saveStaticStore(store);
    return { tournamentId, isRegistered: t.isRegistered, rsvpCount: t.rsvpCount };
  },

  getGallery: async (album?: string) => {
    if ((await detectMode()) === 'backend') {
      const list = await request<GalleryPhoto[]>(
        album && album !== 'all' ? `/api/gallery?album=${encodeURIComponent(album)}` : '/api/gallery',
      );
      return list.map(normalizePhoto);
    }
    const store = await loadStaticStore();
    return store.gallery.map(normalizePhoto);
  },

  uploadGalleryPhoto: async (fd: FormData) => {
    if ((await detectMode()) === 'backend') {
      const p = await request<GalleryPhoto>('/api/gallery', { method: 'POST', body: fd });
      return normalizePhoto(p);
    }
    const store = await loadStaticStore();
    const uid = getStaticUserId();
    const me = store.members.find((m) => m.id === uid);
    const file = fd.get('image') as File | null;
    const title = String(fd.get('title') ?? '').trim();
    const caption = String(fd.get('caption') ?? '').trim();
    const album = String(fd.get('album') ?? 'tournament');
    if (!file || !title) throw new Error('Title and image file are required.');
    const dataUrl = await fileToDataUrl(file);
    const photo: GalleryPhoto = {
      id: `gal-${Date.now().toString(36)}`,
      titleEn: title,
      titleKr: title,
      captionEn: caption,
      captionKr: caption,
      album,
      eventDate: new Date().toISOString().slice(0, 10),
      imageUrl: dataUrl,
      photographer: me?.name ?? 'OCGB Member',
      likesCount: 0,
      likedByMe: false,
      comments: [],
    };
    store.gallery.unshift(photo);
    saveStaticStore(store);
    return normalizePhoto(photo);
  },

  toggleGalleryLike: async (photoId: string) => {
    if ((await detectMode()) === 'backend') {
      return request<{ photoId: string; likedByMe: boolean; likesCount: number }>(
        `/api/gallery/${photoId}/like`,
        { method: 'POST' },
      );
    }
    const store = await loadStaticStore();
    const p = store.gallery.find((x) => x.id === photoId);
    if (!p) throw new Error('Photo not found.');
    p.likedByMe = !p.likedByMe;
    p.likesCount = Math.max(0, p.likesCount + (p.likedByMe ? 1 : -1));
    saveStaticStore(store);
    return { photoId, likedByMe: p.likedByMe, likesCount: p.likesCount };
  },

  addGalleryComment: async (photoId: string, content: string) => {
    if ((await detectMode()) === 'backend') {
      return request<GalleryComment>(`/api/gallery/${photoId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
    }
    const store = await loadStaticStore();
    const uid = getStaticUserId();
    const me = store.members.find((m) => m.id === uid);
    const p = store.gallery.find((x) => x.id === photoId);
    if (!p) throw new Error('Photo not found.');
    const c: GalleryComment = {
      id: `gc-${Date.now().toString(36)}`,
      authorName: me?.name ?? 'OCGB Member',
      content,
      createdAt: new Date().toISOString(),
    };
    p.comments.push(c);
    saveStaticStore(store);
    return c;
  },

  getHistory: async () => {
    if ((await detectMode()) === 'backend') {
      return request<{ leadership: LeadershipMember[]; milestones: HistoryMilestone[] }>(
        '/api/history',
      );
    }
    const store = await loadStaticStore();
    return store.history;
  },

  getBoard: async (params?: { category?: string; q?: string }) => {
    if ((await detectMode()) === 'backend') {
      const qs = new URLSearchParams();
      if (params?.category && params.category !== 'all') qs.set('category', params.category);
      if (params?.q) qs.set('q', params.q);
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      const res = await request<{
        lastNewsSync: NewsSyncLog | null;
        proLeaderboards?: ProLeaderboard[];
        posts: BoardPost[];
      }>(`/api/board${suffix}`);
      return {
        lastNewsSync: res.lastNewsSync,
        proLeaderboards: res.proLeaderboards ?? [],
        posts: res.posts.map(normalizePost),
      };
    }
    const store = await loadStaticStore();
    return {
      lastNewsSync: store.board.lastNewsSync,
      proLeaderboards: store.board.proLeaderboards ?? [],
      posts: store.board.posts.map(normalizePost),
    };
  },

  createBoardPost: async (payload: { category: string; title: string; content: string }) => {
    if ((await detectMode()) === 'backend') {
      const post = await request<BoardPost>('/api/board', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return normalizePost(post);
    }
    const store = await loadStaticStore();
    const uid = getStaticUserId();
    const me = store.members.find((m) => m.id === uid);
    const post: BoardPost = {
      id: `post-${Date.now().toString(36)}`,
      category: payload.category,
      title: payload.title,
      content: payload.content,
      authorId: me?.id ?? null,
      authorName: me?.name ?? 'OCGB Member',
      authorTeamId: me?.teamId ?? null,
      sourceName: null,
      sourceUrl: null,
      imageUrl: null,
      isPinned: false,
      isAutoNews: false,
      views: 1,
      publishedAt: new Date().toISOString(),
      likesCount: 0,
      likedByMe: false,
      comments: [],
    };
    store.board.posts.unshift(post);
    saveStaticStore(store);
    return normalizePost(post);
  },

  incrementPostView: async (postId: string) => {
    if ((await detectMode()) === 'backend') {
      return request<{ ok: boolean }>(`/api/board/${postId}/view`, { method: 'POST' });
    }
    return { ok: true };
  },

  toggleBoardLike: async (postId: string) => {
    if ((await detectMode()) === 'backend') {
      return request<{ postId: string; likedByMe: boolean; likesCount: number }>(
        `/api/board/${postId}/like`,
        { method: 'POST' },
      );
    }
    const store = await loadStaticStore();
    const p = store.board.posts.find((x) => x.id === postId);
    if (!p) throw new Error('Post not found.');
    p.likedByMe = !p.likedByMe;
    p.likesCount = Math.max(0, p.likesCount + (p.likedByMe ? 1 : -1));
    saveStaticStore(store);
    return { postId, likedByMe: p.likedByMe, likesCount: p.likesCount };
  },

  addBoardComment: async (postId: string, content: string) => {
    if ((await detectMode()) === 'backend') {
      return request<GalleryComment>(`/api/board/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
    }
    const store = await loadStaticStore();
    const uid = getStaticUserId();
    const me = store.members.find((m) => m.id === uid);
    const p = store.board.posts.find((x) => x.id === postId);
    if (!p) throw new Error('Post not found.');
    const c: GalleryComment = {
      id: `bc-${Date.now().toString(36)}`,
      authorName: me?.name ?? 'OCGB Member',
      content,
      createdAt: new Date().toISOString(),
    };
    p.comments.push(c);
    saveStaticStore(store);
    return c;
  },

  syncGolfNews: async () => {
    if ((await detectMode()) === 'backend') {
      return request<{ status: string; addedCount: number; sourcesChecked: number; message: string }>(
        '/api/news/sync',
        { method: 'POST' },
      );
    }
    const store = await loadStaticStore();
    store.board.lastNewsSync = {
      ran_at: new Date().toISOString(),
      status: 'ok',
      added_count: 0,
      message: 'Synced via daily GitHub Actions automated golf news pipeline.',
    };
    saveStaticStore(store);
    return {
      status: 'ok',
      addedCount: 0,
      sourcesChecked: 4,
      message: 'Daily Golf News is automatically refreshed every morning via GitHub Actions.',
    };
  },

  getDonations: async () => {
    if ((await detectMode()) === 'backend') {
      return request<Donation[]>('/api/donations');
    }
    const store = await loadStaticStore();
    return store.donations ?? [];
  },

  addDonation: async (payload: { donorName: string; noteEn?: string; noteKr?: string }) => {
    if ((await detectMode()) === 'backend') {
      return request<Donation>('/api/donations', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    const store = await loadStaticStore();
    const list = store.donations ?? [];
    const item: Donation = {
      id: `don-${Date.now().toString(36)}`,
      donorName: payload.donorName,
      noteEn: payload.noteEn || '2027 Season Supporter',
      noteKr: payload.noteKr || '2027 시즌 후원 감사',
      donatedAt: '2027-01',
      displayOrder: list.length + 1,
    };
    store.donations = [...list, item];
    saveStaticStore(store);
    return item;
  },

  deleteDonation: async (id: string) => {
    if ((await detectMode()) === 'backend') {
      return request<{ ok: boolean }>(`/api/donations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    }
    const store = await loadStaticStore();
    store.donations = (store.donations ?? []).filter((d) => d.id !== id);
    saveStaticStore(store);
    return { ok: true };
  },
};
