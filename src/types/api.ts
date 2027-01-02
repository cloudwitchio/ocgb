import type { User as SupabaseUser } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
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
  teamId: TeamId | null;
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
  images?: string[];
  bandUrl?: string;
  photographer: string;
  uploaderId?: string | null;
  canDelete?: boolean;
  likesCount: number;
  likedByMe: boolean;
  comments: GalleryComment[];
}

export type PostContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; url: string; caption?: string }
  | { type: 'video'; url: string; caption?: string }
  | { type: 'band_link'; url: string; label?: string };

const VIDEO_URL_EXT_RE = /\.(mp4|mov|webm|m4v|ogv)(\?|#|$)/i;
const VIDEO_FILE_EXT_RE = /\.(mp4|mov|webm|m4v|ogv)$/i;

export function isDirectVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || VIDEO_FILE_EXT_RE.test(file.name);
}

export function isVideoMediaUrl(url: string): boolean {
  const s = (url || '').trim();
  if (!s) return false;
  if (s.startsWith('data:video/') || s.includes('/video-')) return true;
  if (VIDEO_URL_EXT_RE.test(s)) return true;
  if (/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/|vimeo\.com\/)/i.test(s)) {
    return true;
  }
  return false;
}

export function serializeRichPostBlocks(blocks: PostContentBlock[]): string {
  const cleaned = blocks.filter((b) =>
    b.type === 'text' ? b.text.trim().length > 0 : Boolean(b.url?.trim()),
  );
  const hasRichMedia = cleaned.some((b) => b.type !== 'text');
  if (!hasRichMedia) {
    return cleaned
      .map((b) => (b.type === 'text' ? b.text.trim() : ''))
      .filter(Boolean)
      .join('\n\n');
  }
  return JSON.stringify({ __ocgbBlocks: 1, blocks: cleaned });
}

export function parseRichPostBlocks(content: string): PostContentBlock[] {
  const raw = (content ?? '').trim();
  if (raw.startsWith('{"__ocgbBlocks":')) {
    try {
      const parsed = JSON.parse(raw) as { __ocgbBlocks?: number; blocks?: PostContentBlock[] };
      if (Array.isArray(parsed.blocks) && parsed.blocks.length > 0) {
        return parsed.blocks;
      }
    } catch {
      // fall back to plain text paragraphs
    }
  }
  return raw
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((text) => ({ type: 'text' as const, text }));
}

export function extractPlainTextFromContent(content: string): string {
  return parseRichPostBlocks(content)
    .map((b) => {
      if (b.type === 'text') return b.text;
      if (b.type === 'image' || b.type === 'video') return b.caption || '';
      return '';
    })
    .filter(Boolean)
    .join(' ');
}

export function extractFirstImageFromContent(content: string): string | null {
  for (const b of parseRichPostBlocks(content)) {
    if (b.type === 'image' && b.url) return b.url;
  }
  return null;
}

export function countImagesInContent(content: string): number {
  return parseRichPostBlocks(content).filter((b) => b.type === 'image' && Boolean(b.url)).length;
}

export function countVideosInContent(content: string): number {
  return parseRichPostBlocks(content).filter((b) => b.type === 'video' && Boolean(b.url)).length;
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
  teamId: TeamId | null;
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
  canDelete?: boolean;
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

export type AccountingTxType = 'income' | 'expense';

export type AccountingCategory =
  | 'dues'
  | 'donation'
  | 'green_fee'
  | 'tournament_course'
  | 'prizes'
  | 'dining'
  | 'operations'
  | 'carryover'
  | 'other';

export type AccountingPaymentMethod = 'venmo' | 'zelle' | 'cash' | 'check' | 'card' | 'bank';

export interface AccountingTransaction {
  id: string;
  txDate: string; // YYYY-MM-DD
  txType: AccountingTxType;
  category: AccountingCategory;
  amount: number;
  description: string;
  memberName: string;
  eventTag: string;
  paymentMethod: AccountingPaymentMethod;
  receiptUrl: string; // Resolved display URL (signed URL, https, or data URL)
  receiptStorageRef: string; // Raw value stored in DB (storage:ocgb-receipts/... or data URL)
  notes: string;
  createdBy: string | null;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccountingTransactionInput {
  txDate: string;
  txType: AccountingTxType;
  category: AccountingCategory;
  amount: number;
  description: string;
  memberName: string;
  eventTag: string;
  paymentMethod: AccountingPaymentMethod;
  receiptStorageRef?: string;
  notes: string;
}

export interface TournamentFeeRecord {
  tournamentId: string;
  memberId: string;
  memberName: string;
  teamId: string;
  isPaid: boolean;
  amount: number;
  paymentMethod: AccountingPaymentMethod;
  paidDate: string | null;
  notes: string;
  updatedBy: string | null;
  updatedByName: string;
  updatedAt: string;
}

export interface TournamentFeeUpsertInput {
  tournamentId: string;
  memberId: string;
  memberName: string;
  teamId: string;
  isPaid: boolean;
  amount: number;
  paymentMethod: AccountingPaymentMethod;
  paidDate: string | null;
  notes: string;
}

const CLUB_ACCOUNT_ADMIN_IDS = new Set([
  'jehyung-kim',
  'paul-kim',
  'wongu-kim',
  'john-park',
]);

const CLUB_ACCOUNT_ADMIN_EMAILS = new Set([
  'endlessdb1@gmail.com',
  'pkimtkd@gmail.com',
  'kwmg7550@gmail.com',
  'krapnhoj@gmail.com',
]);

const CLUB_ACCOUNT_ADMIN_NAMES = new Set([
  'jehyung kim',
  'paul kim',
  'wongu kim',
  'john park',
]);

export function isClubAccountAdmin(user: Member | null | undefined): boolean {
  if (!user) return false;
  if (CLUB_ACCOUNT_ADMIN_IDS.has(user.id.trim().toLowerCase())) return true;
  if (user.email && CLUB_ACCOUNT_ADMIN_EMAILS.has(user.email.trim().toLowerCase())) return true;
  if (user.name && CLUB_ACCOUNT_ADMIN_NAMES.has(user.name.trim().toLowerCase())) return true;
  return false;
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

const STATIC_STORE_KEY = 'ocgb_static_store_v28';
const GALLERY_POST_CATEGORY = 'gallery_photo';
const GALLERY_LIKE_PREFIX = 'gal-like:';
const STATIC_USER_KEY = 'ocgb_static_user_id_v17';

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
  const main = assetUrl(p.imageUrl);
  const imgs =
    Array.isArray(p.images) && p.images.length > 0
      ? p.images.map((u) => assetUrl(u))
      : [main];
  return { ...p, imageUrl: imgs[0] || main, images: imgs };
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

const ROSTER_NAME_ALIASES: Record<string, string> = {
  'heeyoung na': 'hee-na',
  'john hong': 'won-pyo-hong',
  'jinho choi': 'jimmy-choi',
  'ilam daniel park': 'ilam-park',
  'daniel park': 'ilam-park',
};

function findRosterMemberByNameOrAlias(members: Member[], rawName: string): Member | undefined {
  const clean = (rawName || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!clean) return undefined;

  const aliasId = ROSTER_NAME_ALIASES[clean];
  if (aliasId) {
    const byAlias = members.find((m) => m.id === aliasId);
    if (byAlias) return byAlias;
  }

  const exact = members.find(
    (m) => !m.id.startsWith('sb-') && m.name.trim().toLowerCase() === clean,
  );
  if (exact) return exact;

  // Also match parenthetical English alias inside koreanName, e.g. "홍원표 (John Hong)"
  return members.find((m) => {
    if (m.id.startsWith('sb-') || !m.koreanName) return false;
    const paren = m.koreanName.match(/\(([^)]+)\)/);
    return paren ? paren[1].trim().toLowerCase() === clean : false;
  });
}

function resolveSupabaseMember(authUser: SupabaseUser, store: StaticBundle): Member {
  const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
  const linkedId = typeof meta.member_id === 'string' ? meta.member_id : '';
  const metaName = typeof meta.full_name === 'string' ? meta.full_name.trim() : '';
  const email = (authUser.email ?? '').toLowerCase();

  let base =
    (linkedId ? store.members.find((m) => m.id === linkedId) : undefined) ??
    store.members.find((m) => m.email.toLowerCase() === email) ??
    findRosterMemberByNameOrAlias(store.members, metaName);

  const metaWitb = (meta.witb ?? null) as Partial<MemberWitb> | null;
  const metaPhoto = typeof meta.profile_photo === 'string' && meta.profile_photo ? meta.profile_photo : '';
  const metaHandicap =
    typeof meta.handicap === 'number' && Number.isFinite(meta.handicap) ? meta.handicap : undefined;
  const isUnlinkedDefaultMeta =
    !linkedId && (!meta.team_id || String(meta.team_id) === '') && metaHandicap === 12;

  const metaGhinNum = typeof meta.ghin_number === 'string' && meta.ghin_number ? meta.ghin_number : '';
  const metaGhinExp =
    typeof meta.ghin_expire_date === 'string' && meta.ghin_expire_date
      ? meta.ghin_expire_date
      : '';
  const metaGhinClub =
    typeof meta.ghin_club === 'string' && meta.ghin_club ? meta.ghin_club : '';

  if (base) {
    const baseHasHttpPhoto = base.profilePhoto.startsWith('http');
    const baseIsCustomPhoto =
      baseHasHttpPhoto || base.profilePhoto.startsWith('data:image/jpeg') || base.profilePhoto.startsWith('data:image/png') || base.profilePhoto.startsWith('data:image/webp');
    const chosenPhoto = baseHasHttpPhoto
      ? base.profilePhoto
      : metaPhoto && (!baseIsCustomPhoto || metaPhoto.startsWith('http'))
        ? metaPhoto
        : base.profilePhoto;
    const nextHcp = isUnlinkedDefaultMeta ? base.handicap : (metaHandicap ?? base.handicap);
    const nextGhinNum = metaGhinNum || base.ghin.number;
    const nextGhinExp = metaGhinExp || base.ghin.expireDate;
    return normalizeMember({
      ...base,
      email: email || base.email,
      handicap: nextHcp,
      favoriteCourse:
        typeof meta.favorite_course === 'string' && meta.favorite_course
          ? meta.favorite_course
          : base.favoriteCourse,
      bioEn: typeof meta.bio_en === 'string' && meta.bio_en ? meta.bio_en : base.bioEn,
      bioKr: typeof meta.bio_kr === 'string' && meta.bio_kr ? meta.bio_kr : base.bioKr,
      profilePhoto: chosenPhoto,
      witb: metaWitb ? { ...base.witb, ...metaWitb } : base.witb,
      ghin: {
        ...base.ghin,
        number: nextGhinNum,
        index: nextHcp,
        club: metaGhinClub || base.ghin.club,
        expireDate: nextGhinExp,
        status: computeGhinStatus(nextGhinNum, nextGhinExp),
      },
    });
  }

  const displayName = metaName || email.split('@')[0] || 'OCGB Member';
  const teamId: TeamId | null = ['white-tigers', 'blue-dragons', 'red-phoenix', 'black-tortoises'].includes(
    String(meta.team_id),
  )
    ? (String(meta.team_id) as TeamId)
    : null;
  const hcp = metaHandicap ?? 14.0;

  return normalizeMember({
    id: `sb-${authUser.id.slice(0, 12)}`,
    memberNo: 2000 + store.members.length,
    email,
    role: meta.role === 'admin' ? 'admin' : 'member',
    rank: store.members.length + 1,
    name: displayName,
    koreanName: displayName,
    teamId,
    titleEn: '',
    titleKr: '',
    joinedYear: 2027,
    profilePhoto: metaPhoto || '/assets/emblem-ocgb.png',
    handicap: hcp,
    rounds: 0,
    total: 0,
    toPar: 0,
    avgScore: 0,
    bestRound: 0,
    birdies: 0,
    roundScores: [],
    favoriteCourse:
      typeof meta.favorite_course === 'string' && meta.favorite_course
        ? meta.favorite_course
        : 'Talega Golf Club',
    bioEn: typeof meta.bio_en === 'string' && meta.bio_en ? meta.bio_en : 'OCGB Registered Member',
    bioKr: typeof meta.bio_kr === 'string' && meta.bio_kr ? meta.bio_kr : 'OCGB 등록 정회원',
    witb: {
      driver: metaWitb?.driver || '',
      wood: metaWitb?.wood || '',
      hybrid: metaWitb?.hybrid || '',
      irons: metaWitb?.irons || '',
      wedges: metaWitb?.wedges || '',
      putter: metaWitb?.putter || '',
      ball: metaWitb?.ball || '',
      bag: metaWitb?.bag || '',
    },
    ghin: {
      number: '',
      index: hcp,
      club: 'Oc Golfbang (SCGA)',
      expireDate: '2027-12-31',
      status: 'unlinked',
      lastSynced: new Date().toISOString(),
    },
  });
}

interface CloudProfileRow {
  user_id: string;
  member_id: string | null;
  email: string;
  full_name: string;
  team_id: string;
  profile_photo_url?: string;
  handicap?: number;
  ghin_number?: string;
  ghin_index?: number | null;
  ghin_club?: string;
  ghin_expire_date?: string;
  favorite_course?: string;
  bio_en?: string;
  bio_kr?: string;
  witb_driver?: string;
  witb_wood?: string;
  witb_hybrid?: string;
  witb_irons?: string;
  witb_wedges?: string;
  witb_putter?: string;
  witb_ball?: string;
  witb_bag?: string;
  updated_at?: string;
}

const MEMBER_OVERRIDES_KEY = 'ocgb_member_overrides_v1';
const CLAIMED_MEMBERS_KEY = 'ocgb_claimed_members_v1';

function loadClaimedMembers(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CLAIMED_MEMBERS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

function recordClaimedMember(memberId: string, email: string) {
  if (!memberId || memberId.startsWith('sb-')) return;
  try {
    const map = loadClaimedMembers();
    map[memberId] = email.trim().toLowerCase();
    localStorage.setItem(CLAIMED_MEMBERS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function loadLocalMemberOverrides(): Record<string, Member> {
  try {
    const raw = localStorage.getItem(MEMBER_OVERRIDES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, Member>;
  } catch {
    return {};
  }
}

function saveLocalMemberOverride(member: Member) {
  try {
    const map = loadLocalMemberOverrides();
    map[member.id] = member;
    localStorage.setItem(MEMBER_OVERRIDES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

async function compressAvatarImage(
  file: File,
): Promise<{ blob: Blob; dataUrl: string; compactDataUrl: string }> {
  const rawUrl = await fileToDataUrl(file);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = 640;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ blob: file, dataUrl: rawUrl, compactDataUrl: rawUrl });
        return;
      }
      const minDim = Math.min(img.width, img.height);
      const sx = (img.width - minDim) / 2;
      const sy = (img.height - minDim) / 2;
      ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);

      // Compact 220x220 JPEG (~10KB) for Supabase Auth metadata fallback when Storage bucket isn't created yet
      const small = document.createElement('canvas');
      small.width = 220;
      small.height = 220;
      const sctx = small.getContext('2d');
      let compactDataUrl = dataUrl;
      if (sctx) {
        sctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, 220, 220);
        compactDataUrl = small.toDataURL('image/jpeg', 0.72);
      }

      canvas.toBlob(
        (b) => resolve({ blob: b ?? file, dataUrl, compactDataUrl }),
        'image/jpeg',
        0.88,
      );
    };
    img.onerror = () => resolve({ blob: file, dataUrl: rawUrl, compactDataUrl: rawUrl });
    img.src = rawUrl;
  });
}

/**
 * Preserves 100% original pixel dimensions and resolution!
 * - PNG: automatically converts to HD JPEG (0.93) at the EXACT original width x height.
 * - JPEG / WEBP / GIF: preserves the exact untouched original file (zero re-encoding, zero resizing).
 */
async function prepareOriginalImage(
  file: File,
): Promise<{ blob: Blob; dataUrl: string; mime: string; ext: string }> {
  const rawUrl = await fileToDataUrl(file);
  const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');

  if (!isPng) {
    const mime = file.type || 'image/jpeg';
    const ext = mime === 'image/webp' ? 'webp' : mime === 'image/gif' ? 'gif' : 'jpg';
    return { blob: file, dataUrl: rawUrl, mime, ext };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ blob: file, dataUrl: rawUrl, mime: 'image/png', ext: 'png' });
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.93);
      canvas.toBlob(
        (b) =>
          resolve({
            blob: b ?? file,
            dataUrl,
            mime: 'image/jpeg',
            ext: 'jpg',
          }),
        'image/jpeg',
        0.93,
      );
    };
    img.onerror = () => resolve({ blob: file, dataUrl: rawUrl, mime: 'image/png', ext: 'png' });
    img.src = rawUrl;
  });
}

