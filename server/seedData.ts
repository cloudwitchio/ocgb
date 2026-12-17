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
  teamId: TeamId | null;
  handicap: number;
  isCaptain?: boolean;
  isAdmin?: boolean;
  rosterType: 'Counting' | 'Non-counting';
}

/**
 * Official OCGB (Oc Golfbang) 4-Team Roster — 48 Active Members
 * 4 Official Captain Nominees have teamId: null until the live 4-Captain Draw assigns them.
 * Handicap Indexes updated from latest USGA/SCGA GHIN club roster.
 */
const OFFICIAL_48_ROSTER: OfficialRosterMember[] = [
  // ============ 2027 OFFICIAL CAPTAIN POOL (4 Captains · Team TBD) ============
  { name: 'Ilam Park', koreanName: '박일암', teamId: null, handicap: 8.1, isCaptain: true, isAdmin: true, rosterType: 'Counting' },
  { name: 'Eric Lee', koreanName: '이에릭', teamId: null, handicap: 9.0, isCaptain: true, rosterType: 'Counting' },
  { name: 'Jonathan Cho', koreanName: '조조나단', teamId: null, handicap: 10.5, isCaptain: true, rosterType: 'Counting' },
  { name: 'Kiho Choi', koreanName: '최기호', teamId: null, handicap: 13.7, isCaptain: true, rosterType: 'Counting' },

  // ============ TEAM A: WHITE TIGERS (백호) — 11 Members (+1 Captain TBD) ============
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

  // ============ TEAM B: BLUE DRAGONS (청룡) — 11 Members (+1 Captain TBD) ============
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

  // ============ TEAM C: RED PHOENIX (주작) — 11 Members (+1 Captain TBD) ============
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

  // ============ TEAM D: BLACK TORTOISES (현무) — 11 Members (+1 Captain TBD) ============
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
      1, 0, 0, 0, 0, '(0 - 0)', null, 'TBD (Live Draw)', 'Coto de Caza Golf & Racquet Club',
      'Precision under pressure, fearless from tee to green.', '압박 속에서도 흔들리지 않는 정교함, 티잉 그라운드부터 그린까지.',
      'Team A — Channeling the fierce poise of Baekho, the White Tigers bring disciplined course management into the 2027 Season. Team Captain will be selected via the live 4-Captain Draw.',
      'A팀(백호) — 정교한 코스 매니지먼트를 자랑하는 화이트 타이거즈가 2027 시즌에 출사표를 던집니다. 팀 캡틴은 공식 4인 캡틴 추첨 이벤트로 선정됩니다.',
      '/assets/emblem-white-tiger.png', '#0e2847', '#1d3c63', '#102847', '#eef3f9', '#c8d6e6',
    ],
    [
      'blue-dragons', 'Blue Dragons', '청룡', '靑龍',
      'Team B · Guardian of the East', 'B팀 · 동방의 수호신', 'Wood & Spring Rain', '목(木) · 봄비',
      2, 0, 0, 0, 0, '(0 - 0)', null, 'TBD (Live Draw)', 'Oak Creek Golf Club',
      'Command the fairway, rise with every round.', '페어웨이를 지배하고 매 라운드 비상하라.',
      'Team B — Inspired by Cheongnyong, the Blue Dragons bring scratch firepower led by Steve Yang (0.2) into the 2027 Season. Team Captain will be selected via the live 4-Captain Draw.',
      'B팀(청룡) — Steve Yang(0.2)을 필두로 탄탄한 전력을 갖춘 블루 드래곤즈가 2027 시즌에 도전합니다. 팀 캡틴은 공식 4인 캡틴 추첨 이벤트로 선정됩니다.',
      '/assets/emblem-blue-dragon.png', '#1b5a96', '#3a72a8', '#1b558c', '#edf5fc', '#bfd7ec',
    ],
    [
      'red-phoenix', 'Red Phoenix', '주작', '朱雀',
      'Team C · Guardian of the South', 'C팀 · 남방의 수호신', 'Fire & Summer Sun', '화(火) · 여름 태양',
      3, 0, 0, 0, 0, '(0 - 0)', null, 'TBD (Live Draw)', 'Strawberry Farms Golf Club',
      'Play bold, attack every pin, ignite the gallery.', '과감하게 핀을 공략하고 필드를 불태워라.',
      'Team C — Embodying Jujak, the Red Phoenix bring a deep, aggressive roster featuring Sukjoo Hong, John Park, and EJ Jeon into the 2027 Season. Team Captain will be selected via the live 4-Captain Draw.',
      'C팀(주작) — Sukjoo Hong, John Park, EJ Jeon 등 막강한 싱글 핸디캡 라인업을 갖춘 레드 피닉스가 2027 시즌에 나섭니다. 팀 캡틴은 공식 4인 캡틴 추첨 이벤트로 선정됩니다.',
      '/assets/emblem-red-phoenix.png', '#9b1c22', '#b5464c', '#991b22', '#fbf0f0', '#e7c5c7',
    ],
    [
      'black-tortoises', 'Black Tortoises', '현무', '玄武',
      'Team D · Guardian of the North', 'D팀 · 북방의 수호신', 'Water & Winter Stillness', '수(水) · 겨울의 고요',
      4, 0, 0, 0, 0, '(0 - 0)', null, 'TBD (Live Draw)', 'Tijeras Creek Golf Club',
      'Unshakable patience, ironclad short game.', '흔들리지 않는 인내, 철벽 같은 쇼트게임.',
      'Team D — Rooted in Hyeonmu, the Black Tortoises boast balanced firepower with Paul Kim and JJ Kang anchoring the top. Team Captain will be selected via the live 4-Captain Draw.',
      'D팀(현무) — Paul Kim, JJ Kang 등 균형 잡힌 전력을 자랑하는 블랙 토터스가 2027 시즌에 도전합니다. 팀 캡틴은 공식 4인 캡틴 추첨 이벤트로 선정됩니다.',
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

    const unassignedPalette = { primary: '#9b7427', shirt: '#0e2847', bgTop: '#f5ecd8', bgBot: '#fbf7ec' };
    const palette = m.teamId ? teamPalette[m.teamId] : unassignedPalette;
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

    const roundScores: number[] = [];
    const total = 0;
    const toPar = 0;
    const avgScore = 0;
    const bestRound = 0;
    const birdies = 0;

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
      ? 'Captain Candidate · Team TBD'
      : m.rosterType === 'Non-counting' && m.teamId
        ? `${teamLabelEn[m.teamId]} · Non-counting`
        : '';
    const titleKr = m.isCaptain
      ? '2027 캡틴 후보 · 팀 미정'
      : m.rosterType === 'Non-counting' && m.teamId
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
      0,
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
      't1-talega', 1, 'Talega Season Opener', '탈레가 시즌 개막전',
      'Talega Golf Club', 'San Clemente, CA', 'SAT', 'JAN', '16',
      'Saturday, January 16, 2027', '2027년 1월 16일 (토)', 72, '6,951 yds',
      '18 Holes Stroke Play', '18홀 스트로크 플레이', 'Full League (4 Teams)', 'Team & Individual Points',
      'upcoming', '/assets/pelican-hill-card.jpg', '11:40 AM Tee Times', '$185 (includes range & prizes)',
      null, null, null, null, null,
      JSON.stringify([
        '2027 OCGB Season Opening Tournament at Fred Couples’ signature Talega Golf Club in San Clemente.',
        'First tee time starts promptly at 11:40 AM — please check in by 11:00 AM.',
        'Full 4-team Guardian Cup kickoff with Team & Individual points on the line.',
      ]),
      JSON.stringify([]),
    ],
    [
      't2-feb-tbd', 2, 'February Monthly Tournament', '2월 정기전',
      'TBD (Coming Soon)', 'TBD', 'SAT', 'FEB', '20',
      'Saturday, February 20, 2027', '2027년 2월 20일 (토)', 72, 'TBD',
      '18 Holes Stroke Play', '18홀 스트로크 플레이', 'Full League (4 Teams)', 'Team & Individual Points',
      'scheduled', '/assets/gallery-canyon.jpg', 'TBD', 'TBD',
      null, null, null, null, null,
      JSON.stringify([
        '2027 February Regular Tournament — 3rd Saturday of February (Feb 20, 2027).',
        'Course, tee times, and green fee are Coming Soon (TBD) and will be announced shortly.',
      ]),
      JSON.stringify([]),
    ],
    [
      't3-mar-tbd', 3, 'March Monthly Tournament', '3월 정기전',
      'TBD (Coming Soon)', 'TBD', 'SAT', 'MAR', '20',
      'Saturday, March 20, 2027', '2027년 3월 20일 (토)', 72, 'TBD',
      '18 Holes Stroke Play', '18홀 스트로크 플레이', 'Full League (4 Teams)', 'Team & Individual Points',
      'scheduled', '/assets/gallery-teeoff.jpg', 'TBD', 'TBD',
      null, null, null, null, null,
      JSON.stringify([
        '2027 March Regular Tournament — 3rd Saturday of March (Mar 20, 2027).',
        'Course, tee times, and green fee are Coming Soon (TBD) and will be announced shortly.',
      ]),
      JSON.stringify([]),
    ],
    [
      't4-apr-tbd', 4, 'April Monthly Tournament', '4월 정기전',
      'TBD (Coming Soon)', 'TBD', 'SAT', 'APR', '17',
      'Saturday, April 17, 2027', '2027년 4월 17일 (토)', 72, 'TBD',
      '18 Holes Stroke Play', '18홀 스트로크 플레이', 'Full League (4 Teams)', 'Team & Individual Points',
      'scheduled', '/assets/pelican-hill-card.jpg', 'TBD', 'TBD',
      null, null, null, null, null,
      JSON.stringify([
        '2027 April Regular Tournament — 3rd Saturday of April (Apr 17, 2027).',
        'Final regular-season qualifier before the May Team Tournament Playoff. Course & tee times TBD.',
      ]),
      JSON.stringify([]),
    ],
    [
      't5-may-playoff', 5, 'Team Tournament Playoff', '5월 팀 토너먼트 Playoff',
      'TBD (Coming Soon)', 'TBD', 'SAT', 'MAY', '15',
      'Saturday, May 15, 2027', '2027년 5월 15일 (토)', 72, 'TBD',
      'Team Tournament Playoff', '팀 토너먼트 플레이오프', 'Full League (4 Teams)', 'Playoff Bracket',
      'scheduled', '/assets/gallery-teeoff.jpg', 'TBD', 'TBD',
      null, null, null, null, null,
      JSON.stringify([
        '2027 OCGB Team Tournament Playoff — 3rd Saturday of May (May 15, 2027).',
        'Head-to-head 4-team playoff battles to decide the finalists for June. Course & tee times Coming Soon (TBD).',
      ]),
      JSON.stringify([]),
    ],
    [
      't6-jun-final', 6, 'Final Placement Match', '6월 최종 순위전',
      'TBD (Coming Soon)', 'TBD', 'SAT', 'JUN', '19',
      'Saturday, June 19, 2027', '2027년 6월 19일 (토)', 72, 'TBD',
      'Championship & Final Standings', '최종 순위 결정전', 'Full League (4 Teams)', 'Final Standings',
      'scheduled', '/assets/hero-golf-coast.jpg', 'TBD', 'TBD',
      null, null, null, null, null,
      JSON.stringify([
        '2027 OCGB Final Placement Championship — 3rd Saturday of June (Jun 19, 2027).',
        'Deciding the final team rankings and overall 2027 Guardian Cup Champion. Course & tee times Coming Soon (TBD).',
      ]),
      JSON.stringify([]),
    ],
    [
      't0-coto-de-caza', 0, 'Coto de Caza Invitational', '코토 드 카자 인비테이셔널',
      'Coto de Caza Golf & Racquet Club (North)', 'Coto de Caza, CA', 'SAT', 'NOV', '14',
      'Saturday, November 14, 2026', '2026년 11월 14일 (토)', 72, '7,012 yds',
      '18 Holes Stroke Play', '18홀 스트로크 플레이', 'Full League (4 Teams)', 'Team & Individual Points',
      'completed', '/assets/gallery-banquet.jpg', '8:00 AM Shotgun', '$195',
      'white-tigers', 'Steve Yang', -7, 65, 'blue-dragons',
      JSON.stringify([
        'Steve Yang fired a season-low 65 (-7) with 8 birdies to take Individual Medalist honors.',
        'White Tigers (Team A) clinched the year-end title heading into the 2027 Season.',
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
  ];

  for (const row of tournamentsSeed) {
    insertTournament.run(...row);
  }

  // Seed initial RSVPs for Talega Season Opener (Jan 16, 2027 @ 11:40 AM)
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
  ].forEach((mId) => insertRsvp.run('t1-talega', mId, 'Confirmed for 11:40 AM Talega Season Opener'));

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
  insertGalComment.run('gc-1', 'gal-1', 'eric-lee', 'Eric Lee', 'Great evening everyone! Looking forward to the 2027 season opener at Talega!');
  insertGalComment.run('gc-2', 'gal-1', 'ilam-park', 'Ilam Park', '최고의 날씨와 완벽한 시상식이었습니다. OCGB 멤버 모두 수고하셨습니다!');
  insertGalComment.run('gc-3', 'gal-2', 'kiho-choi', 'Kiho Choi', '오션뷰가 정말 예술이네요. 2027 시즌도 모두 파이팅입니다!');

  // Seed History: 역대 운영진 (1기 ~ 7기, 2018 ~ 2027+)
  const insertLeader = db.prepare(`
    INSERT INTO history_leadership (
      id, term_number, term_label_en, term_label_kr, years, role_order,
      role_en, role_kr, name, korean_name, team_id, photo_url,
      quote_en, quote_kr, achievements_en, achievements_kr
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const leadershipSeed = [
    // 7기 (2027~)
    [
      'ldr-7-1', 7, '7th Executive Board (Current)', '제7기 운영진 (현임)', '2027~', 1,
      'President', '회장', 'Paul Kim', 'Paul Kim', 'black-tortoises',
      makeMemberPortrait('PK', '#1d2833', '#2b3947', '#dde2e7', '#f0f2f4', '#f2cbb0', 0, true, false),
      'Leading OCGB into an exciting 2027 season built on fair competition and brotherhood.',
      '공정한 경쟁과 깊은 우정이 함께하는 2027 시즌 OCGB를 만들어 가겠습니다.',
      'Guiding the 7th Board and 48-member 4-team Guardian Cup 2027 season.',
      '제7기 회장 · 48명 4개 사신수 팀 2027 시즌 운영 총괄',
    ],
    [
      'ldr-7-2', 7, '7th Executive Board (Current)', '제7기 운영진 (현임)', '2027~', 2,
      'Board Member', '운영진', 'Wongu Kim', 'Wongu Kim', 'white-tigers',
      makeMemberPortrait('WK', '#0e2847', '#ffffff', '#dce6f2', '#eef3f9', '#ecc1a1', 1, false, true),
      'Dedicated to smooth tournament operations and a welcoming experience for every member.',
      '모든 회원이 즐겁고 편안하게 참여할 수 있는 리그 운영에 최선을 다하겠습니다.',
      'Longtime pillar of OCGB leadership serving from the founding 1st Board through the 7th Board.',
      '제1·2·6·7기 운영진으로 OCGB 창립부터 현재까지 리그 운영 헌신',
    ],
    [
      'ldr-7-3', 7, '7th Executive Board (Current)', '제7기 운영진 (현임)', '2027~', 3,
      'Board Member', '운영진', 'Jehyung Kim', 'Jehyung Kim', 'blue-dragons',
      makeMemberPortrait('JK', '#1b5a96', '#1b5a96', '#d6e9f9', '#edf5fc', '#e5b592', 2, true, false),
      'Keeping scoring and finances fair, transparent, and well-organized across all four teams.',
      '투명하고 체계적인 운영으로 4개 팀의 멋진 승부를 지원하겠습니다.',
      'Serving back-to-back terms on the 6th & 7th Boards supporting club operations.',
      '제6~7기 연속 운영진으로 회계·스코어링 및 리그 행정 지원',
    ],
    [
      'ldr-7-4', 7, '7th Executive Board (Current)', '제7기 운영진 (현임)', '2027~', 4,
      'Board Member', '운영진', 'John Park', 'John Park', 'red-phoenix',
      makeMemberPortrait('JP', '#9b1c22', '#9b1c22', '#f6dcdc', '#fcf0f0', '#f5d2b8', 3, false, false),
      'Bringing energy, camaraderie, and memorable moments to every monthly stop.',
      '매월 정기전이 잊지 못할 추억이 되도록 활기찬 리그를 만들겠습니다.',
      'Joined the 7th Executive Board to drive member engagement and tournament coordination.',
      '제7기 운영진 합류 · 정기전 진행 및 회원 소통 지원',
    ],

    // 6기 (2026)
    [
      'ldr-6-1', 6, '6th Executive Board', '제6기 운영진', '2026', 1,
      'President', '회장', 'Jay Kim', 'Jay Kim', 'black-tortoises',
      makeMemberPortrait('JK', '#1d2833', '#ffffff', '#dde2e7', '#f0f2f4', '#f2cbb0', 1, true, false),
      'Strengthened OCGB’s unity and laid the groundwork for our 4-team 48-member era.',
      'OCGB의 결속력을 다지고 48명 4개 팀 체제의 탄탄한 토대를 마련했습니다.',
      'Led the 6th Executive Board through the 2026 season and generously supported OCGB.',
      '제6기 회장 · 2026 시즌 총괄 운영 및 리그 발전 후원',
    ],
    [
      'ldr-6-2', 6, '6th Executive Board', '제6기 운영진', '2026', 2,
      'Board Member', '운영진', 'Kunhee Han', 'Kunhee Han', 'red-phoenix',
      makeMemberPortrait('KH', '#9b1c22', '#ffffff', '#f6dcdc', '#fcf0f0', '#ecc1a1', 2, false, false),
      'Championing competitive spirit and seamless teamwork across the league.',
      '리그 전반의 활기찬 경쟁과 끈끈한 팀워크를 이끌었습니다.',
      'Served on the 6th Executive Board supporting league governance and tournament operations.',
      '제6기 운영진 · 리그 운영 및 정기 토너먼트 기획 지원',
    ],
    [
      'ldr-6-3', 6, '6th Executive Board', '제6기 운영진', '2026', 3,
      'Board Member', '운영진', 'Wongu Kim', 'Wongu Kim', 'white-tigers',
      makeMemberPortrait('WK', '#0e2847', '#0e2847', '#dce6f2', '#eef3f9', '#e5b592', 2, false, true),
      'Building reliable club traditions that keep members coming back every month.',
      '회원들이 매달 기다리는 든든한 동아리 문화를 만들어 갔습니다.',
      'Supported 2026 member roster growth and operational continuity.',
      '제6기 운영진 · 회원 관리 및 리그 운영 지원',
    ],
    [
      'ldr-6-4', 6, '6th Executive Board', '제6기 운영진', '2026', 4,
      'Board Member', '운영진', 'Sungjin Lee', 'Sungjin Lee', 'black-tortoises',
      makeMemberPortrait('SL', '#1d2833', '#2b3947', '#dde2e7', '#f0f2f4', '#ecc1a1', 0, false, true),
      'Consistent club organization and etiquette make every round special.',
      '체계적인 운영과 품격 있는 에티켓으로 매 라운드를 특별하게 만들었습니다.',
      'Managed 2026 club accounting and tournament logistics.',
      '제6기 운영진 · 2026 시즌 재정 관리 및 대회 진행 지원',
    ],
    [
      'ldr-6-5', 6, '6th Executive Board', '제6기 운영진', '2026', 5,
      'Board Member', '운영진', 'Jehyung Kim', 'Jehyung Kim', 'blue-dragons',
      makeMemberPortrait('JK', '#1b5a96', '#ffffff', '#d6e9f9', '#edf5fc', '#f5d2b8', 1, true, false),
      'Fair handicap matching brings out the best golf in every group.',
      '공정한 핸디캡 매칭으로 모든 조에서 최고의 경기가 펼쳐지도록 힘썼습니다.',
      'Coordinated 2026 club affairs, GHIN handicap tracking, and match pairings.',
      '제6기 운영진 · 2026 시즌 총무 행정 및 조편성 지원',
    ],

    // 5기 (2024~2025)
    [
      'ldr-5-1', 5, '5th Executive Board', '제5기 운영진', '2024–2025', 1,
      'President', '회장', 'Raymond Sun', 'Raymond Sun', 'white-tigers',
      makeMemberPortrait('RS', '#0e2847', '#ffffff', '#dce6f2', '#eef3f9', '#ecc1a1', 0, true, false),
      'United Orange County’s Korean-American golfers into one proud, thriving league.',
      '오렌지카운티 한인 골퍼들이 하나로 모이는 자랑스러운 OCGB의 기반을 세웠습니다.',
      'Led OCGB through two landmark seasons (2024–2025) establishing the Four Guardian Teams.',
      '제5기 회장 · 2024~2025 두 시즌 총괄 및 사신수 4팀 리그 체제 확립',
    ],
    [
      'ldr-5-2', 5, '5th Executive Board', '제5기 운영진', '2024–2025', 2,
      'Board Member', '운영진', 'Patrick Kim', 'Patrick Kim', 'white-tigers',
      makeMemberPortrait('PK', '#0e2847', '#0e2847', '#dce6f2', '#eef3f9', '#f2cbb0', 2, false, false),
      'Competitive golf played with respect and camaraderie above all.',
      '치열한 경쟁 속에서도 배려와 우정이 살아 있는 리그를 만들었습니다.',
      'Helped design the competitive stroke-play and team scoring rules in 2024–2025.',
      '제5기 운영진 · 리그 경기 규정 및 팀 대항전 포맷 설계 기여',
    ],
    [
      'ldr-5-3', 5, '5th Executive Board', '제5기 운영진', '2024–2025', 3,
      'Board Member', '운영진', 'JJ Kang', 'JJ Kang', 'black-tortoises',
      makeMemberPortrait('JK', '#1d2833', '#2b3947', '#dde2e7', '#f0f2f4', '#e5b592', 1, true, false),
      'Great courses and great company are the heart of OCGB.',
      '좋은 코스와 좋은 사람들이 OCGB의 가장 큰 자산입니다.',
      'Organized premier OC monthly outings and championship banquets.',
      '제5기 운영진 · 명문 코스 정기 라운드 및 연말 시상식 기획',
    ],
    [
      'ldr-5-4', 5, '5th Executive Board', '제5기 운영진', '2024–2025', 4,
      'Board Member', '운영진', 'Chanyoung Yun', 'Chanyoung Yun', 'blue-dragons',
      makeMemberPortrait('CY', '#1b5a96', '#1b5a96', '#d6e9f9', '#edf5fc', '#f5d2b8', 3, false, true),
      'Capturing the spirit and growth of OCGB across every round.',
      '매 라운드 성장하는 OCGB의 열정과 추억을 함께 만들어 갔습니다.',
      'Managed club finances, member onboarding, and community growth in 2024–2025.',
      '제5기 운영진 · 2024~2025 재정 관리 및 리그 성장 지원',
    ],

    // 4기 (2023)
    [
      'ldr-4-1', 4, '4th Executive Board', '제4기 운영진', '2023', 1,
      'President', '회장', 'Jimmy Choi', 'Jimmy Choi', 'blue-dragons',
      makeMemberPortrait('JC', '#1b5a96', '#ffffff', '#d6e9f9', '#edf5fc', '#f2cbb0', 0, true, false),
      'Expanded our tournament schedule and deepened fellowship across every flight.',
      '정기전 규모를 넓히고 모든 회원 간의 돈독한 친목을 이끌었습니다.',
      'Led the 4th Executive Board through a milestone 2023 expansion season.',
      '제4기 회장 · 2023 시즌 리그 확장 및 SCGA 공식 클럽 성장 주도',
    ],
    [
      'ldr-4-2', 4, '4th Executive Board', '제4기 운영진', '2023', 2,
      'Board Member', '운영진', 'Paul Kim', 'Paul Kim', 'black-tortoises',
      makeMemberPortrait('PK', '#1d2833', '#2b3947', '#dde2e7', '#f0f2f4', '#ecc1a1', 1, true, false),
      'Raising the bar for competitive golf while keeping the clubhouse welcoming.',
      '수준 높은 경기력과 따뜻한 클럽하우스 분위기를 함께 지켜갔습니다.',
      'Served on the 4th Board supporting tournament operations and member growth.',
      '제4기 운영진 · 2023 정기전 운영 및 회원 소통 지원',
    ],
    [
      'ldr-4-3', 4, '4th Executive Board', '제4기 운영진', '2023', 3,
      'Board Member', '운영진', 'Eung Jin Jeon', 'Eung Jin Jeon', 'red-phoenix',
      makeMemberPortrait('EJ', '#9b1c22', '#9b1c22', '#f6dcdc', '#fcf0f0', '#e5b592', 2, false, false),
      'Dependable administration behind the scenes keeps every tournament effortless.',
      '보이지 않는 곳의 꼼꼼한 준비가 즐거운 라운드를 완성합니다.',
      'Managed club operations and finances throughout the 2023 season.',
      '제4기 운영진 · 2023 시즌 행정 및 회계 실무 총괄 지원',
    ],

    // 3기 (2021~2022)
    [
      'ldr-3-1', 3, '3rd Executive Board', '제3기 운영진', '2021–2022', 1,
      'President', '회장', 'Eric Lee', 'Eric Lee', null,
      makeMemberPortrait('EL', '#9b7427', '#0e2847', '#f5ecd8', '#fbf7ec', '#ecc1a1', 1, false, true),
      'Kept OCGB thriving with passion, consistency, and unforgettable OC rounds.',
      '열정과 꾸준함으로 OCGB의 전성기를 열어갔습니다.',
      'Led the 3rd Executive Board across 2021–2022, expanding regular monthly tournaments.',
      '제3기 회장 · 2021~2022 정기 토너먼트 정착 및 리그 도약 견인',
    ],
    [
      'ldr-3-2', 3, '3rd Executive Board', '제3기 운영진', '2021–2022', 2,
      'Board Member', '운영진', 'Albert Kim', 'Albert Kim', 'white-tigers',
      makeMemberPortrait('AK', '#0e2847', '#ffffff', '#dce6f2', '#eef3f9', '#f2cbb0', 2, true, false),
      'Supporting every golfer from first tee to the 19th hole.',
      '1번 홀 티오프부터 라운드 후 뒤풀이까지 모두가 즐거운 동아리를 만들었습니다.',
      'Served on the 3rd Board coordinating monthly pairings and course outings.',
      '제3기 운영진 · 2021~2022 월례 대회 및 코스 행사 지원',
    ],
    [
      'ldr-3-3', 3, '3rd Executive Board', '제3기 운영진', '2021–2022', 3,
      'Board Member', '운영진', 'Nathan Yun', 'Nathan Yun', 'blue-dragons',
      makeMemberPortrait('NY', '#1b5a96', '#ffffff', '#d6e9f9', '#edf5fc', '#f5d2b8', 3, false, true),
      'Organized records and steady communication built lasting trust among members.',
      '체계적인 기록과 원활한 소통으로 회원들의 신뢰를 쌓았습니다.',
      'Handled club administration and finances throughout 2021–2022.',
      '제3기 운영진 · 2021~2022 행정·회계 관리 및 회원 소통 지원',
    ],

    // 2기 (2019~2020)
    [
      'ldr-2-1', 2, '2nd Executive Board', '제2기 운영진', '2019–2020', 1,
      'President', '회장', 'Chaechun Yun', 'Chaechun Yun', 'red-phoenix',
      makeMemberPortrait('CY', '#9b1c22', '#ffffff', '#f6dcdc', '#fcf0f0', '#f2cbb0', 0, true, false),
      'Steered OCGB steadily through its formative years and cemented our club spirit.',
      '초창기 OCGB의 기틀을 단단히 다지고 든든한 동아리 문화를 지켜냈습니다.',
      'Led the 2nd Executive Board across 2019–2020, maintaining strong membership unity.',
      '제2기 회장 · 2019~2020 초창기 리그 안정화 및 회원 결속력 강화',
    ],
    [
      'ldr-2-2', 2, '2nd Executive Board', '제2기 운영진', '2019–2020', 2,
      'Board Member', '운영진', 'JJ Kang', 'JJ Kang', 'black-tortoises',
      makeMemberPortrait('JK', '#1d2833', '#2b3947', '#dde2e7', '#f0f2f4', '#ecc1a1', 1, true, false),
      'From the earliest outings, camaraderie has always been our #1 tradition.',
      '창립 초기부터 변함없이 이어온 친목과 매너가 OCGB의 자랑입니다.',
      'Served back-to-back on the 1st and 2nd Boards organizing early OC tournaments.',
      '제1~2기 연속 운영진 · 초창기 정기 라운드 및 대회 운영 기여',
    ],
    [
      'ldr-2-3', 2, '2nd Executive Board', '제2기 운영진', '2019–2020', 3,
      'Board Member', '운영진', 'Wongu Kim', 'Wongu Kim', 'white-tigers',
      makeMemberPortrait('WK', '#0e2847', '#0e2847', '#dce6f2', '#eef3f9', '#e5b592', 2, false, true),
      'Steady stewardship in our early years helped OCGB grow into a premier OC club.',
      '초창기의 탄탄한 운영 기반이 오늘날의 OCGB를 만들었습니다.',
      'Managed early club administration and finances across the 1st & 2nd Boards.',
      '제1~2기 연속 운영진 · 초기 회계·행정 체계 구축',
    ],

    // 1기 (2018)
    [
      'ldr-1-1', 1, '1st Executive Board (Founding)', '제1기 창립 운영진', '2018', 1,
      'President', '회장', 'Sungjin Song', 'Sungjin Song', 'black-tortoises',
      makeMemberPortrait('SS', '#1d2833', '#ffffff', '#dde2e7', '#f0f2f4', '#ecc1a1', 0, true, false),
      'Founded OCGB in 2018 with a vision to bring Orange County’s Korean golfers together.',
      '오렌지카운티 한인 골퍼들이 함께 어울리는 명문 동아리의 첫 발걸음을 열었습니다.',
      'Inaugural 1st President of OCGB (2018), establishing the league’s founding traditions.',
      '제1기 창립 회장 (2018) · OCGB 창단 및 초기 운영 기틀 마련',
    ],
    [
      'ldr-1-2', 1, '1st Executive Board (Founding)', '제1기 창립 운영진', '2018', 2,
      'Board Member', '운영진', 'JJ Kang', 'JJ Kang', 'black-tortoises',
      makeMemberPortrait('JK', '#1d2833', '#2b3947', '#dde2e7', '#f0f2f4', '#f2cbb0', 1, false, false),
      'Helping launch OCGB’s very first season and monthly Orange County outings.',
      'OCGB의 첫 시즌과 오렌지카운티 월례 라운드 전통의 시작을 함께했습니다.',
      'Founding 1st Board Member helping organize OCGB’s inaugural 2018 tournaments.',
      '제1기 창립 운영진 · 창단 원년 정기전 및 회원 조직 구축',
    ],
    [
      'ldr-1-3', 1, '1st Executive Board (Founding)', '제1기 창립 운영진', '2018', 3,
      'Board Member', '운영진', 'Wongu Kim', 'Wongu Kim', 'white-tigers',
      makeMemberPortrait('WK', '#0e2847', '#ffffff', '#dce6f2', '#eef3f9', '#e5b592', 2, false, true),
      'Setting up transparent club operations from day one.',
      '창립 첫날부터 투명하고 탄탄한 동아리 운영 시스템을 세웠습니다.',
      'Founding 1st Board Member establishing OCGB’s original finance and club rules.',
      '제1기 창립 운영진 · 창단 초기 행정·회계 시스템 정립',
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
      'ms-2018', '2018', '1st Board · Founding', '제1기 · 창단 원년',
      'OCGB (Oc Golfbang) Founded in Orange County', '오렌지카운티 OCGB (OC골프방) 창단',
      'Charter Korean-American golfers led by inaugural President Sungjin Song teed off in Orange County, establishing OCGB’s tradition of monthly competitive stroke play and fellowship.',
      '제1기 초대 회장 Sungjin Song을 비롯한 창립 멤버들과 함께 오렌지카운티에서 매월 정기 라운드와 친목의 전통을 시작했습니다.',
      null, null,
    ],
    [
      'ms-2021', '2021', '3rd Board · Growth Era', '제3기 · 리그 도약기',
      'Expanded Monthly Tour Across Premier OC Courses', '오렌지카운티 명문 코스 정기 투어 정착',
      'Under the 2nd & 3rd Executive Boards (2019–2022), OCGB grew rapidly in membership and established a full calendar across Orange County’s premier golf courses.',
      '제2~3기 운영진(2019~2022)을 거치며 회원 규모가 꾸준히 성장하고 오렌지카운티 주요 명문 코스 월례 투어 체제를 정착시켰습니다.',
      null, null,
    ],
    [
      'ms-2023', '2023', '4th Board · SCGA Official', '제4기 · SCGA 공식 클럽',
      'SCGA Official Club & 8-Tournament Tour', 'SCGA 공식 클럽 및 연간 투어 확장',
      'Affiliated officially as Oc Golfbang under SCGA/USGA GHIN as OCGB expanded to Pelican Hill, Coto de Caza, and Monarch Beach.',
      'SCGA/USGA GHIN 공식 클럽(Oc Golfbang)으로 성장하며 펠리컨 힐, 코토 드 카자, 모나크 비치 등 명문 투어 체제를 완성했습니다.',
      null, null,
    ],
    [
      'ms-2024', '2024', '5th Board · Guardian Beasts Era', '제5기 · 사신수 4팀 출범',
      'Launch of the Four Guardian Teams', '백호 · 청룡 · 주작 · 현무 4팀 창단',
      'Inspired by traditional Korean Four Guardian Beasts (사신수), OCGB unveiled White Tigers, Blue Dragons, Red Phoenix, and Black Tortoises for season-long team competition.',
      '한국 전통 사신수에서 영감을 받아 백호·청룡·주작·현무 4개 팀 대항전 체제를 공식 출범하며 리그 역사의 새 장을 열었습니다.',
      null, null,
    ],
    [
      'ms-2027', '2027', '7th Board · Current Season', '제7기 · 2027 현재 시즌',
      '48 Active GHIN Members & Digital Clubhouse', '48명 4팀 정회원 체제 & 공식 웹 플랫폼 오픈',
      'Now 48 verified Oc Golfbang GHIN golfers across 4 balanced 12-player Guardian Teams, kicking off the 2027 Season at Talega Golf Club.',
      '4개 사신수 팀 각 12명씩 총 48명 정회원이 탈레가 골프클럽 개막전과 함께 2027 시즌을 시작합니다.',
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
      '[공지] 2027 시즌 개막전 Talega Golf Club 안내 (1/16 토 오전 11:40)',
      '안녕하세요, OCGB(OC골프방) 2027 시즌 운영진입니다.\n\n드디어 2027 시즌 첫 대회가 2027년 1월 16일(토) 오전 11시 40분 Talega Golf Club (San Clemente)에서 열립니다.\n\n• 체크인 & 워밍업: 오전 11:00\n• 첫 티오프: 오전 11:40 정각\n• 드레스 코드: 각 팀 공식 로고 폴로셔츠 권장\n• 2027 시즌 후원해 주신 Jay Kim, Kiho Choi, Steven Yang, Heeyoung Na 회원님께 진심으로 감사드립니다!\n\nSchedule 탭에서 RSVP를 꼭 체크해 주시기 바랍니다!',
      'ilam-park', 'Ilam Park', null, null, null, '/assets/pelican-hill-card.jpg', 1, 0, 84, '2027-01-05T15:00:00.000Z',
    ],
    [
      'post-review-1', 'round_review',
      'Coto de Caza Invitational 65타(-7) 라운드 후기 & 코스 공략 팁',
      '코토 드 카자 노스 코스는 그린 스피드가 빨라서 오르막 퍼트를 남기는 전략이 주효했습니다.\n\n특히 파5 6번 홀과 14번 홀에서 3번 우드 세컨샷이 잘 맞아주면서 버디 찬스를 많이 만들 수 있었네요. 1월 16일 탈레가 개막전에서도 좋은 라운드 기대합니다!',
      'steve-yang', 'Steve Yang', 'blue-dragons', null, null, '/assets/gallery-canyon.jpg', 0, 0, 62, '2026-11-16T18:30:00.000Z',
    ],
    [
      'post-gear-1', 'gear_witb',
      '2027 시즌 대비 L.A.B. DF3 퍼터 실전 사용기 (강력 추천)',
      '제로토크 퍼터로 바꾸고 나서 6피트 이내 쇼트퍼트 성공률이 체감상 20% 이상 올라갔습니다. 처음 어드레스할 때만 약간 어색하고, 2라운드 정도 치고 나니 스트로크가 정말 편해지네요. 궁금하신 분들은 1월 16일 탈레가 연습 그린에서 시타해 보세요!',
      'sukjoo-hong', 'Sukjoo Hong', 'red-phoenix', null, null, '/assets/gallery-witb.jpg', 0, 0, 51, '2026-12-10T20:15:00.000Z',
    ],
  ];

  for (const row of postsSeed) {
    insertPost.run(...row);
  }

  // Seed OCGB 2027 Season Donors (Top Marquee Honor Roll)
  const insertDonation = db.prepare(`
    INSERT INTO donations (id, donor_name, note_en, note_kr, donated_at, display_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const donorsSeed = [
    ['don-1', 'Jay Kim', '2027 Season Supporter', '2027 시즌 후원 감사', '2027-01', 1],
    ['don-2', 'Kiho Choi', '2027 Season Supporter', '2027 시즌 후원 감사', '2027-01', 2],
    ['don-3', 'Steven Yang', '2027 Season Supporter', '2027 시즌 후원 감사', '2027-01', 3],
    ['don-4', 'Heeyoung Na', '2027 Season Supporter', '2027 시즌 후원 감사', '2027-01', 4],
    ['don-5', 'Jimmy Choi (Jinho Choi)', '2027 Season Supporter', '2027 시즌 후원 감사', '2027-01', 5],
  ];
  for (const row of donorsSeed) {
    insertDonation.run(...row);
  }

  const insertBoardComment = db.prepare(
    'INSERT INTO board_comments (id, post_id, member_id, author_name, content) VALUES (?, ?, ?, ?, ?)',
  );
  insertBoardComment.run('bc-1', 'post-notice-1', 'eric-lee', 'Eric Lee', '2027 시즌 개막전 너무 기대됩니다! 탈레가에서 뵙겠습니다.');
  insertBoardComment.run('bc-2', 'post-gear-1', 'kiho-choi', 'Kiho Choi', '토요일 아침 퍼팅그린에서 꼭 시타해 보고 싶습니다!');

  console.log(`[OCGB Seed] Seeding complete (${OFFICIAL_48_ROSTER.length} real Oc Golfbang members across 4 teams ready).`);
}
