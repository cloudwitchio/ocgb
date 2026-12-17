import crypto from 'node:crypto';
import { db } from './db.ts';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

/** Generate a clean, distinct editorial studio portrait SVG data URL per member */
function makeMemberPortrait(
  initials: string,
  teamColor: string,
  shirtColor: string,
  bgTop: string,
  bgBottom: string,
  skinTone: string,
  hairStyle: number,
  hasCap: boolean,
  hasGlasses: boolean,
): string {
  const capSvg = hasCap
    ? `<path d="M58 62 C62 34, 138 34, 142 62 Z" fill="${teamColor}" />
       <path d="M52 62 Q100 50 156 64 Q124 72 52 62 Z" fill="${teamColor}" opacity="0.92" />
       <circle cx="100" cy="48" r="5" fill="#f8f4ea" opacity="0.9" />`
    : hairStyle % 2 === 0
      ? `<path d="M62 72 C62 38, 138 38, 138 72 C132 56, 114 50, 96 52 C78 54, 68 62, 62 72 Z" fill="#1b222c" />`
      : `<path d="M60 76 C58 40, 142 38, 140 76 C134 58, 122 54, 100 54 C78 54, 66 60, 60 76 Z" fill="#232a35" />`;

  const glassesSvg = hasGlasses
    ? `<rect x="75" y="79" width="20" height="12" rx="4" fill="none" stroke="#182230" stroke-width="2.2" />
       <rect x="105" y="79" width="20" height="12" rx="4" fill="none" stroke="#182230" stroke-width="2.2" />
       <line x1="95" y1="84" x2="105" y2="84" stroke="#182230" stroke-width="2" />`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgTop}" />
        <stop offset="100%" stop-color="${bgBottom}" />
      </linearGradient>
    </defs>
    <rect width="200" height="200" fill="url(#bg)" />
    <circle cx="164" cy="36" r="24" fill="#ffffff" opacity="0.16" />
    <path d="M0 155 Q60 132 120 148 T200 140 L200 200 L0 200 Z" fill="#2f5d3a" opacity="0.22" />
    <path d="M32 200 C38 156, 66 138, 100 138 C134 138, 162 156, 168 200 Z" fill="${shirtColor}" />
    <path d="M84 138 L100 162 L116 138 Z" fill="#ffffff" opacity="0.92" />
    <path d="M81 139 L98 154 L90 160 L75 144 Z" fill="${teamColor}" />
    <path d="M119 139 L102 154 L110 160 L125 144 Z" fill="${teamColor}" />
    <rect x="88" y="114" width="24" height="28" rx="10" fill="${skinTone}" />
    <ellipse cx="100" cy="86" rx="34" ry="40" fill="${skinTone}" />
    <circle cx="66" cy="88" r="6" fill="${skinTone}" />
    <circle cx="134" cy="88" r="6" fill="${skinTone}" />
    <circle cx="85" cy="85" r="3" fill="#182230" />
    <circle cx="115" cy="85" r="3" fill="#182230" />
    <path d="M77 77 Q85 73 93 76" stroke="#182230" stroke-width="2.2" fill="none" stroke-linecap="round" />
    <path d="M107 76 Q115 73 123 77" stroke="#182230" stroke-width="2.2" fill="none" stroke-linecap="round" />
    <path d="M89 104 Q100 113 111 104" stroke="#8a4b3a" stroke-width="2.5" fill="none" stroke-linecap="round" />
    ${glassesSvg}
    ${capSvg}
    <rect x="148" y="164" width="40" height="24" rx="6" fill="${teamColor}" opacity="0.92" />
    <text x="168" y="180" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="11" fill="#ffffff">${initials}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const WITB_DRIVERS = [
  'Titleist GT3 9° (Tensei 1K Black 65X)',
  'TaylorMade Qi10 LS 9° (Ventus Black 6X)',
  'Ping G430 Max 10K 9° (Tour AD DI 6S)',
  'Callaway Paradym Ai Smoke TD 9° (Ventus Blue 6S)',
  'Titleist TSR3 10° (Tour AD UB 6S)',
  'TaylorMade Qi35 Core 10.5° (Diamana WB 63S)',
  'Ping G430 LST 9° (HZRDUS Smoke Black 60S)',
  'Cobra Darkspeed LS 9° (Lin-Q M40X 6S)',
  'Srixon ZXi LS 9° (Ventus TR Blue 6S)',
  'Callaway Elyte Triple Diamond 9° (Denali Charcoal 60S)',
];

const WITB_WOODS = [
  'Titleist GT2 15° 3W (Ventus TR Blue 7S)',
  'TaylorMade Qi10 Tour 15° 3W (Tensei AV 75S)',
  'Ping G430 Max 15° 3W (Tour AD IZ 7S)',
  'Callaway Paradym Ai Smoke 16.5° 3HL',
  'Titleist TSR2 18° 5W (HZRDUS Red 70S)',
  'TaylorMade Stealth 2 Plus 15° 3W',
  'Ping G425 Max 17.5° 5W (Alta CB 65S)',
  'Cobra Aerojet 15° 3W (Kai’li White 70S)',
];

const WITB_HYBRIDS = [
  'Titleist TSR2 21° Hybrid (GOST Stiff)',
  'Ping G430 19° Hybrid (Tour Chrome 85S)',
  'TaylorMade Qi10 19° Rescue (Ventus Blue HB 8S)',
  'Srixon ZX Mk II Utility 3-Iron (20°)',
  'Titleist U505 3-Iron (Tour AD DI Hybrid 85S)',
  'Callaway Apex UW 19° (HZRDUS Black 80S)',
  'Ping iCrossover 20° (Tour 2.0 Chrome 85S)',
  'TaylorMade SIM2 Rescue 19.5°',
];

const WITB_IRONS = [
  'Titleist T100 4-PW (Project X LZ 6.0)',
  'Mizuno Pro 243 4-PW (Nippon Modus 120S)',
  'TaylorMade P770 4-PW (KBS C-Taper Lite 110S)',
  'Srixon ZX7 Mk II 4-PW (Dynamic Gold S300)',
  'Ping i230 4-PW (Nippon Modus 105S)',
  'Callaway Apex Pro ’24 4-PW (DG Mid 115 S300)',
  'Miura TC-201 4-PW (SteelFiber i95 Stiff)',
  'Titleist T150 5-PW (AMT Tour White S300)',
  'Mizuno JPX 925 Forged 5-PW (Modus 115S)',
  'TaylorMade P790 5-PW (Dynamic Gold 105 S300)',
];

const WITB_WEDGES = [
  'Titleist Vokey SM10 50° / 54° / 58°',
  'Titleist Vokey SM9 52° / 56° / 60° (Raw)',
  'TaylorMade MG4 50° / 54° / 60° (LB)',
  'Cleveland RTX 6 ZipCore 52° / 56° / 60°',
  'Callaway Opus 50° / 54° / 58° (Tour Chrome)',
  'Ping s159 50° / 54° / 58° (Midnight)',
];

const WITB_PUTTERS = [
  'Scotty Cameron Newport 2 Super Select',
  'Scotty Cameron Phantom 5.5 (34")',
  'L.A.B. Golf DF3 Custom Navy (34.5")',
  'TaylorMade Spider Tour X L-Neck',
  'Odyssey Ai-ONE Jailbird Mini DB',
  'Bettinardi Queen B #6 (34")',
  'Scotty Cameron Squareback 2',
  'Ping PLD Anser Matte Black',
];