/**
 * Aspect-ratio-preserving HD JPEG encoder used ONLY as a safety fallback when
 * Supabase Storage is blocked AND an original raw photo exceeds Postgres REST payload limits (~1.4MB).
 */
async function encodeBoundedHdJpeg(
  file: File,
  maxBytes = 1_400_000,
  startMaxDim = 1600,
): Promise<string> {
  const rawUrl = await fileToDataUrl(file);
  if (rawUrl.length <= maxBytes) return rawUrl;

  const tryEncode = (img: HTMLImageElement, maxDim: number, quality: number): string => {
    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawUrl;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  };

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const passes: [number, number][] = [
        [startMaxDim, 0.88],
        [1280, 0.84],
        [960, 0.8],
        [720, 0.76],
      ];
      let out = rawUrl;
      for (const [dim, q] of passes) {
        out = tryEncode(img, dim, q);
        if (out.length <= maxBytes) break;
      }
      resolve(out);
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}

async function saveCloudGalleryPhotoRow(
  authUserId: string,
  me: Member,
  title: string,
  caption: string,
  album: string,
  images: string[],
  bandUrl?: string,
): Promise<GalleryPhoto> {
  const id = `gal-u-${Date.now().toString(36)}`;
  const nowIso = new Date().toISOString();
  const eventDate = nowIso.slice(0, 10);
  const imageUrl = images[0] || '';
  const cleanBandUrl = bandUrl?.trim() || undefined;
  const { error } = await supabase.from('ocgb_board_posts').insert({
    id,
    category: GALLERY_POST_CATEGORY,
    title,
    content: JSON.stringify({
      caption,
      album,
      imageUrl,
      images,
      eventDate,
      ...(cleanBandUrl ? { bandUrl: cleanBandUrl } : {}),
    }),
    author_id: authUserId,
    author_name: me.name,
    author_team_id: me.teamId,
    published_at: nowIso,
  });
  if (error) {
    throw new Error(`갤러리 저장 실패: ${error.message}`);
  }
  return normalizePhoto({
    id,
    titleEn: title,
    titleKr: title,
    captionEn: caption,
    captionKr: caption,
    album,
    eventDate,
    imageUrl,
    images,
    bandUrl: cleanBandUrl,
    photographer: me.name,
    uploaderId: authUserId,
    canDelete: true,
    likesCount: 0,
    likedByMe: false,
    comments: [],
  });
}

function applyCloudProfileToMember(base: Member, p: CloudProfileRow): Member {
  // Guard against unlinked sign-ups that submitted the hidden 12.0 default handicap
  // without picking their roster profile — never clobber canonical roster handicap with 12.0.
  const isUnlinkedDefault =
    !p.member_id &&
    (!p.team_id || p.team_id.trim() === '') &&
    Number(p.handicap) === 12;

  const nextHcp =
    !isUnlinkedDefault && typeof p.handicap === 'number' && Number.isFinite(p.handicap)
      ? Number(p.handicap)
      : base.handicap;
  const nextGhinNum = p.ghin_number?.trim() ? p.ghin_number.trim() : base.ghin.number;
  const nextGhinIdx =
    !isUnlinkedDefault &&
    p.ghin_index !== null &&
    p.ghin_index !== undefined &&
    Number.isFinite(Number(p.ghin_index))
      ? Number(p.ghin_index)
      : nextHcp;
  const nextExp = p.ghin_expire_date?.trim() ? p.ghin_expire_date.trim() : base.ghin.expireDate;
  return normalizeMember({
    ...base,
    name: isUnlinkedDefault ? base.name : (p.full_name?.trim() || base.name),
    email: p.email || base.email,
    handicap: nextHcp,
    profilePhoto: p.profile_photo_url?.trim() || base.profilePhoto,
    favoriteCourse: p.favorite_course?.trim() || base.favoriteCourse,
    bioEn: p.bio_en?.trim() || base.bioEn,
    bioKr: p.bio_kr?.trim() || base.bioKr,
    witb: {
      driver: typeof p.witb_driver === 'string' ? p.witb_driver.trim() : base.witb.driver,
      wood: typeof p.witb_wood === 'string' ? p.witb_wood.trim() : base.witb.wood,
      hybrid: typeof p.witb_hybrid === 'string' ? p.witb_hybrid.trim() : base.witb.hybrid,
      irons: typeof p.witb_irons === 'string' ? p.witb_irons.trim() : base.witb.irons,
      wedges: typeof p.witb_wedges === 'string' ? p.witb_wedges.trim() : base.witb.wedges,
      putter: typeof p.witb_putter === 'string' ? p.witb_putter.trim() : base.witb.putter,
      ball: typeof p.witb_ball === 'string' ? p.witb_ball.trim() : base.witb.ball,
      bag: typeof p.witb_bag === 'string' ? p.witb_bag.trim() : base.witb.bag,
    },
    ghin: {
      number: nextGhinNum,
      index: nextGhinIdx,
      club: p.ghin_club?.trim() || base.ghin.club,
      expireDate: nextExp,
      status: computeGhinStatus(nextGhinNum, nextExp),
      lastSynced: p.updated_at || base.ghin.lastSynced,
    },
  });
}

async function mergeCloudProfiles(baseMembers: Member[]): Promise<Member[]> {
  const list = baseMembers.map(normalizeMember);

  // 1. Apply locally persisted overrides first so refreshes never lose edits
  const localOverrides = loadLocalMemberOverrides();
  for (const ov of Object.values(localOverrides)) {
    const idx = list.findIndex((m) => m.id === ov.id);
    if (idx !== -1) {
      // Always preserve canonical league roster teamId (members do not self-assign teams)
      list[idx] = normalizeMember({ ...list[idx], ...ov, teamId: list[idx].teamId });
    } else {
      list.push(normalizeMember(ov));
    }
  }

  if (!isSupabaseConfigured) return list;

  // 2. Merge shared cloud profiles from public.ocgb_profiles (when schema.sql has been executed)
  try {
    const { data, error } = await supabase.from('ocgb_profiles').select('*');
    if (!error && Array.isArray(data)) {
      const rows = data as CloudProfileRow[];
      for (const p of rows) {
        let idx = list.findIndex(
          (m) =>
            (p.member_id && m.id === p.member_id) ||
            (p.email && m.email.toLowerCase() === p.email.toLowerCase()) ||
            (p.full_name && m.name.toLowerCase() === p.full_name.toLowerCase()),
        );
        if (idx === -1 && p.full_name) {
          const matchedAlias = findRosterMemberByNameOrAlias(list, p.full_name);
          if (matchedAlias) {
            idx = list.findIndex((m) => m.id === matchedAlias.id);
          }
        }
        if (idx !== -1) {
          list[idx] = applyCloudProfileToMember(list[idx], p);
        } else {
          const teamId: TeamId | null = ['white-tigers', 'blue-dragons', 'red-phoenix', 'black-tortoises'].includes(
            p.team_id,
          )
            ? (p.team_id as TeamId)
            : null;
          const hcp = Number.isFinite(Number(p.handicap)) ? Number(p.handicap) : 14.0;
          const gNum = p.ghin_number?.trim() ?? '';
          const gExp = p.ghin_expire_date?.trim() || '2027-12-31';
          list.push(
            normalizeMember({
              id: `sb-${p.user_id.slice(0, 12)}`,
              memberNo: 2000 + list.length,
              email: p.email,
              role: 'member',
              rank: list.length + 1,
              name: p.full_name || p.email.split('@')[0],
              koreanName: p.full_name || p.email.split('@')[0],
              teamId,
              titleEn: '',
              titleKr: '',
              joinedYear: 2027,
              profilePhoto: p.profile_photo_url?.trim() || '/assets/emblem-ocgb.png',
              handicap: hcp,
              rounds: 0,
              total: 0,
              toPar: 0,
              avgScore: 0,
              bestRound: 0,
              birdies: 0,
              roundScores: [],
              favoriteCourse: p.favorite_course?.trim() || 'Talega Golf Club',
              bioEn: p.bio_en?.trim() || 'OCGB Registered Member',
              bioKr: p.bio_kr?.trim() || 'OCGB 등록 정회원',
              witb: {
                driver: p.witb_driver?.trim() || '',
                wood: p.witb_wood?.trim() || '',
                hybrid: p.witb_hybrid?.trim() || '',
                irons: p.witb_irons?.trim() || '',
                wedges: p.witb_wedges?.trim() || '',
                putter: p.witb_putter?.trim() || '',
                ball: p.witb_ball?.trim() || '',
                bag: p.witb_bag?.trim() || '',
              },
              ghin: {
                number: gNum,
                index:
                  p.ghin_index !== null && p.ghin_index !== undefined ? Number(p.ghin_index) : hcp,
                club: p.ghin_club?.trim() || 'Oc Golfbang (SCGA)',
                expireDate: gExp,
                status: computeGhinStatus(gNum, gExp),
                lastSynced: p.updated_at || new Date().toISOString(),
              },
            }),
          );
        }
      }
    }
  } catch {
    // Optional table not yet created
  }

  // 3. Always overlay the currently signed-in user's own Supabase Auth metadata
  // so their profile, photo, and WITB persist across refreshes & devices even before SQL setup!
  try {
    const { data: sess } = await supabase.auth.getSession();
    const authUser = sess.session?.user;
    if (authUser) {
      const dummyStore = { members: list } as StaticBundle;
      const resolvedMe = resolveSupabaseMember(authUser, dummyStore);
      const idx = list.findIndex((m) => m.id === resolvedMe.id);
      if (idx !== -1) {
        list[idx] = resolvedMe;
      } else {
        list.push(resolvedMe);
      }
    }
  } catch {
    // Ignore session read errors
  }

  return list;
}

function buildProfileUpsertPayload(userId: string, m: Member): CloudProfileRow {
  return {
    user_id: userId,
    member_id: m.id.startsWith('sb-') ? null : m.id,
    email: m.email,
    full_name: m.name,
    team_id: m.teamId ?? '',
    profile_photo_url: m.profilePhoto,
    handicap: m.handicap,
    ghin_number: m.ghin.number,
    ghin_index: m.ghin.index,
    ghin_club: m.ghin.club,
    ghin_expire_date: m.ghin.expireDate,
    favorite_course: m.favoriteCourse,
    bio_en: m.bioEn,
    bio_kr: m.bioKr,
    witb_driver: m.witb.driver,
    witb_wood: m.witb.wood,
    witb_hybrid: m.witb.hybrid,
    witb_irons: m.witb.irons,
    witb_wedges: m.witb.wedges,
    witb_putter: m.witb.putter,
    witb_ball: m.witb.ball,
    witb_bag: m.witb.bag,
    updated_at: new Date().toISOString(),
  };
}