const WITB_BALLS = [
  'Titleist Pro V1',
  'Titleist Pro V1x',
  'Titleist Pro V1x Left Dash',
  'TaylorMade TP5x',
  'Callaway Chrome Tour X',
  'Bridgestone Tour B XS',
  'Srixon Z-Star XV',
];

const WITB_BAGS = [
  'Vessel Player IV Pro Stand (Navy/White)',
  'Titleist Players 4 Carbon Stand',
  'Jones Trouper R Stand (Cream/Navy)',
  'Ping Hoofer Lite (OCGB Custom)',
  'Stitch SL2 Gen 2 (Tour White)',
  'Ghost Golf Anyday 14-Way (Oreo)',
];

const OC_COURSES = [
  'Pelican Hill Golf Club (Ocean South)',
  'Coto de Caza Golf & Racquet Club',
  'Oak Creek Golf Club',
  'Monarch Beach Golf Links',
  'Strawberry Farms Golf Club',
  'Tijeras Creek Golf Club',
  'Arroyo Trabuco Golf Club',
  'Black Gold Golf Club',
  'Trump National Golf Club LA',
  'Dove Canyon Golf Club',
];

type TeamId = 'white-tigers' | 'blue-dragons' | 'red-phoenix' | 'black-tortoises';

interface OfficialRosterMember {
  name: string;
  koreanName: string;
  teamId: TeamId;
  handicap: number;
  isCaptain?: boolean;
  isAdmin?: boolean;
  rosterType: 'Counting' | 'Non-counting';
}

/**
 * Official OCGB (Oc Golfbang) 4-Team Roster — 48 Active Members (12 per team)
 * Team assignments & Captains from official team sheet;
 * Handicap Indexes updated from latest USGA/SCGA GHIN club roster.
 */
const OFFICIAL_48_ROSTER: OfficialRosterMember[] = [
  // ============ TEAM A: WHITE TIGERS (백호) — 12 Members ============
  { name: 'Ilam Park', koreanName: '박일암', teamId: 'white-tigers', handicap: 8.1, isCaptain: true, isAdmin: true, rosterType: 'Counting' },
  { name: 'Patrick Kim', koreanName: '김동환', teamId: 'white-tigers', handicap: 1.6, rosterType: 'Counting' },
  { name: 'Jong Choi', koreanName: '최종 (John Choi)', teamId: 'white-tigers', handicap: 4.9, rosterType: 'Non-counting' },
  { name: 'Jeeseong Chung', koreanName: '정지성', teamId: 'white-tigers', handicap: 6.0, rosterType: 'Counting' },
  { name: 'Albert Kim', koreanName: '김알버트', teamId: 'white-tigers', handicap: 6.1, rosterType: 'Counting' },
  { name: 'Raymond Sun', koreanName: '선레이몬드', teamId: 'white-tigers', handicap: 7.3, rosterType: 'Counting' },
  { name: 'Wongu Kim', koreanName: '김원구', teamId: 'white-tigers', handicap: 8.1, rosterType: 'Counting' },
  { name: 'William Do', koreanName: '도윌리엄', teamId: 'white-tigers', handicap: 9.1, rosterType: 'Counting' },
  { name: 'John Chun', koreanName: '전존', teamId: 'white-tigers', handicap: 11.3, rosterType: 'Counting' },
  { name: 'Michael Tae', koreanName: '태마이클', teamId: 'white-tigers', handicap: 11.6, rosterType: 'Counting' },
  { name: 'Paul Ha', koreanName: '하폴', teamId: 'white-tigers', handicap: 12.4, rosterType: 'Non-counting' },
  { name: 'Michael Choi', koreanName: '최마이클', teamId: 'white-tigers', handicap: 16.5, rosterType: 'Counting' },

  // ============ TEAM B: BLUE DRAGONS (청룡) — 12 Members ============
  { name: 'Eric Lee', koreanName: '이에릭', teamId: 'blue-dragons', handicap: 9.0, isCaptain: true, rosterType: 'Counting' },
  { name: 'Steve Yang', koreanName: '양스티브', teamId: 'blue-dragons', handicap: 0.2, isAdmin: true, rosterType: 'Counting' },
  { name: 'Jehyung Kim', koreanName: '김제형', teamId: 'blue-dragons', handicap: 5.7, rosterType: 'Counting' },
  { name: 'Dylan Kwon', koreanName: '권딜런', teamId: 'blue-dragons', handicap: 6.3, rosterType: 'Non-counting' },
  { name: 'Nathan Yun', koreanName: '윤찬영', teamId: 'blue-dragons', handicap: 7.0, rosterType: 'Counting' },
  { name: 'Jimmy Choi', koreanName: '최진호', teamId: 'blue-dragons', handicap: 8.3, rosterType: 'Counting' },
  { name: 'Hee Na', koreanName: '나희영', teamId: 'blue-dragons', handicap: 8.6, rosterType: 'Counting' },
  { name: 'Won Pyo Hong', koreanName: '홍원표 (John Hong)', teamId: 'blue-dragons', handicap: 9.6, rosterType: 'Counting' },
  { name: 'Jeongeun Seo', koreanName: '서정은', teamId: 'blue-dragons', handicap: 11.0, rosterType: 'Counting' },
  { name: 'Ray Sung', koreanName: '성레이', teamId: 'blue-dragons', handicap: 12.4, rosterType: 'Counting' },
  { name: 'DJ Deukjae Oh', koreanName: '오득재', teamId: 'blue-dragons', handicap: 12.9, rosterType: 'Non-counting' },
  { name: 'Steve Kang', koreanName: '강스티브', teamId: 'blue-dragons', handicap: 18.0, rosterType: 'Counting' },

  // ============ TEAM C: RED PHOENIX (주작) — 12 Members ============
  { name: 'Jonathan Cho', koreanName: '조조나단', teamId: 'red-phoenix', handicap: 10.5, isCaptain: true, rosterType: 'Counting' },
  { name: 'Sukjoo Hong', koreanName: '홍석주', teamId: 'red-phoenix', handicap: 2.0, isAdmin: true, rosterType: 'Counting' },
  { name: 'John Park', koreanName: '박존', teamId: 'red-phoenix', handicap: 2.6, rosterType: 'Counting' },
  { name: 'EJ Jeon', koreanName: '전응진', teamId: 'red-phoenix', handicap: 4.1, rosterType: 'Counting' },
  { name: 'Kunhee Han', koreanName: '한건희', teamId: 'red-phoenix', handicap: 5.2, rosterType: 'Counting' },
  { name: 'John Kim', koreanName: '김존', teamId: 'red-phoenix', handicap: 7.3, rosterType: 'Counting' },
  { name: 'Jeff Taihoon Kim', koreanName: '김태훈', teamId: 'red-phoenix', handicap: 7.9, rosterType: 'Non-counting' },
  { name: 'Richard Kuk', koreanName: '국리차드', teamId: 'red-phoenix', handicap: 8.4, rosterType: 'Counting' },
  { name: 'Hugo Kim', koreanName: '김휴고', teamId: 'red-phoenix', handicap: 8.7, rosterType: 'Counting' },
  { name: 'Chae Yun', koreanName: '윤채춘', teamId: 'red-phoenix', handicap: 10.0, rosterType: 'Counting' },
  { name: 'Dong Hoon Lee', koreanName: '이동훈', teamId: 'red-phoenix', handicap: 12.7, rosterType: 'Counting' },
  { name: 'Hyun Kyu Lim', koreanName: '임현규', teamId: 'red-phoenix', handicap: 13.6, rosterType: 'Counting' },

  // ============ TEAM D: BLACK TORTOISES (현무) — 12 Members ============
  { name: 'Kiho Choi', koreanName: '최기호', teamId: 'black-tortoises', handicap: 13.7, isCaptain: true, rosterType: 'Counting' },
  { name: 'Paul Kim', koreanName: '김폴', teamId: 'black-tortoises', handicap: 2.8, isAdmin: true, rosterType: 'Counting' },
  { name: 'JJ Kang', koreanName: '강제이제이', teamId: 'black-tortoises', handicap: 3.1, rosterType: 'Counting' },
  { name: 'Sungjin Song', koreanName: '송성진', teamId: 'black-tortoises', handicap: 6.9, rosterType: 'Counting' },
  { name: 'Philip Ahn', koreanName: '안필립', teamId: 'black-tortoises', handicap: 7.5, rosterType: 'Counting' },
  { name: 'Sang Won Lee', koreanName: '이상원', teamId: 'black-tortoises', handicap: 8.5, rosterType: 'Counting' },
  { name: 'Sungjin Lee', koreanName: '이성진', teamId: 'black-tortoises', handicap: 8.6, rosterType: 'Counting' },
  { name: 'Justin Lee', koreanName: '이저스틴', teamId: 'black-tortoises', handicap: 9.5, rosterType: 'Non-counting' },
  { name: 'Chongho Choi', koreanName: '최종호', teamId: 'black-tortoises', handicap: 10.3, rosterType: 'Counting' },
  { name: 'David Ko', koreanName: '고데이빗', teamId: 'black-tortoises', handicap: 10.9, rosterType: 'Counting' },
  { name: 'Bill Yim', koreanName: '임빌', teamId: 'black-tortoises', handicap: 11.7, rosterType: 'Non-counting' },
  { name: 'Jay Kim', koreanName: '김제이', teamId: 'black-tortoises', handicap: 13.1, rosterType: 'Counting' },
];