export const api = {
  getClaimedMemberIds: async (): Promise<string[]> => {
    const claimed = new Set<string>(Object.keys(loadClaimedMembers()));
    if (isSupabaseConfigured) {
      try {
        const store = await loadStaticStore();
        const { data, error } = await supabase
          .from('ocgb_profiles')
          .select('member_id, full_name');
        if (!error && Array.isArray(data)) {
          for (const row of data as { member_id: string | null; full_name?: string | null }[]) {
            if (row.member_id) {
              claimed.add(row.member_id);
            } else if (row.full_name) {
              const matched = findRosterMemberByNameOrAlias(store.members, row.full_name);
              if (matched) claimed.add(matched.id);
            }
          }
        }
      } catch {
        // Optional table not yet created
      }
    }
    return Array.from(claimed);
  },

  getMe: async () => {
    if ((await detectMode()) === 'backend') {
      const res = await request<{ authenticated: boolean; user: Member | null }>('/api/auth/me');
      return { ...res, user: res.user ? normalizeMember(res.user) : null };
    }
    const store = await loadStaticStore();
    if (isSupabaseConfigured) {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user) {
          const mergedMembers = await mergeCloudProfiles(store.members);
          const resolved = resolveSupabaseMember(data.session.user, {
            ...store,
            members: mergedMembers,
          });
          // Also check direct cloud row by user_id
          const { data: myRow } = await supabase
            .from('ocgb_profiles')
            .select('*')
            .eq('user_id', data.session.user.id)
            .maybeSingle();
          const finalUser = myRow
            ? applyCloudProfileToMember(resolved, myRow as CloudProfileRow)
            : resolved;
          if (!finalUser.id.startsWith('sb-') && data.session.user.email) {
            recordClaimedMember(finalUser.id, data.session.user.email);
          }
          return { authenticated: true, user: finalUser };
        }
      } catch {
        // Fall through to unauthenticated
      }
      return { authenticated: false, user: null };
    }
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
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) {
        if (/email not confirmed/i.test(error.message)) {
          throw new Error(
            '이메일 인증이 아직 완료되지 않았습니다. 가입하신 이메일함에서 인증 링크를 먼저 클릭해 주세요. (Please verify your email link first.)',
          );
        }
        if (/invalid login credentials/i.test(error.message)) {
          throw new Error(
            '이메일 또는 비밀번호가 올바르지 않습니다. (Invalid email or password.)',
          );
        }
        throw new Error(error.message);
      }
      if (!data.user) {
        throw new Error('Login failed.');
      }
      const user = resolveSupabaseMember(data.user, store);
      if (!user.id.startsWith('sb-') && data.user.email) {
        recordClaimedMember(user.id, data.user.email);
      }
      return { authenticated: true, rememberMe, user };
    }

    const found = store.members.find((m) => m.email.toLowerCase() === email.trim().toLowerCase());
    if (!found || password.length < 4) {
      throw new Error('Invalid email or password.');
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
    teamId: TeamId | null;
    handicap: number;
    linkedMemberId?: string;
  }): Promise<{ authenticated: boolean; needsEmailConfirm?: boolean; user: Member | null }> => {
    if ((await detectMode()) === 'backend') {
      const res = await request<{ authenticated: boolean; user: Member }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return { ...res, user: normalizeMember(res.user) };
    }
    const store = await loadStaticStore();
    if (isSupabaseConfigured) {
      const cleanEmail = payload.email.trim().toLowerCase();
      const cleanName = payload.name.trim();
      let linkedId = payload.linkedMemberId?.trim() || '';
      let effectiveTeamId: TeamId | null = payload.teamId;
      let effectiveHandicap = Number.isFinite(payload.handicap) ? payload.handicap : 12.0;

      // Auto-link to canonical OCGB roster member if user typed their name without picking from dropdown
      if (!linkedId && cleanName) {
        const autoMatched = findRosterMemberByNameOrAlias(store.members, cleanName);
        if (autoMatched) {
          linkedId = autoMatched.id;
        }
      }

      if (linkedId) {
        const rosterMatch = store.members.find((m) => m.id === linkedId);
        if (rosterMatch) {
          effectiveTeamId = rosterMatch.teamId;
          effectiveHandicap = rosterMatch.handicap;
        }
      }

      // Prevent duplicate accounts from claiming an already-registered OCGB roster profile
      if (linkedId) {
        let alreadyClaimed = Boolean(loadClaimedMembers()[linkedId]);
        if (!alreadyClaimed) {
          try {
            const { data: existingClaim, error: claimErr } = await supabase
              .from('ocgb_profiles')
              .select('member_id')
              .eq('member_id', linkedId)
              .maybeSingle();
            if (!claimErr && existingClaim) {
              alreadyClaimed = true;
            }
          } catch {
            // Optional table not yet created
          }
        }
        if (alreadyClaimed) {
          throw new Error(
            `${cleanName} 프로필은 이미 가입된 계정이 있습니다. 기존 이메일로 로그인해 주세요. (${cleanName}'s OCGB roster profile is already linked to an existing account. Please sign in with the registered email.)`,
          );
        }
      }

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: payload.password,
        options: {
          data: {
            full_name: cleanName,
            member_id: linkedId,
            team_id: effectiveTeamId ?? '',
            handicap: effectiveHandicap,
            role: 'member',
          },
        },
      });
      if (error) {
        if (/already registered/i.test(error.message)) {
          throw new Error(
            '이미 가입된 이메일입니다. 로그인 탭에서 로그인해 주세요. (This email is already registered.)',
          );
        }
        throw new Error(error.message);
      }

      // Immediately use session if Supabase autoconfirm is enabled; otherwise try direct sign-in
      let activeSession = data.session;
      let activeUser = data.user;
      if (!activeSession) {
        const signInRes = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: payload.password,
        });
        if (!signInRes.error && signInRes.data.session) {
          activeSession = signInRes.data.session;
          activeUser = signInRes.data.user;
        }
      }

      if (activeSession && activeUser) {
        const resolved = resolveSupabaseMember(activeUser, store);
        try {
          const { error: upsertErr } = await supabase
            .from('ocgb_profiles')
            .upsert(buildProfileUpsertPayload(activeUser.id, resolved), { onConflict: 'user_id' });
          if (upsertErr && upsertErr.code === '23505') {
            await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
            throw new Error(
              `${cleanName} 프로필은 이미 다른 계정과 연결되어 있습니다. 기존 이메일로 로그인해 주세요. (${cleanName}'s OCGB roster profile is already claimed by another account.)`,
            );
          }
        } catch (err) {
          if (err instanceof Error && err.message.includes('already claimed')) {
            throw err;
          }
          // Optional table not yet created — auth user_metadata already stores everything!
        }
        if (linkedId) {
          recordClaimedMember(linkedId, cleanEmail);
        }
        return {
          authenticated: true,
          needsEmailConfirm: false,
          user: resolved,
        };
      }

      throw new Error(
        'Supabase 프로젝트 설정에서 "Confirm email"이 아직 켜져 있습니다. Supabase Dashboard → Authentication → Providers → Email → Confirm email을 OFF로 꺼주시면 인증 메일 없이 바로 가입·로그인됩니다.',
      );
    }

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
      joinedYear: 2027,
      profilePhoto: '/assets/emblem-ocgb.png',
      handicap: payload.handicap,
      rounds: 0,
      total: 0,
      toPar: 0,
      avgScore: 0,
      bestRound: 0,
      birdies: 0,
      roundScores: [],
      favoriteCourse: 'Talega Golf Club',
      bioEn: 'New 2027 OCGB member!',
      bioKr: '2027년 OCGB 신규 정회원입니다!',
      witb: {
        driver: '',
        wood: '',
        hybrid: '',
        irons: '',
        wedges: '',
        putter: '',
        ball: '',
        bag: '',
      },
      ghin: {
        number: String(10490000 + store.members.length),
        index: payload.handicap,
        club: 'Oc Golfbang (SCGA)',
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

  resetPassword: async (email: string) => {
    if (!isSupabaseConfigured) {
      throw new Error('Password reset requires cloud auth.');
    }
    const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL || '/'}`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  logout: async () => {
    if ((await detectMode()) === 'backend') {
      return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    }
    if (isSupabaseConfigured) {
      await supabase.auth.signOut({ scope: 'global' }).catch(() => {});
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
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
    return mergeCloudProfiles(store.members);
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
    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess.session?.user;
      if (!authUser) throw new Error('Please sign in first.');
      const witb: MemberWitb = {
        driver: payload.driver,
        wood: payload.wood,
        hybrid: payload.hybrid,
        irons: payload.irons,
        wedges: payload.wedges,
        putter: payload.putter,
        ball: payload.ball,
        bag: payload.bag,
      };
      const { data: updatedAuth, error } = await supabase.auth.updateUser({
        data: {
          favorite_course: payload.favoriteCourse,
          bio_en: payload.bioEn,
          bio_kr: payload.bioKr,
          handicap: payload.handicap,
          witb,
        },
      });
      if (error) throw new Error(error.message);
      const mergedMembers = await mergeCloudProfiles(store.members);
      const resolved = resolveSupabaseMember(updatedAuth.user ?? authUser, {
        ...store,
        members: mergedMembers,
      });
      const nextMember = normalizeMember({
        ...resolved,
        handicap: payload.handicap,
        favoriteCourse: payload.favoriteCourse,
        bioEn: payload.bioEn,
        bioKr: payload.bioKr,
        witb,
      });
      try {
        await supabase
          .from('ocgb_profiles')
          .upsert(buildProfileUpsertPayload(authUser.id, nextMember), { onConflict: 'user_id' });
      } catch {
        // Optional table not yet created — auth user_metadata already persisted!
      }
      saveLocalMemberOverride(nextMember);
      const idx = store.members.findIndex((m) => m.id === nextMember.id);
      if (idx !== -1) {
        store.members[idx] = nextMember;
        saveStaticStore(store);
      }
      return nextMember;
    }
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
    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess.session?.user;
      if (!authUser) throw new Error('Please sign in first.');

      // 1. Keep 100% original dimensions & resolution (PNG auto-converted to HD JPEG at original size)
      const prepared = await prepareOriginalImage(file);
      let photoUrl = '';
      let uploadedToStorage = false;
      try {
        const storagePath = `${authUser.id}/avatar-${Date.now()}.${prepared.ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('ocgb-avatars')
          .upload(storagePath, prepared.blob, { upsert: false, contentType: prepared.mime });
        if (!uploadErr) {
          const { data: pub } = supabase.storage.from('ocgb-avatars').getPublicUrl(storagePath);
          if (pub?.publicUrl) {
            photoUrl = pub.publicUrl;
            uploadedToStorage = true;
          }
        } else {
          console.warn('[OCGB Avatar Upload]', uploadErr.message);
        }
      } catch (err) {
        console.warn('[OCGB Avatar Upload Error]', err);
      }

      // Fallback when Storage bucket policy blocks upload: keep FULL ORIGINAL if <= 1.4MB,
      // or smoothly fit to crisp Retina HD JPEG so Supabase Postgres upsert NEVER hits 413 Payload Too Large!
      let fallbackCompact = '';
      if (!uploadedToStorage) {
        photoUrl =
          prepared.dataUrl.length <= 1_400_000
            ? prepared.dataUrl
            : await encodeBoundedHdJpeg(file, 1_400_000, 1400);
        const { compactDataUrl } = await compressAvatarImage(file);
        fallbackCompact = compactDataUrl;
      }

      const mergedMembers = await mergeCloudProfiles(store.members);
      const resolved = resolveSupabaseMember(authUser, { ...store, members: mergedMembers });
      let updatedMember = normalizeMember({ ...resolved, profilePhoto: photoUrl });

      // 2. Persist in shared `ocgb_profiles` table FIRST and verify success (never fail silently!)
      let dbErrorMsg = '';
      const payload = buildProfileUpsertPayload(authUser.id, updatedMember);
      let { error: dbErr } = await supabase
        .from('ocgb_profiles')
        .upsert(payload, { onConflict: 'user_id' });

      if (dbErr) {
        console.warn('[OCGB Profile Photo Upsert Retry]', dbErr.message);
        // Retry 1: direct UPDATE by user_id (avoids any unique member_id conflict)
        const updRes = await supabase
          .from('ocgb_profiles')
          .update({
            profile_photo_url: photoUrl,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', authUser.id)
          .select('user_id');

        if (!updRes.error && updRes.data && updRes.data.length > 0) {
          dbErr = null;
        } else if (!uploadedToStorage) {
          // Retry 2: smaller crisp 960px JPEG in case payload size caused the error
          const smallerUrl = await encodeBoundedHdJpeg(file, 600_000, 960);
          updatedMember = normalizeMember({ ...resolved, profilePhoto: smallerUrl });
          const retryPayload = buildProfileUpsertPayload(authUser.id, updatedMember);
          const retryRes = await supabase
            .from('ocgb_profiles')
            .upsert(retryPayload, { onConflict: 'user_id' });
          if (!retryRes.error) {
            photoUrl = smallerUrl;
            dbErr = null;
          } else {
            dbErrorMsg = retryRes.error.message;
          }
        } else {
          dbErrorMsg = updRes.error?.message || dbErr.message;
        }
      }

      if (dbErr && dbErrorMsg) {
        throw new Error(`프로필 사진 저장 실패: ${dbErrorMsg}`);
      }

      // 3. Also sync compact/CDN URL in Supabase Auth user_metadata AFTER DB save succeeds
      await supabase.auth
        .updateUser({
          data: { profile_photo: uploadedToStorage ? photoUrl : fallbackCompact },
        })
        .catch(() => {});

      // 4. Persist override locally for instant refresh
      saveLocalMemberOverride(updatedMember);
      const idx = store.members.findIndex((m) => m.id === updatedMember.id);
      if (idx !== -1) {
        store.members[idx] = updatedMember;
        saveStaticStore(store);
      }
      return updatedMember;
    }
    const { dataUrl } = await compressAvatarImage(file);
    const uid = getStaticUserId();
    const idx = store.members.findIndex((m) => m.id === uid);
    if (idx === -1) throw new Error('Please sign in first.');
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
    const mergedMembers = await mergeCloudProfiles(store.members);
    let authUser: SupabaseUser | null = null;
    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      authUser = sess.session?.user ?? null;
    }
    const resolvedMe = authUser
      ? resolveSupabaseMember(authUser, { ...store, members: mergedMembers })
      : null;
    const resolvedId = targetId === 'me' ? resolvedMe?.id ?? getStaticUserId() : targetId;
    const targetMember =
      mergedMembers.find((m) => m.id === resolvedId) ??
      (resolvedMe && resolvedMe.id === resolvedId ? resolvedMe : null);
    if (!targetMember) throw new Error('Member not found.');

    const nextIndex = Number.isFinite(Number(payload.ghinIndex))
      ? Number(payload.ghinIndex)
      : targetMember.handicap;
    const nextExp = payload.ghinExpireDate || targetMember.ghin.expireDate || '2027-12-31';
    const nextNum = payload.ghinNumber.replace(/[^0-9]/g, '');
    const updatedMember = normalizeMember({
      ...targetMember,
      handicap: nextIndex,
      ghin: {
        number: nextNum,
        index: nextIndex,
        club: payload.ghinClub || targetMember.ghin.club,
        expireDate: nextExp,
        status: computeGhinStatus(nextNum, nextExp),
        lastSynced: new Date().toISOString(),
      },
    });

    if (isSupabaseConfigured && authUser && resolvedMe?.id === updatedMember.id) {
      await supabase.auth
        .updateUser({
          data: {
            handicap: nextIndex,
            ghin_number: nextNum,
            ghin_expire_date: nextExp,
            ghin_club: updatedMember.ghin.club,
          },
        })
        .catch(() => {});
      try {
        await supabase
          .from('ocgb_profiles')
          .upsert(buildProfileUpsertPayload(authUser.id, updatedMember), {
            onConflict: 'user_id',
          });
      } catch {
        // Optional table not yet created
      }
    }

    saveLocalMemberOverride(updatedMember);
    const idx = store.members.findIndex((m) => m.id === updatedMember.id);
    if (idx !== -1) {
      store.members[idx] = updatedMember;
      saveStaticStore(store);
    }
    return {
      member: updatedMember,
      syncSource: (payload.mode === 'api' ? 'scga_sandbox' : 'manual') as 'scga_sandbox' | 'manual',
      apiConfigured: false,
      note: isSupabaseConfigured
        ? 'Saved to your OCGB cloud profile.'
        : 'Saved in browser storage.',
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
    const list = store.tournaments.map(normalizeTournament);
    if (isSupabaseConfigured) {
      try {
        const [{ data: sess }, { data: rsvps, error }] = await Promise.all([
          supabase.auth.getSession(),
          supabase.from('ocgb_rsvps').select('tournament_id, user_id'),
        ]);
        if (!error && Array.isArray(rsvps)) {
          const myUid = sess.session?.user?.id ?? '';
          const counts = new Map<string, number>();
          const mySet = new Set<string>();
          for (const r of rsvps as { tournament_id: string; user_id: string }[]) {
            if (r.tournament_id.startsWith(GALLERY_LIKE_PREFIX)) continue;
            counts.set(r.tournament_id, (counts.get(r.tournament_id) ?? 0) + 1);
            if (myUid && r.user_id === myUid) mySet.add(r.tournament_id);
          }
          return list.map((t) => ({
            ...t,
            rsvpCount: Math.max(t.rsvpCount, counts.get(t.id) ?? 0),
            isRegistered: mySet.has(t.id) || t.isRegistered,
          }));
        }
      } catch {
        // Optional cloud table not created yet
      }
    }
    return list;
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

    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess.session?.user;
      if (authUser) {
        try {
          const { data: existing, error: selErr } = await supabase
            .from('ocgb_rsvps')
            .select('id')
            .eq('tournament_id', tournamentId)
            .eq('user_id', authUser.id)
            .maybeSingle();
          if (!selErr) {
            if (existing) {
              await supabase
                .from('ocgb_rsvps')
                .delete()
                .eq('tournament_id', tournamentId)
                .eq('user_id', authUser.id);
              t.isRegistered = false;
            } else {
              const me = resolveSupabaseMember(authUser, store);
              await supabase.from('ocgb_rsvps').insert({
                tournament_id: tournamentId,
                user_id: authUser.id,
                member_name: me.name,
              });
              t.isRegistered = true;
            }
            const { count } = await supabase
              .from('ocgb_rsvps')
              .select('*', { count: 'exact', head: true })
              .eq('tournament_id', tournamentId);
            t.rsvpCount = count ?? t.rsvpCount;
            saveStaticStore(store);
            return { tournamentId, isRegistered: t.isRegistered, rsvpCount: t.rsvpCount };
          }
        } catch {
          // Fallback to local toggle if table not yet created
        }
      }
    }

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
    let photos = store.gallery.map(normalizePhoto);

    if (isSupabaseConfigured) {
      try {
        const [
          { data: sess },
          { data: cloudRows, error: pErr },
          { data: cloudComments, error: cErr },
          { data: cloudLikes, error: lErr },
        ] = await Promise.all([
          supabase.auth.getSession(),
          supabase
            .from('ocgb_board_posts')
            .select('*')
            .eq('category', GALLERY_POST_CATEGORY)
            .order('published_at', { ascending: false }),
          supabase
            .from('ocgb_board_comments')
            .select('*')
            .order('created_at', { ascending: true }),
          supabase
            .from('ocgb_rsvps')
            .select('tournament_id, user_id')
            .like('tournament_id', `${GALLERY_LIKE_PREFIX}%`),
        ]);

        const myUid = sess.session?.user?.id ?? '';

        if (!pErr && Array.isArray(cloudRows) && cloudRows.length > 0) {
          const existingIds = new Set(photos.map((p) => p.id));
          const cloudPhotos: GalleryPhoto[] = [];
          for (const row of cloudRows as {
            id: string;
            title: string;
            content: string;
            author_id: string | null;
            author_name: string;
            published_at: string;
          }[]) {
            if (existingIds.has(row.id)) continue;
            let meta: {
              caption?: string;
              album?: string;
              imageUrl?: string;
              images?: string[];
              eventDate?: string;
              bandUrl?: string;
            } = {};
            try {
              meta = JSON.parse(row.content || '{}') as typeof meta;
            } catch {
              meta = { caption: row.content };
            }
            const imgs =
              Array.isArray(meta.images) && meta.images.length > 0
                ? meta.images.filter(Boolean)
                : meta.imageUrl
                  ? [meta.imageUrl]
                  : [];
            if (imgs.length === 0) continue;
            const normAlbum = meta.album === 'tournament' ? 'tournament' : 'free';
            cloudPhotos.push(
              normalizePhoto({
                id: row.id,
                titleEn: row.title,
                titleKr: row.title,
                captionEn: meta.caption ?? '',
                captionKr: meta.caption ?? '',
                album: normAlbum,
                eventDate: meta.eventDate || (row.published_at || '').slice(0, 10),
                imageUrl: imgs[0],
                images: imgs,
                bandUrl: meta.bandUrl || undefined,
                photographer: row.author_name || 'OCGB Member',
                uploaderId: row.author_id,
                canDelete: Boolean(myUid && row.author_id && row.author_id === myUid),
                likesCount: 0,
                likedByMe: false,
                comments: [],
              }),
            );
          }
          photos = [...cloudPhotos, ...photos];
        }

        if (!cErr && Array.isArray(cloudComments) && cloudComments.length > 0) {
          const byPhoto = new Map<string, GalleryComment[]>();
          for (const cc of cloudComments as {
            id: string;
            post_id: string;
            author_name: string;
            content: string;
            created_at: string;
          }[]) {
            if (!byPhoto.has(cc.post_id)) byPhoto.set(cc.post_id, []);
            byPhoto.get(cc.post_id)!.push({
              id: cc.id,
              authorName: cc.author_name,
              content: cc.content,
              createdAt: cc.created_at,
            });
          }
          photos = photos.map((p) => {
            const extra = byPhoto.get(p.id);
            if (!extra) return p;
            const seen = new Set(p.comments.map((c) => c.id));
            return {
              ...p,
              comments: [...p.comments, ...extra.filter((c) => !seen.has(c.id))],
            };
          });
        }

        if (!lErr && Array.isArray(cloudLikes) && cloudLikes.length > 0) {
          const myUid = sess.session?.user?.id ?? '';
          const likeCounts = new Map<string, number>();
          const likedSet = new Set<string>();
          for (const lk of cloudLikes as { tournament_id: string; user_id: string }[]) {
            const pid = lk.tournament_id.slice(GALLERY_LIKE_PREFIX.length);
            likeCounts.set(pid, (likeCounts.get(pid) ?? 0) + 1);
            if (myUid && lk.user_id === myUid) likedSet.add(pid);
          }
          photos = photos.map((p) => {
            const cloudCnt = likeCounts.get(p.id) ?? 0;
            return {
              ...p,
              likesCount: p.id.startsWith('gal-u-') ? cloudCnt : p.likesCount + cloudCnt,
              likedByMe: likedSet.has(p.id) || p.likedByMe,
            };
          });
        }
      } catch (err) {
        console.warn('[OCGB Gallery Load]', err);
      }
    }

    if (album && album !== 'all') {
      return photos.filter((p) => p.album === album);
    }
    return photos;
  },

  uploadInlineImage: async (file: File, maxDbBytes = 650_000): Promise<string> => {
    const prepared = await prepareOriginalImage(file);
    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess.session?.user;
      if (authUser) {
        try {
          const storagePath = `${authUser.id}/post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${prepared.ext}`;
          const { error: upErr } = await supabase.storage
            .from('ocgb-avatars')
            .upload(storagePath, prepared.blob, { upsert: false, contentType: prepared.mime });
          if (!upErr) {
            const { data: pub } = supabase.storage.from('ocgb-avatars').getPublicUrl(storagePath);
            if (pub?.publicUrl) return pub.publicUrl;
          }
        } catch {
          // Fallback to bounded HD JPEG below
        }
      }
    }
    return prepared.dataUrl.length <= maxDbBytes
      ? prepared.dataUrl
      : await encodeBoundedHdJpeg(file, maxDbBytes, 1400);
  },

  uploadInlineVideo: async (file: File): Promise<string> => {
    const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50MB Supabase Storage limit
    if (file.size > MAX_VIDEO_BYTES) {
      throw new Error(
        `동영상 용량이 50MB를 초과합니다 (${(file.size / (1024 * 1024)).toFixed(1)}MB). 50MB 이하 파일로 올리거나 YouTube/BAND 영상 링크를 붙여넣어 주세요.`,
      );
    }
    const extMatch = file.name.toLowerCase().match(/\.(mp4|mov|webm|m4v|ogv)$/);
    const ext = extMatch ? extMatch[1] : 'mp4';
    const mime =
      file.type && file.type.startsWith('video/')
        ? file.type
        : ext === 'mov'
          ? 'video/quicktime'
          : ext === 'webm'
            ? 'video/webm'
            : 'video/mp4';

    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess.session?.user;
      if (!authUser) throw new Error('동영상을 업로드하려면 먼저 로그인해 주세요.');
      const storagePath = `${authUser.id}/video-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('ocgb-avatars')
        .upload(storagePath, file, { upsert: false, contentType: mime });
      if (upErr) {
        throw new Error(`동영상 업로드 실패: ${upErr.message}`);
      }
      const { data: pub } = supabase.storage.from('ocgb-avatars').getPublicUrl(storagePath);
      if (pub?.publicUrl) return pub.publicUrl;
      throw new Error('동영상 CDN URL 생성에 실패했습니다.');
    }
    return await fileToDataUrl(file);
  },

  uploadGalleryPhoto: async (
    fd: FormData,
    onProgress?: (done: number, total: number) => void,
  ) => {
    if ((await detectMode()) === 'backend') {
      const p = await request<GalleryPhoto>('/api/gallery', { method: 'POST', body: fd });
      return normalizePhoto(p);
    }
    const store = await loadStaticStore();
    const rawMulti = fd.getAll('images').filter((v): v is File => v instanceof File && v.size > 0);
    const singleFile = fd.get('image');
    const files: File[] =
      rawMulti.length > 0
        ? rawMulti
        : singleFile instanceof File && singleFile.size > 0
          ? [singleFile]
          : [];
    const extraMediaUrls = fd
      .getAll('mediaUrls')
      .map((v) => String(v ?? '').trim())
      .filter(Boolean);
    const title = String(fd.get('title') ?? '').trim();
    const caption = String(fd.get('caption') ?? '').trim();
    const bandUrl = String(fd.get('bandUrl') ?? '').trim() || undefined;
    const rawAlbum = String(fd.get('album') ?? 'tournament');
    const album = rawAlbum === 'tournament' ? 'tournament' : 'free';
    if ((files.length === 0 && extraMediaUrls.length === 0) || !title) {
      throw new Error('제목과 사진/동영상(1개 이상)을 선택해 주세요.');
    }

    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess.session?.user;
      if (!authUser) {
        throw new Error('Please sign in first to upload gallery photos.');
      }

      const mergedMembers = await mergeCloudProfiles(store.members);
      const me = resolveSupabaseMember(authUser, { ...store, members: mergedMembers });

      const imageOnlyCount = files.filter((f) => !isDirectVideoFile(f)).length;
      const perPhotoDbBudget = Math.max(
        260_000,
        Math.floor(2_100_000 / Math.max(1, imageOnlyCount)),
      );
      const startDim = imageOnlyCount === 1 ? 1920 : imageOnlyCount <= 4 ? 1400 : 1200;

      const urls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        let url = '';
        if (isDirectVideoFile(file)) {
          url = await api.uploadInlineVideo(file);
        } else {
          const prepared = await prepareOriginalImage(file);
          try {
            const storagePath = `${authUser.id}/gallery-${Date.now()}-${i}.${prepared.ext}`;
            const { error: upErr } = await supabase.storage
              .from('ocgb-avatars')
              .upload(storagePath, prepared.blob, { upsert: false, contentType: prepared.mime });
            if (!upErr) {
              const { data: pub } = supabase.storage.from('ocgb-avatars').getPublicUrl(storagePath);
              if (pub?.publicUrl) url = pub.publicUrl;
            }
          } catch {
            // fallback below
          }
          if (!url) {
            url =
              prepared.dataUrl.length <= perPhotoDbBudget
                ? prepared.dataUrl
                : await encodeBoundedHdJpeg(file, perPhotoDbBudget, startDim);
          }
        }
        urls.push(url);
        onProgress?.(i + 1, files.length);
      }

      const allMedia = [...urls, ...extraMediaUrls];
      return await saveCloudGalleryPhotoRow(authUser.id, me, title, caption, album, allMedia, bandUrl);
    }

    const uid = getStaticUserId();
    const me = store.members.find((m) => m.id === uid);
    const urls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      urls.push(await fileToDataUrl(files[i]));
      onProgress?.(i + 1, files.length);
    }
    const allMedia = [...urls, ...extraMediaUrls];
    const photo: GalleryPhoto = {
      id: `gal-u-${Date.now().toString(36)}`,
      titleEn: title,
      titleKr: title,
      captionEn: caption,
      captionKr: caption,
      album,
      eventDate: new Date().toISOString().slice(0, 10),
      imageUrl: allMedia[0],
      images: allMedia,
      bandUrl,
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
    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess.session?.user;
      if (authUser) {
        const key = `${GALLERY_LIKE_PREFIX}${photoId}`;
        const { data: existing, error: selErr } = await supabase
          .from('ocgb_rsvps')
          .select('id')
          .eq('tournament_id', key)
          .eq('user_id', authUser.id)
          .maybeSingle();
        if (!selErr) {
          let likedByMe = false;
          if (existing) {
            await supabase
              .from('ocgb_rsvps')
              .delete()
              .eq('tournament_id', key)
              .eq('user_id', authUser.id);
            likedByMe = false;
          } else {
            const mergedMembers = await mergeCloudProfiles(store.members);
            const me = resolveSupabaseMember(authUser, { ...store, members: mergedMembers });
            await supabase.from('ocgb_rsvps').insert({
              tournament_id: key,
              user_id: authUser.id,
              member_name: me.name,
            });
            likedByMe = true;
          }
          const { count } = await supabase
            .from('ocgb_rsvps')
            .select('*', { count: 'exact', head: true })
            .eq('tournament_id', key);
          return { photoId, likedByMe, likesCount: count ?? 0 };
        }
      }
    }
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
    let me: Member | undefined;
    let authUserId: string | null = null;
    if (isSupabaseConfigured) {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        authUserId = data.session.user.id;
        const mergedMembers = await mergeCloudProfiles(store.members);
        me = resolveSupabaseMember(data.session.user, { ...store, members: mergedMembers });
      }
    } else {
      const uid = getStaticUserId();
      me = store.members.find((m) => m.id === uid);
    }
    const c: GalleryComment = {
      id: `gc-${Date.now().toString(36)}`,
      authorName: me?.name ?? 'OCGB Member',
      content,
      createdAt: new Date().toISOString(),
    };
    if (isSupabaseConfigured && authUserId) {
      const { error } = await supabase.from('ocgb_board_comments').insert({
        id: c.id,
        post_id: photoId,
        author_id: authUserId,
        author_name: c.authorName,
        content: c.content,
        created_at: c.createdAt,
      });
      if (error) throw new Error(`댓글 저장 실패: ${error.message}`);
      return c;
    }
    const p = store.gallery.find((x) => x.id === photoId);
    if (!p) throw new Error('Photo not found.');
    p.comments.push(c);
    saveStaticStore(store);
    return c;
  },

  updateGalleryPhoto: async (
    photoId: string,
    payload: {
      title: string;
      caption: string;
      album: 'tournament' | 'free';
      eventDate: string;
      keptImages: string[];
      newFiles?: File[];
      bandUrl?: string;
    },
    onProgress?: (done: number, total: number) => void,
  ) => {
    const newFiles = payload.newFiles ?? [];
    const totalCount = payload.keptImages.length + newFiles.length;
    if (!payload.title.trim() || totalCount === 0) {
      throw new Error('제목과 최소 1개 이상의 사진/동영상이 필요합니다.');
    }

    const uploadedNew: string[] = [];
    if (newFiles.length > 0) {
      const perPhotoDbBudget = Math.max(
        260_000,
        Math.floor(2_100_000 / Math.max(1, totalCount)),
      );
      for (let i = 0; i < newFiles.length; i++) {
        const f = newFiles[i];
        const url = isDirectVideoFile(f)
          ? await api.uploadInlineVideo(f)
          : await api.uploadInlineImage(f, perPhotoDbBudget);
        uploadedNew.push(url);
        onProgress?.(i + 1, newFiles.length);
      }
    }

    const finalImages = [...payload.keptImages, ...uploadedNew];
    const imageUrl = finalImages[0] || '';
    const cleanBandUrl = payload.bandUrl?.trim() || undefined;

    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess.session?.user;
      if (!authUser) throw new Error('Please sign in first.');

      const { data, error } = await supabase
        .from('ocgb_board_posts')
        .update({
          title: payload.title.trim(),
          content: JSON.stringify({
            caption: payload.caption.trim(),
            album: payload.album,
            imageUrl,
            images: finalImages,
            eventDate: payload.eventDate,
            ...(cleanBandUrl ? { bandUrl: cleanBandUrl } : {}),
          }),
        })
        .eq('id', photoId)
        .eq('author_id', authUser.id)
        .select('id');

      if (error) throw new Error(`갤러리 수정 실패: ${error.message}`);
      if (!data || data.length === 0) {
        throw new Error(
          '본인이 올린 사진만 수정할 수 있으며, Supabase UPDATE 권한이 필요합니다.',
        );
      }
      return { ok: true, images: finalImages };
    }

    const store = await loadStaticStore();
    const idx = store.gallery.findIndex((x) => x.id === photoId);
    if (idx !== -1) {
      store.gallery[idx] = normalizePhoto({
        ...store.gallery[idx],
        titleEn: payload.title.trim(),
        titleKr: payload.title.trim(),
        captionEn: payload.caption.trim(),
        captionKr: payload.caption.trim(),
        album: payload.album,
        imageUrl,
        images: finalImages,
        bandUrl: cleanBandUrl,
      });
      saveStaticStore(store);
    }
    return { ok: true, images: finalImages };
  },

  deleteGalleryPhoto: async (photoId: string, imageUrl?: string) => {
    if ((await detectMode()) === 'backend') {
      return request<{ ok: boolean }>(`/api/gallery/${photoId}`, { method: 'DELETE' });
    }
    const store = await loadStaticStore();
    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess.session?.user;
      if (!authUser) throw new Error('Please sign in first.');

      const { data, error } = await supabase
        .from('ocgb_board_posts')
        .delete()
        .eq('id', photoId)
        .eq('author_id', authUser.id)
        .select('id');

      if (error) {
        throw new Error(`사진 삭제 실패: ${error.message}`);
      }
      if (!data || data.length === 0) {
        throw new Error(
          '본인이 올린 사진만 삭제할 수 있으며, Supabase DELETE 권한이 필요합니다.',
        );
      }

      // Best-effort cleanup of likes, comments, and Storage object
      await supabase
        .from('ocgb_rsvps')
        .delete()
        .eq('tournament_id', `${GALLERY_LIKE_PREFIX}${photoId}`)
        .eq('user_id', authUser.id)
        .then(() => {}, () => {});

      if (imageUrl && imageUrl.includes('/object/public/ocgb-avatars/')) {
        const storagePath = decodeURIComponent(
          imageUrl.split('/object/public/ocgb-avatars/')[1]?.split('?')[0] ?? '',
        );
        if (storagePath) {
          await supabase.storage
            .from('ocgb-avatars')
            .remove([storagePath])
            .catch(() => {});
        }
      }

      store.gallery = store.gallery.filter((x) => x.id !== photoId);
      saveStaticStore(store);
      return { ok: true };
    }

    store.gallery = store.gallery.filter((x) => x.id !== photoId);
    saveStaticStore(store);
    return { ok: true };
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
    let posts = store.board.posts.map(normalizePost);
    if (isSupabaseConfigured) {
      try {
        const [
          { data: sess },
          { data: cloudPosts, error: pErr },
          { data: cloudComments, error: cErr },
          { data: cloudLikes, error: lErr },
        ] = await Promise.all([
          supabase.auth.getSession(),
          supabase
            .from('ocgb_board_posts')
            .select('*')
            .neq('category', GALLERY_POST_CATEGORY)
            .order('published_at', { ascending: false }),
          supabase
            .from('ocgb_board_comments')
            .select('*')
            .order('created_at', { ascending: true }),
          supabase
            .from('ocgb_rsvps')
            .select('tournament_id, user_id')
            .like('tournament_id', 'board-like:%'),
        ]);
        const myUid = sess.session?.user?.id ?? '';
        if (!pErr && Array.isArray(cloudPosts)) {
          const cloudMap = new Map<string, BoardPost>();
          for (const cp of cloudPosts as {
            id: string;
            category: string;
            title: string;
            content: string;
            author_id: string | null;
            author_name: string;
            author_team_id: TeamId | null;
            published_at: string;
          }[]) {
            cloudMap.set(
              cp.id,
              normalizePost({
                id: cp.id,
                category: cp.category,
                title: cp.title,
                content: cp.content,
                authorId: cp.author_id,
                authorName: cp.author_name,
                authorTeamId: cp.author_team_id,
                sourceName: null,
                sourceUrl: null,
                imageUrl: extractFirstImageFromContent(cp.content),
                canDelete: Boolean(myUid && cp.author_id && cp.author_id === myUid),
                isPinned: false,
                isAutoNews: false,
                views: 1,
                publishedAt: cp.published_at,
                likesCount: 0,
                likedByMe: false,
                comments: [],
              }),
            );
          }
          // Let Supabase rows override matching local entries and drop stale local 'post-' rows deleted in cloud
          const remainingLocal = posts.filter((p) => {
            if (cloudMap.has(p.id)) return false;
            if (!p.isAutoNews && p.id.startsWith('post-')) return false;
            return true;
          });
          posts = [...Array.from(cloudMap.values()), ...remainingLocal];
        }
        if (!cErr && Array.isArray(cloudComments) && cloudComments.length > 0) {
          const byPost = new Map<string, GalleryComment[]>();
          for (const cc of cloudComments as {
            id: string;
            post_id: string;
            author_name: string;
            content: string;
            created_at: string;
          }[]) {
            if (!byPost.has(cc.post_id)) byPost.set(cc.post_id, []);
            byPost.get(cc.post_id)!.push({
              id: cc.id,
              authorName: cc.author_name,
              content: cc.content,
              createdAt: cc.created_at,
            });
          }
          posts = posts.map((p) => {
            const extra = byPost.get(p.id);
            if (!extra) return p;
            const seen = new Set(p.comments.map((c) => c.id));
            return {
              ...p,
              comments: [...p.comments, ...extra.filter((c) => !seen.has(c.id))],
            };
          });
        }
        if (!lErr && Array.isArray(cloudLikes)) {
          const likeCounts = new Map<string, number>();
          const likedSet = new Set<string>();
          for (const row of cloudLikes as { tournament_id: string; user_id: string }[]) {
            const pid = row.tournament_id.slice('board-like:'.length);
            likeCounts.set(pid, (likeCounts.get(pid) ?? 0) + 1);
            if (myUid && row.user_id === myUid) likedSet.add(pid);
          }
          posts = posts.map((p) => {
            if (!likeCounts.has(p.id) && !likedSet.has(p.id)) return p;
            return {
              ...p,
              likesCount: likeCounts.get(p.id) ?? 0,
              likedByMe: likedSet.has(p.id),
            };
          });
        }
      } catch {
        // Optional cloud tables not created yet
      }
    }
    return {
      lastNewsSync: store.board.lastNewsSync,
      proLeaderboards: store.board.proLeaderboards ?? [],
      posts,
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
    let me: Member | undefined;
    let authUserId: string | null = null;
    if (isSupabaseConfigured) {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        authUserId = data.session.user.id;
        const mergedMembers = await mergeCloudProfiles(store.members);
        me = resolveSupabaseMember(data.session.user, { ...store, members: mergedMembers });
      }
    } else {
      const uid = getStaticUserId();
      me = store.members.find((m) => m.id === uid);
    }
    const post: BoardPost = {
      id: `post-${Date.now().toString(36)}`,
      category: payload.category,
      title: payload.title,
      content: payload.content,
      authorId: authUserId ?? me?.id ?? null,
      authorName: me?.name ?? 'OCGB Member',
      authorTeamId: me?.teamId ?? null,
      sourceName: null,
      sourceUrl: null,
      imageUrl: extractFirstImageFromContent(payload.content),
      canDelete: true,
      isPinned: false,
      isAutoNews: false,
      views: 1,
      publishedAt: new Date().toISOString(),
      likesCount: 0,
      likedByMe: false,
      comments: [],
    };
    if (isSupabaseConfigured && authUserId) {
      const { error } = await supabase.from('ocgb_board_posts').insert({
        id: post.id,
        category: post.category,
        title: post.title,
        content: post.content,
        author_id: authUserId,
        author_name: post.authorName,
        author_team_id: post.authorTeamId,
        published_at: post.publishedAt,
      });
      if (error) {
        throw new Error(`게시글 저장 실패: ${error.message}`);
      }
    }
    store.board.posts.unshift(post);
    saveStaticStore(store);
    return normalizePost(post);
  },

  updateBoardPost: async (
    postId: string,
    payload: { category: string; title: string; content: string },
  ) => {
    if ((await detectMode()) === 'backend') {
      return request<BoardPost>(`/api/board/${postId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    const store = await loadStaticStore();
    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess.session?.user;
      if (!authUser) throw new Error('Please sign in first.');
      const { data, error } = await supabase
        .from('ocgb_board_posts')
        .update({
          category: payload.category,
          title: payload.title.trim(),
          content: payload.content,
        })
        .eq('id', postId)
        .eq('author_id', authUser.id)
        .select('id');
      if (error) throw new Error(`게시글 수정 실패: ${error.message}`);
      if (!data || data.length === 0) {
        throw new Error(
          '본인이 작성한 게시글만 수정할 수 있으며, Supabase UPDATE 권한이 필요합니다.',
        );
      }
    }
    const idx = store.board.posts.findIndex((p) => p.id === postId);
    if (idx !== -1) {
      store.board.posts[idx] = normalizePost({
        ...store.board.posts[idx],
        category: payload.category,
        title: payload.title.trim(),
        content: payload.content,
        imageUrl: extractFirstImageFromContent(payload.content),
      });
      saveStaticStore(store);
    }
    return { ok: true };
  },

  deleteBoardPost: async (postId: string) => {
    if ((await detectMode()) === 'backend') {
      return request<{ ok: boolean }>(`/api/board/${postId}`, { method: 'DELETE' });
    }
    const store = await loadStaticStore();
    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess.session?.user;
      if (!authUser) throw new Error('Please sign in first.');
      const { data, error } = await supabase
        .from('ocgb_board_posts')
        .delete()
        .eq('id', postId)
        .eq('author_id', authUser.id)
        .select('id');
      if (error) throw new Error(`게시글 삭제 실패: ${error.message}`);
      if (!data || data.length === 0) {
        throw new Error('본인이 작성한 게시글만 삭제할 수 있습니다.');
      }
    }
    store.board.posts = store.board.posts.filter((p) => p.id !== postId);
    saveStaticStore(store);
    return { ok: true };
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
    if (isSupabaseConfigured) {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess.session?.user;
      if (authUser) {
        const key = `board-like:${postId}`;
        const { data: existing, error: selErr } = await supabase
          .from('ocgb_rsvps')
          .select('id')
          .eq('tournament_id', key)
          .eq('user_id', authUser.id)
          .maybeSingle();
        if (!selErr) {
          let likedByMe = false;
          if (existing) {
            const { error: delErr } = await supabase
              .from('ocgb_rsvps')
              .delete()
              .eq('tournament_id', key)
              .eq('user_id', authUser.id);
            if (delErr) throw new Error(delErr.message);
            likedByMe = false;
          } else {
            const mergedMembers = await mergeCloudProfiles(store.members);
            const me = resolveSupabaseMember(authUser, { ...store, members: mergedMembers });
            const { error: insErr } = await supabase.from('ocgb_rsvps').insert({
              tournament_id: key,
              user_id: authUser.id,
              member_name: me.name,
            });
            if (insErr) throw new Error(insErr.message);
            likedByMe = true;
          }
          const { count } = await supabase
            .from('ocgb_rsvps')
            .select('*', { count: 'exact', head: true })
            .eq('tournament_id', key);
          return { postId, likedByMe, likesCount: count ?? 0 };
        }
      }
    }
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
    let me: Member | undefined;
    let authUserId: string | null = null;
    if (isSupabaseConfigured) {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        authUserId = data.session.user.id;
        const mergedMembers = await mergeCloudProfiles(store.members);
        me = resolveSupabaseMember(data.session.user, { ...store, members: mergedMembers });
      }
    } else {
      const uid = getStaticUserId();
      me = store.members.find((m) => m.id === uid);
    }
    const c: GalleryComment = {
      id: `bc-${Date.now().toString(36)}`,
      authorName: me?.name ?? 'OCGB Member',
      content,
      createdAt: new Date().toISOString(),
    };
    if (isSupabaseConfigured && authUserId) {
      const { error } = await supabase.from('ocgb_board_comments').insert({
        id: c.id,
        post_id: postId,
        author_id: authUserId,
        author_name: c.authorName,
        content: c.content,
        created_at: c.createdAt,
      });
      if (error) throw new Error(`댓글 등록 실패: ${error.message}`);
    }
    const p = store.board.posts.find((x) => x.id === postId);
    if (p) {
      p.comments.push(c);
      saveStaticStore(store);
    } else if (!isSupabaseConfigured) {
      throw new Error('Post not found.');
    }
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

  getAccountingTransactions: async (): Promise<{
    transactions: AccountingTransaction[];
    setupRequired?: boolean;
  }> => {
    if (!isSupabaseConfigured) {
      return { transactions: [], setupRequired: true };
    }
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session?.user) {
      return { transactions: [] };
    }

    const { data, error } = await supabase
      .from('ocgb_accounting_transactions')
      .select('*')
      .order('tx_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        msg.includes('does not exist') ||
        msg.includes('could not find the table') ||
        msg.includes('schema cache')
      ) {
        return { transactions: [], setupRequired: true };
      }
      throw new Error(error.message);
    }

    interface AccountingRow {
      id: string;
      tx_date: string;
      tx_type: string;
      category: string;
      amount: number | string;
      description: string;
      member_name?: string;
      event_tag?: string;
      payment_method?: string;
      receipt_url?: string;
      notes?: string;
      created_by?: string | null;
      created_by_name?: string;
      created_at?: string;
      updated_at?: string;
    }

    const rows = (data ?? []) as AccountingRow[];
    const RECEIPT_PREFIX = 'storage:ocgb-receipts/';

    const transactions = await Promise.all(
      rows.map(async (r): Promise<AccountingTransaction> => {
        const rawRef = (r.receipt_url ?? '').trim();
        let displayUrl = rawRef;
        if (rawRef.startsWith(RECEIPT_PREFIX)) {
          const storagePath = rawRef.slice(RECEIPT_PREFIX.length);
          const { data: signed } = await supabase.storage
            .from('ocgb-receipts')
            .createSignedUrl(storagePath, 3600);
          displayUrl = signed?.signedUrl ?? '';
        }
        return {
          id: r.id,
          txDate: String(r.tx_date).slice(0, 10),
          txType: r.tx_type === 'expense' ? 'expense' : 'income',
          category: (r.category as AccountingCategory) || 'other',
          amount: Number(r.amount) || 0,
          description: r.description ?? '',
          memberName: r.member_name ?? '',
          eventTag: r.event_tag ?? '',
          paymentMethod: (r.payment_method as AccountingPaymentMethod) || 'venmo',
          receiptUrl: displayUrl,
          receiptStorageRef: rawRef,
          notes: r.notes ?? '',
          createdBy: r.created_by ?? null,
          createdByName: r.created_by_name ?? '',
          createdAt: r.created_at ?? '',
          updatedAt: r.updated_at ?? '',
        };
      }),
    );

    return { transactions };
  },

  uploadAccountingReceipt: async (file: File): Promise<{ storageRef: string; previewUrl: string }> => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured.');
    }
    const { data: sess } = await supabase.auth.getSession();
    const authUser = sess.session?.user;
    if (!authUser) {
      throw new Error('Sign in required.');
    }

    const prepared = await prepareOriginalImage(file);
    const storagePath = `${authUser.id}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.${prepared.ext}`;

    const { error: upErr } = await supabase.storage
      .from('ocgb-receipts')
      .upload(storagePath, prepared.blob, {
        contentType: prepared.mime,
        upsert: false,
      });

    if (!upErr) {
      const { data: signed } = await supabase.storage
        .from('ocgb-receipts')
        .createSignedUrl(storagePath, 3600);
      return {
        storageRef: `storage:ocgb-receipts/${storagePath}`,
        previewUrl: signed?.signedUrl || prepared.dataUrl,
      };
    }

    // Fallback: bounded HD JPEG saved directly in RLS-protected table column
    const compact = await encodeBoundedHdJpeg(file, 900_000, 1400);
    return { storageRef: compact, previewUrl: compact };
  },

  createAccountingTransaction: async (
    input: AccountingTransactionInput,
  ): Promise<AccountingTransaction> => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured.');
    }
    const { data: sess } = await supabase.auth.getSession();
    const authUser = sess.session?.user;
    if (!authUser) throw new Error('Sign in required.');

    const store = await loadStaticStore();
    const mergedMembers = await mergeCloudProfiles(store.members);
    const me = resolveSupabaseMember(authUser, { ...store, members: mergedMembers });

    const id = `acct-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    const storageRef = (input.receiptStorageRef ?? '').trim();

    const { error } = await supabase.from('ocgb_accounting_transactions').insert({
      id,
      tx_date: input.txDate,
      tx_type: input.txType,
      category: input.category,
      amount: Number(input.amount.toFixed(2)),
      description: input.description.trim(),
      member_name: input.memberName.trim(),
      event_tag: input.eventTag.trim(),
      payment_method: input.paymentMethod,
      receipt_url: storageRef,
      notes: input.notes.trim(),
      created_by: authUser.id,
      created_by_name: me.name,
      created_at: nowIso,
      updated_at: nowIso,
    });

    if (error) {
      throw new Error(`회계 내역 저장 실패: ${error.message}`);
    }

    let displayUrl = storageRef;
    const RECEIPT_PREFIX = 'storage:ocgb-receipts/';
    if (storageRef.startsWith(RECEIPT_PREFIX)) {
      const { data: signed } = await supabase.storage
        .from('ocgb-receipts')
        .createSignedUrl(storageRef.slice(RECEIPT_PREFIX.length), 3600);
      displayUrl = signed?.signedUrl ?? '';
    }

    return {
      id,
      txDate: input.txDate,
      txType: input.txType,
      category: input.category,
      amount: Number(input.amount.toFixed(2)),
      description: input.description.trim(),
      memberName: input.memberName.trim(),
      eventTag: input.eventTag.trim(),
      paymentMethod: input.paymentMethod,
      receiptUrl: displayUrl,
      receiptStorageRef: storageRef,
      notes: input.notes.trim(),
      createdBy: authUser.id,
      createdByName: me.name,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  },

  updateAccountingTransaction: async (
    id: string,
    input: AccountingTransactionInput,
  ): Promise<AccountingTransaction> => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured.');
    }
    const { data: sess } = await supabase.auth.getSession();
    const authUser = sess.session?.user;
    if (!authUser) throw new Error('Sign in required.');

    const nowIso = new Date().toISOString();
    const storageRef = (input.receiptStorageRef ?? '').trim();

    const { data, error } = await supabase
      .from('ocgb_accounting_transactions')
      .update({
        tx_date: input.txDate,
        tx_type: input.txType,
        category: input.category,
        amount: Number(input.amount.toFixed(2)),
        description: input.description.trim(),
        member_name: input.memberName.trim(),
        event_tag: input.eventTag.trim(),
        payment_method: input.paymentMethod,
        receipt_url: storageRef,
        notes: input.notes.trim(),
        updated_at: nowIso,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw new Error(`회계 내역 수정 실패: ${error.message}`);
    }

    let displayUrl = storageRef;
    const RECEIPT_PREFIX = 'storage:ocgb-receipts/';
    if (storageRef.startsWith(RECEIPT_PREFIX)) {
      const { data: signed } = await supabase.storage
        .from('ocgb-receipts')
        .createSignedUrl(storageRef.slice(RECEIPT_PREFIX.length), 3600);
      displayUrl = signed?.signedUrl ?? '';
    }

    const row = data as { created_by?: string | null; created_by_name?: string; created_at?: string };
    return {
      id,
      txDate: input.txDate,
      txType: input.txType,
      category: input.category,
      amount: Number(input.amount.toFixed(2)),
      description: input.description.trim(),
      memberName: input.memberName.trim(),
      eventTag: input.eventTag.trim(),
      paymentMethod: input.paymentMethod,
      receiptUrl: displayUrl,
      receiptStorageRef: storageRef,
      notes: input.notes.trim(),
      createdBy: row?.created_by ?? authUser.id,
      createdByName: row?.created_by_name ?? '',
      createdAt: row?.created_at ?? nowIso,
      updatedAt: nowIso,
    };
  },

  deleteAccountingTransaction: async (id: string): Promise<{ ok: boolean }> => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured.');
    }
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session?.user) throw new Error('Sign in required.');

    const { error } = await supabase
      .from('ocgb_accounting_transactions')
      .delete()
      .eq('id', id);

    if (error) {
      throw new Error(`회계 내역 삭제 실패: ${error.message}`);
    }
    return { ok: true };
  },

  /**
   * Public badge-only lookup (returns ONLY member_ids with is_paid=true, zero amounts/notes).
   * Returns null if Supabase RPC hasn't been installed yet so callers can fall back gracefully.
   */
  getTournamentPaidMemberIds: async (tournamentId: string): Promise<string[] | null> => {
    if (!isSupabaseConfigured) return null;
    try {
      const { data, error } = await supabase.rpc('get_tournament_paid_member_ids', {
        p_tournament_id: tournamentId,
      });
      if (error || !Array.isArray(data)) return null;
      return (data as { member_id?: string }[])
        .map((r) => (r.member_id ?? '').trim())
        .filter(Boolean);
    } catch {
      return null;
    }
  },

  getTournamentFees: async (
    tournamentId: string,
  ): Promise<{ fees: TournamentFeeRecord[]; setupRequired?: boolean }> => {
    if (!isSupabaseConfigured) {
      return { fees: [], setupRequired: true };
    }
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session?.user) {
      return { fees: [] };
    }

    const { data, error } = await supabase
      .from('ocgb_tournament_fees')
      .select('*')
      .eq('tournament_id', tournamentId);

    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        msg.includes('does not exist') ||
        msg.includes('could not find the table') ||
        msg.includes('schema cache')
      ) {
        return { fees: [], setupRequired: true };
      }
      throw new Error(error.message);
    }

    interface FeeRow {
      tournament_id: string;
      member_id: string;
      member_name: string;
      team_id?: string;
      is_paid: boolean;
      amount: number | string;
      payment_method?: string;
      paid_date?: string | null;
      notes?: string;
      updated_by?: string | null;
      updated_by_name?: string;
      updated_at?: string;
    }

    const fees = ((data ?? []) as FeeRow[]).map(
      (r): TournamentFeeRecord => ({
        tournamentId: r.tournament_id,
        memberId: r.member_id,
        memberName: r.member_name,
        teamId: r.team_id ?? '',
        isPaid: Boolean(r.is_paid),
        amount: Number(r.amount) || 0,
        paymentMethod: (r.payment_method as AccountingPaymentMethod) || 'venmo',
        paidDate: r.paid_date ? String(r.paid_date).slice(0, 10) : null,
        notes: r.notes ?? '',
        updatedBy: r.updated_by ?? null,
        updatedByName: r.updated_by_name ?? '',
        updatedAt: r.updated_at ?? '',
      }),
    );

    return { fees };
  },

  upsertTournamentFee: async (
    input: TournamentFeeUpsertInput,
  ): Promise<TournamentFeeRecord> => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured.');
    }
    const { data: sess } = await supabase.auth.getSession();
    const authUser = sess.session?.user;
    if (!authUser) throw new Error('Sign in required.');

    const store = await loadStaticStore();
    const mergedMembers = await mergeCloudProfiles(store.members);
    const me = resolveSupabaseMember(authUser, { ...store, members: mergedMembers });
    const nowIso = new Date().toISOString();

    const payload = {
      tournament_id: input.tournamentId,
      member_id: input.memberId,
      member_name: input.memberName.trim(),
      team_id: input.teamId,
      is_paid: input.isPaid,
      amount: Number(Math.max(0, input.amount).toFixed(2)),
      payment_method: input.paymentMethod,
      paid_date: input.isPaid ? input.paidDate || nowIso.slice(0, 10) : null,
      notes: input.notes.trim(),
      updated_by: authUser.id,
      updated_by_name: me.name,
      updated_at: nowIso,
    };

    const { error } = await supabase
      .from('ocgb_tournament_fees')
      .upsert(payload, { onConflict: 'tournament_id,member_id' });

    if (error) {
      throw new Error(`그린피 납부 상태 저장 실패: ${error.message}`);
    }

    return {
      tournamentId: payload.tournament_id,
      memberId: payload.member_id,
      memberName: payload.member_name,
      teamId: payload.team_id,
      isPaid: payload.is_paid,
      amount: payload.amount,
      paymentMethod: input.paymentMethod,
      paidDate: payload.paid_date,
      notes: payload.notes,
      updatedBy: authUser.id,
      updatedByName: me.name,
      updatedAt: nowIso,
    };
  },

  /**
   * Upserts a single deterministic summary row (`acct-gf-<tournamentId>`) in the main Club Account
   * ledger for all collected green fees in that tournament so the main ledger stays clean.
   */
  syncTournamentGreenFeeToLedger: async (params: {
    tournamentId: string;
    txDate: string;
    amount: number;
    description: string;
    memberName: string;
    eventTag: string;
    notes: string;
  }): Promise<{ deleted?: boolean; id: string }> => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured.');
    }
    const { data: sess } = await supabase.auth.getSession();
    const authUser = sess.session?.user;
    if (!authUser) throw new Error('Sign in required.');

    const id = `acct-gf-${params.tournamentId}`;
    if (params.amount <= 0) {
      const { error: delErr } = await supabase
        .from('ocgb_accounting_transactions')
        .delete()
        .eq('id', id);
      if (delErr) throw new Error(`출납부 동기화 실패: ${delErr.message}`);
      return { deleted: true, id };
    }

    const store = await loadStaticStore();
    const mergedMembers = await mergeCloudProfiles(store.members);
    const me = resolveSupabaseMember(authUser, { ...store, members: mergedMembers });
    const nowIso = new Date().toISOString();

    const { error } = await supabase
      .from('ocgb_accounting_transactions')
      .upsert(
        {
          id,
          tx_date: params.txDate,
          tx_type: 'income',
          category: 'green_fee',
          amount: Number(params.amount.toFixed(2)),
          description: params.description.trim(),
          member_name: params.memberName.trim(),
          event_tag: params.eventTag.trim(),
          payment_method: 'venmo',
          notes: params.notes.trim(),
          created_by: authUser.id,
          created_by_name: me.name,
          updated_at: nowIso,
        },
        { onConflict: 'id' },
      );

    if (error) {
      throw new Error(`출납부 합계 반영 실패: ${error.message}`);
    }
    return { id };
  },
};