export function seedDatabase() {
  const existingTeams = db.prepare('SELECT COUNT(*) as c FROM teams').get() as { c: number };
  if (existingTeams.c > 0) return;

  console.log(
    `[OCGB Seed] Initializing database with 4 teams and ${OFFICIAL_48_ROSTER.length} official Oc Golfbang members...`,
  );

  const insertTeam = db.prepare(`
    INSERT INTO teams (
      id, name, korean_name, hanja, direction_en, direction_kr, element_en, element_kr,
      rank, wins, losses, ties, points, record_label, badge_text, captain, home_course,
      motto_en, motto_kr, description_en, description_kr, emblem, accent_color,
      border_color, pill_bg, soft_bg, cloud_tint
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const teamsData = [
    [
      'white-tigers', 'White Tigers', '백호', '白虎',
      'Team A · Guardian of the West', 'A팀 · 서방의 수호신', 'Metal & Autumn Wind', '금(金) · 가을바람',
      1, 6, 1, 0, 12, '(6 - 1)', 'LEAGUE LEADERS', 'Ilam Park', 'Coto de Caza Golf & Racquet Club',
      'Precision under pressure, fearless from tee to green.', '압박 속에서도 흔들리지 않는 정교함, 티잉 그라운드부터 그린까지.',
      'Team A — Channeling the fierce poise of Baekho, Captain Ilam Park leads the White Tigers with disciplined course management and relentless closing-nine scoring.',
      'A팀(백호) — 박일암 주장이 이끄는 화이트 타이거즈는 정교한 코스 매니지먼트와 후반 집중력으로 2025 시즌 선두를 달리고 있습니다.',
      '/assets/emblem-white-tiger.png', '#0e2847', '#1d3c63', '#102847', '#eef3f9', '#c8d6e6',
    ],
    [
      'blue-dragons', 'Blue Dragons', '청룡', '靑龍',
      'Team B · Guardian of the East', 'B팀 · 동방의 수호신', 'Wood & Spring Rain', '목(木) · 봄비',
      2, 5, 2, 0, 10, '(5 - 2)', null, 'Eric Lee', 'Oak Creek Golf Club',
      'Command the fairway, rise with every round.', '페어웨이를 지배하고 매 라운드 비상하라.',
      'Team B — Inspired by Cheongnyong, Captain Eric Lee and the Blue Dragons boast league-low scratch firepower led by Steve Yang (0.2) and sit just two points off the lead.',
      'B팀(청룡) — 이에릭 주장이 이끄는 블루 드래곤즈는 스티브 양(0.2)을 필두로 탄탄한 전력으로 선두를 바짝 추격하고 있습니다.',
      '/assets/emblem-blue-dragon.png', '#1b5a96', '#3a72a8', '#1b558c', '#edf5fc', '#bfd7ec',
    ],
    [
      'red-phoenix', 'Red Phoenix', '주작', '朱雀',
      'Team C · Guardian of the South', 'C팀 · 남방의 수호신', 'Fire & Summer Sun', '화(火) · 여름 태양',
      3, 3, 4, 0, 6, '(3 - 4)', null, 'Jonathan Cho', 'Strawberry Farms Golf Club',
      'Play bold, attack every pin, ignite the gallery.', '과감하게 핀을 공략하고 필드를 불태워라.',
      'Team C — Embodying Jujak, Captain Jonathan Cho leads a deep, aggressive Red Phoenix roster featuring single-digit stars Sukjoo Hong, John Park, and EJ Jeon.',
      'C팀(주작) — 조조나단 주장이 이끄는 레드 피닉스는 홍석주·박존·전응진 등 막강한 싱글 핸디캡 라인업과 화끈한 공격 골프로 사랑받는 팀입니다.',
      '/assets/emblem-red-phoenix.png', '#9b1c22', '#b5464c', '#991b22', '#fbf0f0', '#e7c5c7',
    ],
    [
      'black-tortoises', 'Black Tortoises', '현무', '玄武',
      'Team D · Guardian of the North', 'D팀 · 북방의 수호신', 'Water & Winter Stillness', '수(水) · 겨울의 고요',
      4, 1, 6, 0, 2, '(1 - 6)', null, 'Kiho Choi', 'Tijeras Creek Golf Club',
      'Unshakable patience, ironclad short game.', '흔들리지 않는 인내, 철벽 같은 쇼트게임.',
      'Team D — Rooted in Hyeonmu, Captain Kiho Choi and the Black Tortoises boast the lowest counting average handicap in the league with Paul Kim and JJ Kang anchoring the top.',
      'D팀(현무) — 최기호 주장이 이끄는 블랙 토터스는 김폴·강제이제이 등 리그 최고 수준의 균형 잡힌 평균 핸디캡과 탄탄한 쇼트게임이 강점입니다.',
      '/assets/emblem-black-tortoise.png', '#1d2833', '#4c5763', '#1d2731', '#f0f2f4', '#cdd3d9',
    ],
  ];

  for (const row of teamsData) {
    insertTeam.run(...row);
  }

  // Compute global season rank by handicap ascending (for leaderboard ordering)
  const rankOrder = [...OFFICIAL_48_ROSTER]
    .sort((a, b) => a.handicap - b.handicap || a.name.localeCompare(b.name));
  const rankMap = new Map(rankOrder.map((m, idx) => [m.name, idx + 1]));

  const defaultPasswordHash = hashPassword('ocgb2025');
  const teamPalette: Record<TeamId, { primary: string; shirt: string; bgTop: string; bgBot: string }> = {
    'white-tigers': { primary: '#0e2847', shirt: '#f4f6fa', bgTop: '#dce6f2', bgBot: '#eef3f9' },
    'blue-dragons': { primary: '#1b5a96', shirt: '#1b5a96', bgTop: '#d6e9f9', bgBot: '#edf5fc' },
    'red-phoenix': { primary: '#9b1c22', shirt: '#9b1c22', bgTop: '#f6dcdc', bgBot: '#fcf0f0' },
    'black-tortoises': { primary: '#1d2833', shirt: '#2b3947', bgTop: '#dde2e7', bgBot: '#f0f2f4' },
  };
  const skinTones = ['#f2cbb0', '#ecc1a1', '#e5b592', '#f5d2b8'];

  const insertMember = db.prepare(`
    INSERT INTO members (
      id, member_no, email, password_hash, role, rank, name, korean_name, team_id,
      title_en, title_kr, joined_year, profile_photo, handicap, rounds, total, to_par,
      avg_score, best_round, birdies, round_scores_json, favorite_course, bio_en, bio_kr,
      witb_driver, witb_wood, witb_hybrid, witb_irons, witb_wedges, witb_putter, witb_ball, witb_bag,
      ghin_number, ghin_index, ghin_club, ghin_expire_date, ghin_last_synced
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedNowIso = new Date().toISOString();

  OFFICIAL_48_ROSTER.forEach((m, i) => {
    const rank = rankMap.get(m.name) ?? i + 1;
    const id = m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const email = `${m.name.toLowerCase().replace(/\s+/g, '.')}@ocgbgolf.org`;
    const initials = m.name
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const palette = teamPalette[m.teamId];
    const photo = makeMemberPortrait(
      initials,
      palette.primary,
      i % 3 === 0 ? '#ffffff' : palette.shirt,
      palette.bgTop,
      palette.bgBot,
      skinTones[i % skinTones.length],
      i,
      i % 2 === 0,
      i % 5 === 1,
    );

    const basePar = 72;
    const targetAvg = Math.round(basePar + m.handicap * 0.9 - 2.5);
    const r1 = Math.max(66, targetAvg + (rank % 3) - 1);
    const r2 = Math.max(66, targetAvg + ((rank + 1) % 3) - 1);
    const r3 = Math.max(66, targetAvg + ((rank + 2) % 3) - 1);
    const r4 = Math.max(65, targetAvg - (rank === 1 ? 3 : 1));
    const roundScores = [r1, r2, r3, r4];
    const total = r1 + r2 + r3 + r4;
    const toPar = total - 288;
    const avgScore = Number((total / 4).toFixed(1));
    const bestRound = Math.min(...roundScores);
    const birdies = Math.max(3, Math.round(23 - m.handicap * 0.95));

    const role: 'admin' | 'captain' | 'member' = m.isAdmin
      ? 'admin'
      : m.isCaptain
        ? 'captain'
        : 'member';

    const teamLabelKr: Record<TeamId, string> = {
      'white-tigers': '백호 (A팀)',
      'blue-dragons': '청룡 (B팀)',
      'red-phoenix': '주작 (C팀)',
      'black-tortoises': '현무 (D팀)',
    };
    const teamLabelEn: Record<TeamId, string> = {
      'white-tigers': 'Team A',
      'blue-dragons': 'Team B',
      'red-phoenix': 'Team C',
      'black-tortoises': 'Team D',
    };

    const titleEn = m.isCaptain
      ? `CAPTAIN · ${teamLabelEn[m.teamId]}`
      : m.rosterType === 'Non-counting'
        ? `${teamLabelEn[m.teamId]} · Non-counting`
        : '';
    const titleKr = m.isCaptain
      ? `주장 (CAPTAIN) · ${teamLabelKr[m.teamId]}`
      : m.rosterType === 'Non-counting'
        ? `${teamLabelKr[m.teamId]} · 예비(Non-counting)`
        : '';

    const joinedYear = rank <= 16 ? 2022 : rank <= 32 ? 2023 : rank <= 42 ? 2024 : 2025;
    const ghinNo = String(10482000 + 1001 + i);

    insertMember.run(
      id,
      1001 + i,
      email,
      defaultPasswordHash,
      role,
      rank,
      m.name,
      m.koreanName,
      m.teamId,
      titleEn,
      titleKr,
      joinedYear,
      photo,
      m.handicap,
      4,
      total,
      toPar,
      avgScore,
      bestRound,
      birdies,
      JSON.stringify(roundScores),
      OC_COURSES[i % OC_COURSES.length],
      `Verified Oc Golfbang (SCGA) ${m.rosterType} roster member. Official GHIN Index ${m.handicap.toFixed(1)}.`,
      `OC골프방(Oc Golfbang) 정회원 (${m.rosterType}). 공식 GHIN 핸디캡 인덱스 ${m.handicap.toFixed(1)}.`,
      WITB_DRIVERS[i % WITB_DRIVERS.length],
      WITB_WOODS[i % WITB_WOODS.length],
      WITB_HYBRIDS[i % WITB_HYBRIDS.length],
      WITB_IRONS[i % WITB_IRONS.length],
      WITB_WEDGES[i % WITB_WEDGES.length],
      WITB_PUTTERS[i % WITB_PUTTERS.length],
      WITB_BALLS[i % WITB_BALLS.length],
      WITB_BAGS[i % WITB_BAGS.length],
      ghinNo,
      m.handicap,
      'Oc Golfbang (SCGA)',
      '2027-12-31',
      seedNowIso,
    );
  });

  // Seed Tournaments
  const insertTournament = db.prepare(`
    INSERT INTO tournaments (
      id, number, name, name_kr, course, location, day_of_week, month, day,
      full_date, full_date_kr, par, yardage, format, format_kr, field, points_type,
      status, image, tee_time, entry_fee, team_champion_id, ind_champion_name,
      ind_champion_to_par, ind_champion_score, ind_champion_team_id, highlights_json, top_scores_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tournamentsSeed = [
    [
      't1-oak-creek', 1, 'Oak Creek Season Opener', '오크 크릭 시즌 개막전',
      'Oak Creek Golf Club', 'Irvine, CA', 'SAT', 'JAN', '25',
      'Saturday, January 25, 2025', '2025년 1월 25일 (토)', 71, '6,850 yds',
      '18 Holes Stroke Play', '18홀 스트로크 플레이', 'Full League (4 Teams)', 'Team & Individual Points',
      'completed', '/assets/gallery-canyon.jpg', '7:30 AM Shotgun', '$165',
      'blue-dragons', 'Steve Yang', -4, 67, 'blue-dragons',
      JSON.stringify([
        'Blue Dragons (Team B) opened 2025 with a dominant victory led by Steve Yang (0.2).',
        'Patrick Kim posted a crisp 68 (-3) for White Tigers.',
      ]),
      JSON.stringify([
        { rank: 1, player: 'Steve Yang', teamId: 'blue-dragons', score: 67, toPar: -4 },
        { rank: 2, player: 'Patrick Kim', teamId: 'white-tigers', score: 68, toPar: -3 },
        { rank: 3, player: 'Sukjoo Hong', teamId: 'red-phoenix', score: 69, toPar: -2 },
        { rank: 4, player: 'John Park', teamId: 'red-phoenix', score: 70, toPar: -1 },
      ]),
    ],
    [
      't2-strawberry-farms', 2, 'Strawberry Farms Classic', '스트로베리 팜스 클래식',
      'Strawberry Farms Golf Club', 'Irvine, CA', 'SAT', 'FEB', '15',
      'Saturday, February 15, 2025', '2025년 2월 15일 (토)', 71, '6,700 yds',
      '18 Holes Stroke Play', '18홀 스트로크 플레이', 'Full League (4 Teams)', 'Team & Individual Points',
      'completed', '/assets/gallery-teeoff.jpg', '7:45 AM Tee Times', '$175',
      'red-phoenix', 'Sukjoo Hong', -3, 68, 'red-phoenix',
      JSON.stringify([
        'Red Phoenix (Team C) captured the victory behind Captain Jonathan Cho and Sukjoo Hong.',
        'Paul Kim and JJ Kang paced Black Tortoises with strong top-5 finishes.',
      ]),
      JSON.stringify([
        { rank: 1, player: 'Sukjoo Hong', teamId: 'red-phoenix', score: 68, toPar: -3 },
        { rank: 2, player: 'Paul Kim', teamId: 'black-tortoises', score: 69, toPar: -2 },
        { rank: 3, player: 'JJ Kang', teamId: 'black-tortoises', score: 70, toPar: -1 },
        { rank: 4, player: 'EJ Jeon', teamId: 'red-phoenix', score: 70, toPar: -1 },
      ]),
    ],
    [
      't3-tijeras-creek', 3, 'Tijeras Creek Challenge', '티헤라스 크릭 챌린지',
      'Tijeras Creek Golf Club', 'Rancho Santa Margarita, CA', 'SAT', 'MAR', '15',
      'Saturday, March 15, 2025', '2025년 3월 15일 (토)', 72, '6,918 yds',
      '18 Holes Stroke Play', '18홀 스트로크 플레이', 'Full League (4 Teams)', 'Team & Individual Points',
      'completed', '/assets/gallery-canyon.jpg', '7:30 AM Shotgun', '$160',
      'white-tigers', 'Patrick Kim', -4, 68, 'white-tigers',
      JSON.stringify([
        'White Tigers (Team A) seized first place in the standings led by Patrick Kim and Captain Ilam Park.',
        'Albert Kim won Closest to the Pin on the signature 16th.',
      ]),
      JSON.stringify([
        { rank: 1, player: 'Patrick Kim', teamId: 'white-tigers', score: 68, toPar: -4 },
        { rank: 2, player: 'Steve Yang', teamId: 'blue-dragons', score: 69, toPar: -3 },
        { rank: 3, player: 'Jeeseong Chung', teamId: 'white-tigers', score: 71, toPar: -1 },
        { rank: 4, player: 'Albert Kim', teamId: 'white-tigers', score: 71, toPar: -1 },
      ]),
    ],
    [
      't4-coto-de-caza', 4, 'Coto de Caza Invitational', '코토 드 카자 인비테이셔널',
      'Coto de Caza Golf & Racquet Club (North)', 'Coto de Caza, CA', 'SAT', 'APR', '05',
      'Saturday, April 5, 2025', '2025년 4월 5일 (토)', 72, '7,012 yds',
      '18 Holes Stroke Play', '18홀 스트로크 플레이', 'Full League (4 Teams)', 'Team & Individual Points',
      'completed', '/assets/gallery-banquet.jpg', '8:00 AM Shotgun', '$195',
      'white-tigers', 'Steve Yang', -7, 65, 'blue-dragons',
      JSON.stringify([
        'Steve Yang fired a season-low 65 (-7) with 8 birdies to take Individual Medalist honors.',
        'White Tigers (Team A) extended their league lead to 12 points with back-to-back team titles.',
        'Patrick Kim posted a crisp 67 (-5) to lead Team A scoring.',
      ]),
      JSON.stringify([
        { rank: 1, player: 'Steve Yang', teamId: 'blue-dragons', score: 65, toPar: -7 },
        { rank: 2, player: 'Patrick Kim', teamId: 'white-tigers', score: 67, toPar: -5 },
        { rank: 3, player: 'Sukjoo Hong', teamId: 'red-phoenix', score: 68, toPar: -4 },
        { rank: 4, player: 'John Park', teamId: 'red-phoenix', score: 69, toPar: -3 },
        { rank: 5, player: 'Paul Kim', teamId: 'black-tortoises', score: 69, toPar: -3 },
      ]),
    ],
    [
      't5-pelican-hill', 5, 'Pelican Hill Classic', '펠리컨 힐 클래식',
      'Pelican Hill Golf Club', 'Newport Coast, CA', 'SAT', 'APR', '26',
      'Saturday, April 26, 2025', '2025년 4월 26일 (토)', 70, '6,580 yds',
      '18 Holes Stroke Play', '18홀 스트로크 플레이', 'Full League (4 Teams)', 'Team & Individual Points',
      'upcoming', '/assets/pelican-hill-card.jpg', '7:30 AM Ocean South Shotgun', '$295 (range, lunch & awards)',
      null, null, null, null, null,
      JSON.stringify([
        'Signature coastal major on Tom Fazio’s Ocean South Course overlooking the Pacific.',
        'Double bonus points awarded to the Team Champion and Low Gross medalist.',
        'Post-round Korean BBQ & awards reception at the Coliseum terrace.',
      ]),
      JSON.stringify([]),
    ],
    [
      't6-monarch-beach', 6, 'Monarch Beach Coastal Cup', '모나크 비치 코스탈 컵',
      'Monarch Beach Golf Links', 'Dana Point, CA', 'SAT', 'MAY', '17',
      'Saturday, May 17, 2025', '2025년 5월 17일 (토)', 70, '6,458 yds',
      '18 Holes Four-Ball Match Play', '18홀 포볼 매치플레이', 'Full League (4 Teams)', 'Team Match Points',
      'scheduled', '/assets/gallery-teeoff.jpg', '7:40 AM Tee Times', '$245',
      null, null, null, null, null, JSON.stringify([]), JSON.stringify([]),
    ],
    [
      't7-arroyo-trabuco', 7, 'Arroyo Trabuco Summer Open', '아로요 트라부코 서머 오픈',
      'Arroyo Trabuco Golf Club', 'Mission Viejo, CA', 'SAT', 'JUN', '14',
      'Saturday, June 14, 2025', '2025년 6월 14일 (토)', 72, '6,825 yds',
      '18 Holes Stroke Play', '18홀 스트로크 플레이', 'Full League (4 Teams)', 'Team & Individual Points',
      'scheduled', '/assets/gallery-canyon.jpg', '7:15 AM Shotgun', '$165',
      null, null, null, null, null, JSON.stringify([]), JSON.stringify([]),
    ],
    [
      't8-championship', 8, 'OCGB Guardian Cup Finale', 'OCGB 사신수 컵 챔피언십 파이널',
      'Trump National Golf Club Los Angeles', 'Rancho Palos Verdes, CA', 'SAT', 'JUL', '19',
      'Saturday, July 19, 2025', '2025년 7월 19일 (토)', 71, '6,980 yds',
      'Championship Finale (2x Points)', '시즌 최종전 (2배 포인트)', 'Full League (4 Teams)', 'Season Championship',
      'scheduled', '/assets/hero-golf-coast.jpg', '8:00 AM Shotgun', '$325',
      null, null, null, null, null, JSON.stringify([]), JSON.stringify([]),
    ],
  ];

  for (const row of tournamentsSeed) {
    insertTournament.run(...row);
  }

  // Seed initial RSVPs for Pelican Hill Classic
  const insertRsvp = db.prepare(
    'INSERT OR IGNORE INTO tournament_rsvps (tournament_id, member_id, note) VALUES (?, ?, ?)',
  );
  [
    'ilam-park',
    'eric-lee',
    'jonathan-cho',
    'kiho-choi',
    'steve-yang',
    'patrick-kim',
    'sukjoo-hong',
    'paul-kim',
    'jj-kang',
    'albert-kim',
  ].forEach((mId) => insertRsvp.run('t5-pelican-hill', mId, 'Confirmed for Ocean South shotgun'));

  // Seed Photo Gallery
  const insertPhoto = db.prepare(`
    INSERT INTO gallery_photos (
      id, title_en, title_kr, caption_en, caption_kr, album, event_date, image_url, photographer, uploader_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const gallerySeed = [
    [
      'gal-1', 'Coto de Caza Championship Banquet', '코토 드 카자 우승 만찬 및 시상식',
      'Sunset trophy presentation overlooking the 18th green after Tournament #4.',
      '제4회 토너먼트 종료 후 18번 홀 노을을 배경으로 열린 우승 트로피 시상식입니다.',
      'banquet', '2025-04-05', '/assets/gallery-banquet.jpg', 'Ilam Park', 'ilam-park',
    ],
    [
      'gal-2', 'Morning Tee-Off Over the Pacific', '태평양을 향한 아침 첫 티샷',
      'White Tigers and Blue Dragons pairing off during coastal practice rounds.',
      '해안 코스 연습 라운드에서 백호와 청룡 멤버들이 함께한 상쾌한 첫 티샷 순간.',
      'tournament', '2025-04-12', '/assets/gallery-teeoff.jpg', 'Eric Lee', 'eric-lee',
    ],
    [
      'gal-3', 'Pelican Hill Ocean South Preview', '펠리컨 힐 오션 사우스 코스 프리뷰',
      'Tom Fazio’s coastal masterpiece awaits OCGB for Tournament #5.',
      '다가오는 제5회 펠리컨 힐 클래식이 열릴 오션 사우스 코스 전경.',
      'courses', '2025-04-14', '/assets/pelican-hill-card.jpg', 'Jonathan Cho', 'jonathan-cho',
    ],
    [
      'gal-4', 'Orange County Canyon Fairways', '오렌지카운티 캐년 페어웨이의 아침',
      'Crisp morning dew and sculpted bunkers at Coto de Caza North Course.',
      '코토 드 카자 노스 코스의 상쾌한 아침 이슬과 아름다운 벙커 라인.',
      'courses', '2025-04-05', '/assets/gallery-canyon.jpg', 'Kiho Choi', 'kiho-choi',
    ],
    [
      'gal-5', '2025 WITB Tour-Style Staff Setup', '2025 시즌 회원 WITB 장비 셋업',
      'Forged irons, milled putters, and fresh Pro V1s ready for Saturday shotgun.',
      '토요일 샷건 대회를 앞두고 정갈하게 세팅된 단조 아이언과 퍼터 장비들.',
      'witb', '2025-03-29', '/assets/gallery-witb.jpg', 'JJ Kang', 'jj-kang',
    ],
    [
      'gal-6', 'Newport Coast Golden Hour Green', '뉴포트 코스트 골든아워 그린',
      'Finishing hole serenity with ocean breeze across Newport Coast.',
      '뉴포트 코스트 바닷바람이 불어오는 마지막 홀의 평화로운 골든아워.',
      'courses', '2025-03-15', '/assets/hero-golf-coast.jpg', 'Sukjoo Hong', 'sukjoo-hong',
    ],
  ];

  for (const row of gallerySeed) {
    insertPhoto.run(...row);
  }

  const insertGalLike = db.prepare('INSERT OR IGNORE INTO gallery_likes (photo_id, member_id) VALUES (?, ?)');
  ['ilam-park', 'eric-lee', 'jonathan-cho', 'kiho-choi', 'steve-yang'].forEach((m) => {
    insertGalLike.run('gal-1', m);
    insertGalLike.run('gal-2', m);
  });
  insertGalLike.run('gal-3', 'ilam-park');
  insertGalLike.run('gal-3', 'sukjoo-hong');
  insertGalLike.run('gal-5', 'paul-kim');

  const insertGalComment = db.prepare(
    'INSERT INTO gallery_comments (id, photo_id, member_id, author_name, content) VALUES (?, ?, ?, ?, ?)',
  );
  insertGalComment.run('gc-1', 'gal-1', 'eric-lee', 'Eric Lee', 'Great evening everyone! Team B Blue Dragons are ready for Pelican Hill.');
  insertGalComment.run('gc-2', 'gal-1', 'ilam-park', 'Ilam Park', '최고의 날씨와 완벽한 시상식이었습니다. 백호 팀 모두 수고하셨습니다!');
  insertGalComment.run('gc-3', 'gal-2', 'kiho-choi', 'Kiho Choi', '오션뷰가 정말 예술이네요. 현무 팀도 이번 토요일 파이팅입니다!');

  // Seed History: 역대 운영진 (1기 ~ 4기)
  const insertLeader = db.prepare(`
    INSERT INTO history_leadership (
      id, term_number, term_label_en, term_label_kr, years, role_order,
      role_en, role_kr, name, korean_name, team_id, photo_url,
      quote_en, quote_kr, achievements_en, achievements_kr
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const leadershipSeed = [
    // 4기 (2025 Current Captains / Board)
    [
      'ldr-4-1', 4, '4th Executive Board (Current)', '제4기 운영진 (현임)', '2025', 1,
      'President · Team A Captain', '회장 · 백호(A팀) 주장', 'Ilam Park', '박일암', 'white-tigers',
      makeMemberPortrait('IP', '#0e2847', '#ffffff', '#dce6f2', '#eef3f9', '#f2cbb0', 0, true, false),
      'Elevating OCGB (Oc Golfbang) into Orange County’s premier Korean-American golf league.',
      '오렌지카운티를 대표하는 품격 있는 한인 골프 리그(OC골프방)로 도약하겠습니다.',
      'Unified 48 official Oc Golfbang GHIN members across 4 balanced Guardian Teams.',
      '48명 정회원 4개 사신수 팀 드래프트 및 공식 웹 플랫폼 구축',
    ],
    [
      'ldr-4-2', 4, '4th Executive Board (Current)', '제4기 운영진 (현임)', '2025', 2,
      'Vice President · Team B Captain', '부회장 · 청룡(B팀) 주장', 'Eric Lee', '이에릭', 'blue-dragons',
      makeMemberPortrait('EL', '#1b5a96', '#1b5a96', '#d6e9f9', '#edf5fc', '#ecc1a1', 1, false, true),
      'Fair competition and lifelong friendships on every fairway.',
      '공정한 경쟁과 평생 함께할 우정이 공존하는 필드를 만듭니다.',
      'Secured premier coastal tee blocks at Pelican Hill & Trump National LA.',
      '펠리컨 힐 및 트럼프 내셔널 LA 등 명문 해안 코스 정기전 유치',
    ],
    [
      'ldr-4-3', 4, '4th Executive Board (Current)', '제4기 운영진 (현임)', '2025', 3,
      'Tournament Director · Team C Captain', '경기위원장 · 주작(C팀) 주장', 'Jonathan Cho', '조조나단', 'red-phoenix',
      makeMemberPortrait('JC', '#9b1c22', '#9b1c22', '#f6dcdc', '#fcf0f0', '#e5b592', 2, true, false),
      'Every stroke counts — USGA rules with true club spirit.',
      'USGA 룰을 기반으로 공정하고 박진감 넘치는 경기 운영을 약속합니다.',
      'Standardized GHIN handicap verification and 4-team Guardian Cup points matrix.',
      'GHIN 공인 핸디캡 검증 시스템 및 사신수 컵 포인트 규정 표준화',
    ],
    [
      'ldr-4-4', 4, '4th Executive Board (Current)', '제4기 운영진 (현임)', '2025', 4,
      'Treasurer · Team D Captain', '총무 · 현무(D팀) 주장', 'Kiho Choi', '최기호', 'black-tortoises',
      makeMemberPortrait('KC', '#1d2833', '#2b3947', '#dde2e7', '#f0f2f4', '#f5d2b8', 3, false, false),
      'Transparent club finances and unforgettable memories captured every round.',
      '투명한 회계 운영과 매 라운드의 소중한 추억을 기록합니다.',
      'Built transparent season prize pool and sponsor partnerships across Orange County.',
      '투명한 시즌 상금·회비 관리 및 오렌지카운티 지역 스폰서십 확대',
    ],

    // 3기 (2024)
    [
      'ldr-3-1', 3, '3rd Executive Board', '제3기 운영진', '2024', 1,
      'President', '회장', 'Sukjoo Hong', '홍석주', 'red-phoenix',
      makeMemberPortrait('SH', '#9b1c22', '#ffffff', '#f6dcdc', '#fcf0f0', '#f2cbb0', 1, true, false),
      'Introduced the Four Guardian Beasts draft that transformed our team rivalries.',
      '사신수 4개 팀 드래프트 시스템을 도입해 리그의 열기를 한 단계 끌어올렸습니다.',
      'Launched the 4-team Guardian Beasts format (White Tigers, Blue Dragons, Red Phoenix, Black Tortoises).',
      '백호·청룡·주작·현무 사신수 4개 팀 대항전 포맷 최초 출범',
    ],
    [
      'ldr-3-2', 3, '3rd Executive Board', '제3기 운영진', '2024', 2,
      'Vice President', '부회장', 'Albert Kim', '김알버트', 'white-tigers',
      makeMemberPortrait('AK', '#0e2847', '#ffffff', '#dce6f2', '#eef3f9', '#ecc1a1', 0, false, false),
      'Turning every monthly tournament into a true major atmosphere.',
      '매월 정기전을 메이저 대회 같은 축제로 만들고자 노력했습니다.',
      'Established the annual OCGB Charity Skins Challenge supporting OC youth golf.',
      '오렌지카운티 주니어 골프 장학금 후원을 위한 자선 스킨스 대회 창설',
    ],
    [
      'ldr-3-3', 3, '3rd Executive Board', '제3기 운영진', '2024', 3,
      'Treasurer', '총무', 'Kunhee Han', '한건희', 'red-phoenix',
      makeMemberPortrait('KH', '#9b1c22', '#9b1c22', '#f6dcdc', '#fcf0f0', '#e5b592', 2, false, true),
      'Strong community foundations keep a golf club thriving for decades.',
      '탄탄한 운영 기반이 동아리를 수십 년 이어가게 합니다.',
      'Grew active SCGA membership to 48 golfers with 96% annual renewal rate.',
      '정회원 48명 체제 성장 및 96% 연회원 재등록률 달성',
    ],

    // 2기 (2023)
    [
      'ldr-2-1', 2, '2nd Executive Board', '제2기 운영진', '2023', 1,
      'President', '회장', 'Sungjin Lee', '이성진', 'black-tortoises',
      makeMemberPortrait('SL', '#1d2833', '#ffffff', '#dde2e7', '#f0f2f4', '#ecc1a1', 0, true, true),
      'Consistency, etiquette, and respect for the game above all.',
      '실력보다 중요한 것은 에티켓과 동반자에 대한 배려입니다.',
      'Formalized 8-event annual season calendar across South & Coastal Orange County.',
      '연간 8회 정규 투어 일정 및 핸디캡 기반 공정 매칭 제도 정착',
    ],
    [
      'ldr-2-2', 2, '2nd Executive Board', '제2기 운영진', '2023', 2,
      'Tournament Director', '경기위원장', 'Paul Kim', '김폴', 'black-tortoises',
      makeMemberPortrait('PK', '#1d2833', '#2b3947', '#dde2e7', '#f0f2f4', '#f2cbb0', 1, false, false),
      'Great courses bring out the best golf in every member.',
      '좋은 코스와 공정한 룰이 회원들의 최고의 샷을 이끌어냅니다.',
      'Designed the inaugural OCGB Match Play Cup and year-end awards gala.',
      '제1회 OCGB 매치플레이 컵 및 연말 어워즈 갈라 기획',
    ],

    // 1기 (2022 Founding)
    [
      'ldr-1-1', 1, '1st Founding Board', '제1기 창립 운영진', '2022', 1,
      'Founding President', '초대 회장', 'Philip Ahn', '안필립', 'black-tortoises',
      makeMemberPortrait('PA', '#1d2833', '#2b3947', '#dde2e7', '#f0f2f4', '#e5b592', 2, false, true),
      'It started with charter members at Oak Creek and a dream to unite OC’s Korean golf community.',
      '오크 크릭에 모인 창립 멤버들과 함께 오렌지카운티 최고의 한인 골프 리그를 꿈꾸며 시작했습니다.',
      'Founded OCGB (Oc Golfbang) Korean Golf League and affiliated with SCGA/GHIN.',
      '캘리포니아 오렌지카운티에서 OC골프방(OCGB) 창단 및 SCGA/GHIN 공식 클럽 등록',
    ],
    [
      'ldr-1-2', 1, '1st Founding Board', '제1기 창립 운영진', '2022', 2,
      'Founding Vice President', '초대 부회장', 'John Park', '박존', 'red-phoenix',
      makeMemberPortrait('JP', '#9b1c22', '#ffffff', '#f6dcdc', '#fcf0f0', '#f2cbb0', 1, true, false),
      'Building traditions that every new member feels proud to wear.',
      '새로운 회원이 들어와도 자부심을 느낄 수 있는 전통을 세웠습니다.',
      'Co-designed the original OCGB Tiger-Taegeuk crest and league charter.',
      'OCGB 태극 호랑이 엠블럼 초안 및 리그 회칙 제정',
    ],
  ];

  for (const row of leadershipSeed) {
    insertLeader.run(...row);
  }

  // Seed History Milestones & Past Champions
  const insertMilestone = db.prepare(`
    INSERT INTO history_milestones (
      id, year, season_label_en, season_label_kr, title_en, title_kr,
      description_en, description_kr, champion_team_id, mvp_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const milestonesSeed = [
    [
      'ms-2022', '2022', 'Inaugural Season', '창단 원년 시즌',
      'OCGB (Oc Golfbang) Founded in Orange County', '오렌지카운티 OCGB (OC골프방) 창단',
      'Charter Korean-American golfers teed off at Oak Creek Golf Club in Irvine, establishing OCGB’s tradition of monthly competitive stroke play and fellowship.',
      '어바인 오크 크릭 골프클럽에 모인 창립 멤버들과 함께 매월 정기 스트로크 플레이와 친목의 전통을 시작했습니다.',
      'blue-dragons', 'Steve Yang',
    ],
    [
      'ms-2023', '2023', 'Expansion Season', '리그 확장 시즌',
      'SCGA Official Club & 8-Tournament Tour', 'SCGA 공식 클럽 및 연간 8회 투어 정착',
      'Affiliated officially as Oc Golfbang under SCGA/USGA GHIN as OCGB expanded to Pelican Hill, Coto de Caza, and Monarch Beach.',
      'SCGA/USGA GHIN 공식 클럽(Oc Golfbang)으로 성장하며 펠리컨 힐, 코토 드 카자, 모나크 비치 등 명문 투어 체제를 완성했습니다.',
      'red-phoenix', 'Sukjoo Hong',
    ],
    [
      'ms-2024', '2024', 'Guardian Beasts Era', '사신수 4팀 출범',
      'Launch of the Four Guardian Teams', '백호 · 청룡 · 주작 · 현무 4팀 창단',
      'Inspired by traditional Korean Four Guardian Beasts (사신수), OCGB unveiled White Tigers, Blue Dragons, Red Phoenix, and Black Tortoises for season-long team competition.',
      '한국 전통 사신수에서 영감을 받아 백호·청룡·주작·현무 4개 팀 대항전 체제를 공식 출범하며 리그 역사의 새 장을 열었습니다.',
      'white-tigers', 'Patrick Kim',
    ],
    [
      'ms-2025', '2025', 'Current Season', '2025 현재 시즌',
      '48 Active GHIN Members & Digital Clubhouse', '48명 4팀 정회원 체제 & 공식 웹 플랫폼 오픈',
      'Now 48 verified Oc Golfbang GHIN golfers across 4 balanced 12-player Guardian Teams, OCGB launches its full digital clubhouse with standings, WITB profiles, photo archives, and daily golf news.',
      '4개 사신수 팀 각 12명씩 총 48명 정회원이 함께하는 오렌지카운티 대표 한인 골프 리그로 리더보드·회원 WITB·갤러리·데일리 골프뉴스 포털을 오픈했습니다.',
      null, null,
    ],
  ];

  for (const row of milestonesSeed) {
    insertMilestone.run(...row);
  }

  // Seed Initial Board Posts
  const insertPost = db.prepare(`
    INSERT INTO board_posts (
      id, category, title, content, author_id, author_name, author_team_id,
      source_name, source_url, image_url, is_pinned, is_auto_news, views, published_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const postsSeed = [
    [
      'post-notice-1', 'notice',
      '[공지] 제5회 Pelican Hill Classic 조편성 및 샷건 안내 (4/26 토)',
      '안녕하세요, OCGB(OC골프방) 4기 운영진입니다.\n\n다가오는 4월 26일(토) Pelican Hill Golf Club (Ocean South Course)에서 제5회 정기 토너먼트가 열립니다.\n\n• 체크인 & 드라이빙 레인지 오픈: 오전 6:30\n• 샷건 티오프: 오전 7:30 정각\n• 드레스 코드: 각 팀 공식 로고 폴로셔츠 권장\n• 시상식 & 만찬: 오후 1:00 콜로세움 테라스\n\nSchedule 탭에서 RSVP를 꼭 체크해 주시기 바랍니다!',
      'ilam-park', 'Ilam Park', 'white-tigers', null, null, '/assets/pelican-hill-card.jpg', 1, 0, 84, '2025-04-15T15:00:00.000Z',
    ],
    [
      'post-review-1', 'round_review',
      'Coto de Caza Invitational 65타(-7) 라운드 후기 & 코스 공략 팁',
      '이번 코토 드 카자 노스 코스는 그린 스피드가 빨라서 오르막 퍼트를 남기는 전략이 주효했습니다.\n\n특히 파5 6번 홀과 14번 홀에서 3번 우드 세컨샷이 잘 맞아주면서 버디 찬스를 많이 만들 수 있었네요. 다음 주 펠리컨 힐에서도 청룡 팀 기세를 이어가 보겠습니다!',
      'steve-yang', 'Steve Yang', 'blue-dragons', null, null, '/assets/gallery-canyon.jpg', 0, 0, 62, '2025-04-06T18:30:00.000Z',
    ],
    [
      'post-gear-1', 'gear_witb',
      '2025 시즌 L.A.B. DF3 퍼터 3개월 실전 사용기 (강력 추천)',
      '작년 말부터 제로토크 퍼터로 바꾸고 나서 6피트 이내 쇼트퍼트 성공률이 체감상 20% 이상 올라갔습니다. 처음 어드레스할 때만 약간 어색하고, 2라운드 정도 치고 나니 스트로크가 정말 편해지네요. 궁금하신 분들은 이번 펠리컨 힐 연습 그린에서 시타해 보세요!',
      'sukjoo-hong', 'Sukjoo Hong', 'red-phoenix', null, null, '/assets/gallery-witb.jpg', 0, 0, 51, '2025-04-10T20:15:00.000Z',
    ],
  ];

  for (const row of postsSeed) {
    insertPost.run(...row);
  }

  const insertBoardComment = db.prepare(
    'INSERT INTO board_comments (id, post_id, member_id, author_name, content) VALUES (?, ?, ?, ?, ?)',
  );
  insertBoardComment.run('bc-1', 'post-notice-1', 'eric-lee', 'Eric Lee', '청룡(B팀) 전원 참석 완료했습니다! 펠리컨 힐에서 뵙겠습니다.');
  insertBoardComment.run('bc-2', 'post-gear-1', 'kiho-choi', 'Kiho Choi', '토요일 아침 퍼팅그린에서 꼭 시타해 보고 싶습니다!');

  console.log(`[OCGB Seed] Seeding complete (${OFFICIAL_48_ROSTER.length} real Oc Golfbang members across 4 teams ready).`);
}
