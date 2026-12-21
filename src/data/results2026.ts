export interface ScoreRow2026 {
  teeTime: string;
  player: string;
  grossScore: number; // Over/under par (e.g., +3, +7, -1)
  hcpIndex: number | null; // null = NH / NA
  courseHcp: number | null; // null = NH / NA
  netScore: number | null; // null = NH / NA
  award?: 'net1' | 'net2' | 'gross1';
  specialAward?: string;
  star?: boolean;
}

export interface TeamPairScore2026 {
  teeTime: string;
  teamName: string;
  players: {
    name: string;
    grossScore: number;
    hcpIndex: number;
    courseHcp: number;
    netScore: number;
  }[];
  teamHcp: number;
  teamGross: number;
  teamNet: number;
  award?: 'team1' | 'team2' | 'team3';
  specialAward?: string;
}

export interface MatchPlayPairing2026 {
  teeTime: string;
  teamAPlayers: string[];
  teamAPoints: number | null;
  teamBPlayers: string[];
  teamBPoints: number | null;
  halved?: boolean;
}

export interface MatchPlayResult2026 {
  teamAName: string;
  teamBName: string;
  teamATotal: number;
  teamBTotal: number;
  winner: 'A' | 'B' | 'tie';
  scoreLabelEn?: string;
  scoreLabelKr?: string;
  matches: MatchPlayPairing2026[];
  summaryRows?: {
    labelEn: string;
    labelKr: string;
    teamAPts: number;
    teamBPts: number;
    isFinal?: boolean;
  }[];
}

export interface MonthlyResult2026 {
  month: number; // 1..12
  monthLabelEn: string;
  monthLabelKr: string;
  courseEn: string;
  courseKr: string;
  location: string;
  par: number;
  dateLabelEn: string;
  dateLabelKr: string;
  formatEn: string;
  formatKr: string;
  isTeamEvent?: boolean;
  isMatchPlay?: boolean;
  noteEn?: string;
  noteKr?: string;
  awards: {
    slot1TitleEn: string;
    slot1TitleKr: string;
    slot1Player: string;
    slot1Score: string;
    slot2TitleEn?: string;
    slot2TitleKr?: string;
    slot2Player?: string;
    slot2Score?: string;
    slot3TitleEn: string;
    slot3TitleKr: string;
    slot3Player: string;
    slot3Score: string;
    extras?: { labelEn: string; labelKr: string; player: string }[];
  };
  scores: ScoreRow2026[];
  teamScores?: TeamPairScore2026[];
  matchPlay?: MatchPlayResult2026;
}

export const RESULTS_2026: MonthlyResult2026[] = [
  // =========================================================================
  // 1월 — Tijeras Creek Golf Club
  // =========================================================================
  {
    month: 1,
    monthLabelEn: 'JAN',
    monthLabelKr: '1월',
    courseEn: 'Tijeras Creek Golf Club',
    courseKr: '티에라스 크릭 골프클럽 (Tijeras Creek)',
    location: 'Rancho Santa Margarita, CA',
    par: 72,
    dateLabelEn: 'January 2026',
    dateLabelKr: '2026년 1월 정기전',
    formatEn: 'Individual Stroke Play (Gross & Net)',
    formatKr: '개인 스트로크 플레이 (그로스 & 네트)',
    awards: {
      slot1TitleEn: 'NET 1ST · CHAMPION',
      slot1TitleKr: 'NET 1위 · 네트 우승',
      slot1Player: 'Richard Kuk',
      slot1Score: 'Net -2.5 (Gross +7)',
      slot2TitleEn: 'NET 2ND · RUNNER-UP',
      slot2TitleKr: 'NET 2위 · 네트 준우승',
      slot2Player: 'Jonathan Cho',
      slot2Score: 'Net -2.2 (Gross +7)',
      slot3TitleEn: 'GROSS 1ST · MEDALIST',
      slot3TitleKr: 'GROSS 1위 · 메달리스트',
      slot3Player: 'Patrick Kim',
      slot3Score: 'Gross +3 (Net +1.1)',
    },
    scores: [
      { teeTime: '8:40', player: 'Kyle NamKoong', grossScore: 5, hcpIndex: 2.4, courseHcp: 2.8, netScore: 2.2 },
      { teeTime: '8:40', player: 'John Kim', grossScore: 12, hcpIndex: 7.3, courseHcp: 8.4, netScore: 3.6 },
      { teeTime: '8:40', player: 'Sangwon Lee', grossScore: 15, hcpIndex: 8.5, courseHcp: 9.8, netScore: 5.2 },
      { teeTime: '8:40', player: 'JongHo Choi', grossScore: 18, hcpIndex: 10.3, courseHcp: 11.9, netScore: 6.1 },

      { teeTime: '8:50', player: 'Steve Yang', grossScore: 14, hcpIndex: 1.9, courseHcp: 2.2, netScore: 11.8 },
      { teeTime: '8:50', player: 'Sungjin Song', grossScore: 14, hcpIndex: 6.8, courseHcp: 7.8, netScore: 6.2 },
      { teeTime: '8:50', player: 'Jay Kim', grossScore: 21, hcpIndex: 13.1, courseHcp: 15.2, netScore: 5.8, star: true },
      { teeTime: '8:50', player: 'Kiho Choi', grossScore: 18, hcpIndex: 13.2, courseHcp: 15.2, netScore: 2.8 },

      { teeTime: '9:00', player: 'JJ Kang', grossScore: 10, hcpIndex: 1.8, courseHcp: 2.1, netScore: 7.9 },
      { teeTime: '9:00', player: 'Albert Kim', grossScore: 9, hcpIndex: 5.2, courseHcp: 6.0, netScore: 3.0 },
      { teeTime: '9:00', player: 'Michael', grossScore: 21, hcpIndex: null, courseHcp: null, netScore: null },
      { teeTime: '9:00', player: 'Jonathan Cho', grossScore: 7, hcpIndex: 8.0, courseHcp: 9.2, netScore: -2.2, award: 'net2' },

      { teeTime: '9:10', player: 'Kunhee Han', grossScore: 19, hcpIndex: 3.9, courseHcp: 4.5, netScore: 14.5 },
      { teeTime: '9:10', player: 'Sungjin Lee', grossScore: 13, hcpIndex: 9.0, courseHcp: 10.4, netScore: 2.6 },
      { teeTime: '9:10', player: 'Jeff Kim', grossScore: 24, hcpIndex: 7.8, courseHcp: 9.0, netScore: 15.0 },
      { teeTime: '9:10', player: 'Ray Sung', grossScore: 29, hcpIndex: 14.6, courseHcp: 16.8, netScore: 12.2 },

      { teeTime: '9:20', player: 'Paul Kim', grossScore: 8, hcpIndex: 2.2, courseHcp: 2.5, netScore: 5.5 },
      { teeTime: '9:20', player: 'Ilam Park', grossScore: 10, hcpIndex: 5.1, courseHcp: 5.9, netScore: 4.1 },
      { teeTime: '9:20', player: 'Patrick Kim', grossScore: 3, hcpIndex: 1.6, courseHcp: 1.9, netScore: 1.1, award: 'gross1' },

      { teeTime: '9:30', player: 'Jimmy Choi', grossScore: 11, hcpIndex: 3.6, courseHcp: 4.1, netScore: 6.9, star: true },
      { teeTime: '9:30', player: 'Hee Na', grossScore: 16, hcpIndex: 8.9, courseHcp: 10.2, netScore: 5.8, star: true },
      { teeTime: '9:30', player: 'Richard Kuk', grossScore: 7, hcpIndex: 8.3, courseHcp: 9.5, netScore: -2.5, award: 'net1' },
      { teeTime: '9:30', player: 'Paul Ha', grossScore: 21, hcpIndex: 12.4, courseHcp: 14.3, netScore: 6.7 },

      { teeTime: '9:40', player: 'Jehyung Kim', grossScore: 7, hcpIndex: 6.0, courseHcp: 6.9, netScore: 0.1 },
      { teeTime: '9:40', player: 'Wongu Kim', grossScore: 8, hcpIndex: 8.9, courseHcp: 10.2, netScore: -2.2 },
      { teeTime: '9:40', player: 'Eric Lee', grossScore: 16, hcpIndex: 9.0, courseHcp: 10.4, netScore: 5.6 },
    ],
  },

  // =========================================================================
  // 2월 — Industry Hills Golf Club (Ike Course)
  // =========================================================================
  {
    month: 2,
    monthLabelEn: 'FEB',
    monthLabelKr: '2월',
    courseEn: 'Industry Hills Golf Club (Ike Course)',
    courseKr: '인더스트리 힐스 IKE 코스 (Industry Hills Ike)',
    location: 'City of Industry, CA',
    par: 72,
    dateLabelEn: 'February 2026',
    dateLabelKr: '2026년 2월 정기전',
    formatEn: 'Individual Stroke Play (Gross & Net)',
    formatKr: '개인 스트로크 플레이 (그로스 & 네트)',
    awards: {
      slot1TitleEn: 'NET 1ST · CHAMPION',
      slot1TitleKr: 'NET 1위 · 네트 우승',
      slot1Player: 'Jehyung Kim',
      slot1Score: 'Net -1.6 (Gross +7)',
      slot2TitleEn: 'NET 2ND · RUNNER-UP',
      slot2TitleKr: 'NET 2위 · 네트 준우승',
      slot2Player: 'Albert Kim',
      slot2Score: 'Net -1.5 (Gross +7)',
      slot3TitleEn: 'GROSS 1ST · MEDALIST',
      slot3TitleKr: 'GROSS 1위 · 메달리스트',
      slot3Player: 'Steve Yang',
      slot3Score: 'Gross +3 (Net -0.1)',
      extras: [
        { labelEn: 'Near Pin (8ft)', labelKr: '니어핀 (8ft)', player: 'JJ Kang' },
        { labelEn: 'Surprise Award', labelKr: '깜짝상', player: 'David Ko' },
      ],
    },
    scores: [
      { teeTime: '11:00', player: 'Chae Yun', grossScore: 18, hcpIndex: 5.9, courseHcp: 8.1, netScore: 9.9 },
      { teeTime: '11:00', player: 'John Hong', grossScore: 18, hcpIndex: 9.6, courseHcp: 12.6, netScore: 5.4 },
      { teeTime: '11:00', player: 'Nathan Yun', grossScore: 15, hcpIndex: 8.7, courseHcp: 11.5, netScore: 3.5 },

      { teeTime: '11:10', player: 'JJ Kang', grossScore: 9, hcpIndex: 1.9, courseHcp: 3.4, netScore: 5.6, specialAward: 'Near Pin (8ft)' },
      { teeTime: '11:10', player: 'Kyle NamKoong', grossScore: 10, hcpIndex: 2.3, courseHcp: 3.8, netScore: 6.2 },
      { teeTime: '11:10', player: 'Jehyung Kim', grossScore: 7, hcpIndex: 6.3, courseHcp: 8.6, netScore: -1.6, award: 'net1' },
      { teeTime: '11:10', player: 'Wongu Kim', grossScore: 14, hcpIndex: 8.5, courseHcp: 11.3, netScore: 2.7 },

      { teeTime: '11:20', player: 'Steve Yang', grossScore: 3, hcpIndex: 1.7, courseHcp: 3.1, netScore: -0.1, award: 'gross1' },
      { teeTime: '11:20', player: 'William Do', grossScore: 20, hcpIndex: 7.9, courseHcp: 10.5, netScore: 9.5 },
      { teeTime: '11:20', player: 'Jonathan Cho', grossScore: 23, hcpIndex: 8.0, courseHcp: 10.7, netScore: 12.3 },
      { teeTime: '11:20', player: 'Richard Kuk', grossScore: 21, hcpIndex: 8.3, courseHcp: 11.0, netScore: 10.0 },

      { teeTime: '11:30', player: 'Patrick Kim', grossScore: 3, hcpIndex: 1.6, courseHcp: 3.0, netScore: 0.0 },
      { teeTime: '11:30', player: 'Raymond Sun', grossScore: 20, hcpIndex: 5.7, courseHcp: 7.9, netScore: 12.1 },
      { teeTime: '11:30', player: 'Hugo Kim', grossScore: 13, hcpIndex: 9.3, courseHcp: 12.2, netScore: 0.8 },
      { teeTime: '11:30', player: 'Jay Kim', grossScore: 23, hcpIndex: 13.1, courseHcp: 16.8, netScore: 6.2, star: true },

      { teeTime: '11:40', player: 'Albert Kim', grossScore: 7, hcpIndex: 6.2, courseHcp: 8.5, netScore: -1.5, award: 'net2' },
      { teeTime: '11:40', player: 'John Kim', grossScore: 19, hcpIndex: 7.3, courseHcp: 9.8, netScore: 9.2 },
      { teeTime: '11:40', player: 'David Ko', grossScore: 23, hcpIndex: 7.3, courseHcp: 9.8, netScore: 13.2, specialAward: '깜짝상' },
      { teeTime: '11:40', player: 'Michael Choi', grossScore: 27, hcpIndex: 15.5, courseHcp: 19.6, netScore: 7.4 },

      { teeTime: '11:50', player: 'EJ Jeon', grossScore: 9, hcpIndex: 0.0, courseHcp: 1.1, netScore: 7.9 },
      { teeTime: '11:50', player: 'Paul Kim', grossScore: 7, hcpIndex: 2.2, courseHcp: 3.7, netScore: 3.3 },
      { teeTime: '11:50', player: 'Sungjin Lee', grossScore: 14, hcpIndex: 9.3, courseHcp: 12.2, netScore: 1.8 },
      { teeTime: '11:50', player: 'Sukjoo Hong', grossScore: 20, hcpIndex: 1.3, courseHcp: 2.6, netScore: 17.4 },
    ],
  },

  // =========================================================================
  // 3월 — Goose Creek Golf Club
  // =========================================================================
  {
    month: 3,
    monthLabelEn: 'MAR',
    monthLabelKr: '3월',
    courseEn: 'Goose Creek Golf Club',
    courseKr: '구스 크릭 골프클럽 (Goose Creek)',
    location: 'Jurupa Valley, CA',
    par: 71,
    dateLabelEn: 'March 2026',
    dateLabelKr: '2026년 3월 정기전',
    formatEn: 'Individual Stroke Play (Gross & Net)',
    formatKr: '개인 스트로크 플레이 (그로스 & 네트)',
    awards: {
      slot1TitleEn: 'NET 1ST · CHAMPION',
      slot1TitleKr: 'NET 1위 · 네트 우승',
      slot1Player: 'Sungjin Lee',
      slot1Score: 'Net -5.4 (Gross +5)',
      slot2TitleEn: 'NET 2ND · RUNNER-UP',
      slot2TitleKr: 'NET 2위 · 네트 준우승',
      slot2Player: 'Eric Lee / Albert Kim',
      slot2Score: 'Net +0.1 (Tied)',
      slot3TitleEn: 'GROSS 1ST · MEDALIST',
      slot3TitleKr: 'GROSS 1위 · 메달리스트',
      slot3Player: 'JJ Kang',
      slot3Score: 'Gross +4 (Net +2.0)',
      extras: [
        { labelEn: 'Near Pin (5ft)', labelKr: '니어핀 (5ft)', player: 'Jimmy Choi' },
        { labelEn: 'Surprise Award', labelKr: '깜짝상', player: 'John Kim' },
      ],
    },
    scores: [
      { teeTime: '12:10', player: 'EJ Jeon', grossScore: 12, hcpIndex: 0.0, courseHcp: 0.0, netScore: 12.0 },
      { teeTime: '12:10', player: 'Sungjin Lee', grossScore: 5, hcpIndex: 9.3, courseHcp: 10.4, netScore: -5.4, award: 'net1' },
      { teeTime: '12:10', player: 'Richard Kuk', grossScore: 12, hcpIndex: 8.3, courseHcp: 9.3, netScore: 2.7 },
      { teeTime: '12:10', player: 'John Park', grossScore: 7, hcpIndex: 4.1, courseHcp: 4.5, netScore: 2.5 },

      { teeTime: '12:20', player: 'Paul Kim', grossScore: 8, hcpIndex: 2.1, courseHcp: 2.3, netScore: 5.7 },
      { teeTime: '12:20', player: 'Dylan Kwon', grossScore: 15, hcpIndex: 8.3, courseHcp: 9.3, netScore: 5.7 },
      { teeTime: '12:20', player: 'John Kim', grossScore: 16, hcpIndex: 7.3, courseHcp: 8.1, netScore: 7.9, specialAward: '깜짝상' },
      { teeTime: '12:20', player: 'Kiho Choi', grossScore: 23, hcpIndex: 14.1, courseHcp: 15.7, netScore: 7.3, star: true },

      { teeTime: '12:30', player: 'Ilam Park', grossScore: 13, hcpIndex: 5.1, courseHcp: 5.7, netScore: 7.3 },
      { teeTime: '12:30', player: 'Jonathan Cho', grossScore: 16, hcpIndex: 8.0, courseHcp: 8.9, netScore: 7.1 },
      { teeTime: '12:30', player: 'Hugo Kim', grossScore: 15, hcpIndex: 10.0, courseHcp: 11.2, netScore: 3.8 },
      { teeTime: '12:30', player: 'Michael Choi', grossScore: 20, hcpIndex: 17.5, courseHcp: 19.5, netScore: 0.5 },

      { teeTime: '12:40', player: 'Kunhee Han', grossScore: 8, hcpIndex: 5.3, courseHcp: 5.9, netScore: 2.1 },
      { teeTime: '12:40', player: 'Nathan Yun', grossScore: 12, hcpIndex: 8.8, courseHcp: 9.8, netScore: 2.2 },
      { teeTime: '12:40', player: 'Michael Tae', grossScore: 16, hcpIndex: 11.9, courseHcp: 13.3, netScore: 2.7 },
      { teeTime: '12:40', player: 'Guest (Kunhee Han)', grossScore: 10, hcpIndex: null, courseHcp: null, netScore: null },

      { teeTime: '12:50', player: 'JJ Kang', grossScore: 4, hcpIndex: 1.8, courseHcp: 2.0, netScore: 2.0, award: 'gross1' },
      { teeTime: '12:50', player: 'David Ko', grossScore: 13, hcpIndex: 7.3, courseHcp: 8.1, netScore: 4.9 },
      { teeTime: '12:50', player: 'JongHo Choi', grossScore: 12, hcpIndex: 10.3, courseHcp: 11.5, netScore: 0.5 },
      { teeTime: '12:50', player: 'Ray Sung', grossScore: 24, hcpIndex: 14.6, courseHcp: 16.3, netScore: 7.7 },

      { teeTime: '13:00', player: 'Chae Yun', grossScore: 12, hcpIndex: 5.9, courseHcp: 6.6, netScore: 5.4 },
      { teeTime: '13:00', player: 'Eric Lee', grossScore: 10, hcpIndex: 8.9, courseHcp: 9.9, netScore: 0.1, award: 'net2' },
      { teeTime: '13:00', player: 'Philip Ahn', grossScore: 11, hcpIndex: 6.8, courseHcp: 7.5, netScore: 3.5 },
      { teeTime: '13:00', player: 'Jay Kim', grossScore: 17, hcpIndex: 13.1, courseHcp: 14.6, netScore: 2.4, star: true },

      { teeTime: '13:10', player: 'Steve Yang', grossScore: 5, hcpIndex: 2.3, courseHcp: 2.6, netScore: 2.4, star: true },
      { teeTime: '13:10', player: 'Jimmy Choi', grossScore: 9, hcpIndex: 3.6, courseHcp: 4.0, netScore: 5.0, star: true, specialAward: 'Near Pin (5ft)' },
      { teeTime: '13:10', player: 'Albert Kim', grossScore: 7, hcpIndex: 6.2, courseHcp: 6.9, netScore: 0.1, award: 'net2' },
      { teeTime: '13:10', player: 'Guest (Steve Yang)', grossScore: 5, hcpIndex: null, courseHcp: null, netScore: null },
    ],
  },

  // =========================================================================
  // 4월 — Talega Golf Club (2-Man Team Event)
  // =========================================================================
  {
    month: 4,
    monthLabelEn: 'APR',
    monthLabelKr: '4월',
    courseEn: 'Talega Golf Club',
    courseKr: '탈레가 골프클럽 (Talega · 2인 1조 팀전)',
    location: 'San Clemente, CA',
    par: 72,
    dateLabelEn: 'April 2026',
    dateLabelKr: '2026년 4월 정기전',
    formatEn: '2-Player Team Combined Net Stroke Play',
    formatKr: '2인 1조 팀 대항전 (합산 네트 스코어)',
    isTeamEvent: true,
    awards: {
      slot1TitleEn: '1ST PLACE · TEAM CHAMPIONS',
      slot1TitleKr: '팀 1위 · 우승',
      slot1Player: 'team Kiho (Ilam Park · Kiho Choi)',
      slot1Score: 'Team Net -7.3 (Gross +18)',
      slot2TitleEn: '2ND PLACE · RUNNER-UP',
      slot2TitleKr: '팀 2위 · 준우승',
      slot2Player: 'KangSung Crushers (JJ Kang · Ray Sung)',
      slot2Score: 'Team Net -3.2 (Gross +16)',
      slot3TitleEn: '3RD PLACE',
      slot3TitleKr: '팀 3위',
      slot3Player: 'All Par So Good (John Choi · Jay Jung)',
      slot3Score: 'Team Net -1.7 (Gross +17)',
      extras: [
        { labelEn: 'Lucky Award', labelKr: '행운상', player: 'Funtastic, Baby (Philip Ahn · John Chun)' },
        { labelEn: 'Last Place Award', labelKr: '꼴찌상', player: 'Bloodhounds (David Ko · Richard Kuk)' },
      ],
    },
    scores: [],
    teamScores: [
      {
        teeTime: '11:00',
        teamName: 'Weak Mental',
        players: [
          { name: 'Jehyung Kim', grossScore: 13, hcpIndex: 4.8, courseHcp: 5.4, netScore: 7.6 },
          { name: 'John Park', grossScore: 3, hcpIndex: 4.1, courseHcp: 4.6, netScore: -1.6 },
        ],
        teamHcp: 10.1,
        teamGross: 16,
        teamNet: 5.9,
      },
      {
        teeTime: '11:00',
        teamName: 'Bloodhounds',
        players: [
          { name: 'David Ko', grossScore: 13, hcpIndex: 7.8, courseHcp: 8.8, netScore: 4.2 },
          { name: 'Richard Kuk', grossScore: 14, hcpIndex: 6.6, courseHcp: 7.5, netScore: 6.5 },
        ],
        teamHcp: 16.3,
        teamGross: 27,
        teamNet: 10.7,
        specialAward: '꼴찌상',
      },
      {
        teeTime: '11:10',
        teamName: 'team Kiho',
        players: [
          { name: 'Ilam Park', grossScore: 4, hcpIndex: 8.2, courseHcp: 9.3, netScore: -5.3 },
          { name: 'Kiho Choi', grossScore: 14, hcpIndex: 14.1, courseHcp: 16.0, netScore: -2.0 },
        ],
        teamHcp: 25.3,
        teamGross: 18,
        teamNet: -7.3,
        award: 'team1',
      },
      {
        teeTime: '11:10',
        teamName: 'Two Shades of Grey',
        players: [
          { name: 'Jonathan Cho', grossScore: 12, hcpIndex: 6.4, courseHcp: 7.2, netScore: 4.8 },
          { name: 'Hugo Kim', grossScore: 9, hcpIndex: 10.6, courseHcp: 12.0, netScore: -3.0 },
        ],
        teamHcp: 19.2,
        teamGross: 21,
        teamNet: 1.8,
      },
      {
        teeTime: '11:20',
        teamName: 'hale mary',
        players: [
          { name: 'Albert Kim', grossScore: 6, hcpIndex: 5.1, courseHcp: 5.8, netScore: 0.2 },
          { name: 'JongHo Choi', grossScore: 20, hcpIndex: 10.3, courseHcp: 11.7, netScore: 8.3 },
        ],
        teamHcp: 17.4,
        teamGross: 26,
        teamNet: 8.6,
      },
      {
        teeTime: '11:20',
        teamName: 'Birdie Bros',
        players: [
          { name: 'Patrick Kim', grossScore: 6, hcpIndex: 1.6, courseHcp: 1.8, netScore: 4.2 },
          { name: 'Sungjin Lee', grossScore: 10, hcpIndex: 5.4, courseHcp: 6.1, netScore: 3.9 },
        ],
        teamHcp: 7.9,
        teamGross: 16,
        teamNet: 8.1,
      },
      {
        teeTime: '11:30',
        teamName: 'Funtastic, Baby',
        players: [
          { name: 'Philip Ahn', grossScore: 9, hcpIndex: 6.8, courseHcp: 7.7, netScore: 1.3 },
          { name: 'John Chun', grossScore: 18, hcpIndex: 11.5, courseHcp: 13.0, netScore: 5.0 },
        ],
        teamHcp: 20.7,
        teamGross: 27,
        teamNet: 6.3,
        specialAward: '행운상',
      },
      {
        teeTime: '11:30',
        teamName: 'Team William & Michael',
        players: [
          { name: 'William Do', grossScore: 13, hcpIndex: 7.9, courseHcp: 9.0, netScore: 4.0 },
          { name: 'Michael Choi', grossScore: 21, hcpIndex: 17.8, courseHcp: 20.2, netScore: 0.8 },
        ],
        teamHcp: 29.2,
        teamGross: 34,
        teamNet: 4.8,
      },
      {
        teeTime: '11:40',
        teamName: 'pin seekers',
        players: [
          { name: 'EJ Jeon', grossScore: 5, hcpIndex: 3.5, courseHcp: 4.0, netScore: 1.0 },
          { name: 'Jeongeun Seo', grossScore: 18, hcpIndex: 9.7, courseHcp: 11.0, netScore: 7.0 },
        ],
        teamHcp: 15.0,
        teamGross: 23,
        teamNet: 8.0,
      },
      {
        teeTime: '11:40',
        teamName: 'All Par So Good',
        players: [
          { name: 'John Choi', grossScore: -1, hcpIndex: 2.9, courseHcp: 3.3, netScore: -4.3 },
          { name: 'Jay Jung (Guest)', grossScore: 18, hcpIndex: 13.6, courseHcp: 15.4, netScore: 2.6 },
        ],
        teamHcp: 18.7,
        teamGross: 17,
        teamNet: -1.7,
        award: 'team3',
      },
      {
        teeTime: '11:50',
        teamName: 'KangSung Crushers',
        players: [
          { name: 'JJ Kang', grossScore: 3, hcpIndex: 2.4, courseHcp: 2.7, netScore: 0.3 },
          { name: 'Ray Sung', grossScore: 13, hcpIndex: 14.6, courseHcp: 16.5, netScore: -3.5 },
        ],
        teamHcp: 19.2,
        teamGross: 16,
        teamNet: -3.2,
        award: 'team2',
      },
      {
        teeTime: '11:50',
        teamName: '동네 골프대장',
        players: [
          { name: 'Jay Kim', grossScore: 16, hcpIndex: 13.1, courseHcp: 14.8, netScore: 1.2 },
          { name: 'Jeeseong Chung', grossScore: 15, hcpIndex: 5.7, courseHcp: 6.5, netScore: 8.5 },
        ],
        teamHcp: 21.3,
        teamGross: 31,
        teamNet: 9.7,
      },
    ],
  },

  // =========================================================================
  // 5월 — Strawberry Farms Golf Club
  // =========================================================================
  {
    month: 5,
    monthLabelEn: 'MAY',
    monthLabelKr: '5월',
    courseEn: 'Strawberry Farms Golf Club',
    courseKr: '스트로베리 팜스 골프클럽 (Strawberry Farms)',
    location: 'Irvine, CA',
    par: 71,
    dateLabelEn: 'May 2026',
    dateLabelKr: '2026년 5월 정기전',
    formatEn: 'Individual Stroke Play (Gross & Net)',
    formatKr: '개인 스트로크 플레이 (그로스 & 네트)',
    awards: {
      slot1TitleEn: 'NET 1ST · CHAMPION',
      slot1TitleKr: 'NET 1위 · 네트 우승',
      slot1Player: 'Hugo Kim',
      slot1Score: 'Net -2.4 (Gross +9)',
      slot2TitleEn: 'NET 2ND · RUNNER-UP',
      slot2TitleKr: 'NET 2위 · 네트 준우승',
      slot2Player: 'Kiho Choi',
      slot2Score: 'Net -2.3 (Gross +13)',
      slot3TitleEn: 'GROSS 1ST · MEDALIST',
      slot3TitleKr: 'GROSS 1위 · 메달리스트',
      slot3Player: 'Paul Kim',
      slot3Score: 'Gross +2 (Net -0.5)',
      extras: [
        { labelEn: 'Surprise Award (5th from Last)', labelKr: '깜짝상 (뒤에서 5등)', player: 'EJ Jeon (+9.3)' },
      ],
    },
    scores: [
      { teeTime: '11:30', player: 'Jehyung Kim', grossScore: 11, hcpIndex: 4.8, courseHcp: 5.3, netScore: 5.7 },
      { teeTime: '11:30', player: 'Steve Yang', grossScore: 5, hcpIndex: 1.4, courseHcp: 1.5, netScore: 3.5 },
      { teeTime: '11:30', player: 'William Do', grossScore: 14, hcpIndex: 7.9, courseHcp: 8.8, netScore: 5.2 },
      { teeTime: '11:30', player: 'EJ Jeon', grossScore: 14, hcpIndex: 4.2, courseHcp: 4.7, netScore: 9.3, specialAward: '깜짝상 (뒤에서 5등)' },

      { teeTime: '11:40', player: 'Patrick Kim', grossScore: 5, hcpIndex: 1.6, courseHcp: 1.7, netScore: 3.3 },
      { teeTime: '11:40', player: 'JJ Kang', grossScore: 5, hcpIndex: 3.1, courseHcp: 3.4, netScore: 1.6 },
      { teeTime: '11:40', player: 'Nathan Yun', grossScore: 13, hcpIndex: 9.9, courseHcp: 11.1, netScore: 1.9 },
      { teeTime: '11:40', player: 'Raymond Sun', grossScore: 11, hcpIndex: 5.7, courseHcp: 6.4, netScore: 4.6 },

      { teeTime: '11:50', player: 'Hugo Kim', grossScore: 9, hcpIndex: 10.0, courseHcp: 11.4, netScore: -2.4, award: 'net1' },
      { teeTime: '11:50', player: 'David Ko', grossScore: 11, hcpIndex: 9.3, courseHcp: 10.4, netScore: 0.6 },
      { teeTime: '11:50', player: 'Jeongeun Seo', grossScore: 16, hcpIndex: 9.7, courseHcp: 10.9, netScore: 5.1 },
      { teeTime: '11:50', player: 'Kunhee Han', grossScore: 17, hcpIndex: 5.8, courseHcp: 6.5, netScore: 10.5 },

      { teeTime: '12:00', player: 'Jay Kim', grossScore: 20, hcpIndex: 13.1, courseHcp: 14.7, netScore: 5.3 },
      { teeTime: '12:00', player: 'Sungjin Song', grossScore: 17, hcpIndex: 6.8, courseHcp: 7.6, netScore: 9.4 },
      { teeTime: '12:00', player: 'John Choi', grossScore: 13, hcpIndex: 2.6, courseHcp: 2.8, netScore: 10.2 },
      { teeTime: '12:00', player: 'Kiho Choi', grossScore: 13, hcpIndex: 13.6, courseHcp: 15.3, netScore: -2.3, award: 'net2' },

      { teeTime: '12:10', player: 'Hee Na', grossScore: 15, hcpIndex: 9.1, courseHcp: 10.2, netScore: 4.8 },
      { teeTime: '12:10', player: 'John Hong', grossScore: 16, hcpIndex: 9.6, courseHcp: 10.8, netScore: 5.2 },
      { teeTime: '12:10', player: 'Ilam Park', grossScore: 14, hcpIndex: 7.4, courseHcp: 8.3, netScore: 5.7 },

      { teeTime: '12:20', player: 'Jimmy Choi', grossScore: 14, hcpIndex: 7.6, courseHcp: 8.5, netScore: 5.5 },
      { teeTime: '12:20', player: 'Paul Kim', grossScore: 2, hcpIndex: 2.3, courseHcp: 2.5, netScore: -0.5, award: 'gross1' },
      { teeTime: '12:20', player: 'Michael Tae', grossScore: 15, hcpIndex: 12.0, courseHcp: 13.5, netScore: 1.5 },
      { teeTime: '12:20', player: 'Ray Sung', grossScore: 18, hcpIndex: 11.7, courseHcp: 13.2, netScore: 4.8 },

      { teeTime: '12:30', player: 'Eric Lee', grossScore: 19, hcpIndex: 8.9, courseHcp: 10.0, netScore: 9.0 },
      { teeTime: '12:30', player: 'Sungjin Lee', grossScore: 16, hcpIndex: 5.4, courseHcp: 6.0, netScore: 10.0 },
      { teeTime: '12:30', player: 'John Kim', grossScore: 15, hcpIndex: 7.3, courseHcp: 8.2, netScore: 6.8 },
      { teeTime: '12:30', player: 'John Chun', grossScore: 20, hcpIndex: 11.6, courseHcp: 13.0, netScore: null },
    ],
  },

  // =========================================================================
  // 6월 — Strawberry Farms Golf Club
  // =========================================================================
  {
    month: 6,
    monthLabelEn: 'JUN',
    monthLabelKr: '6월',
    courseEn: 'Strawberry Farms Golf Club',
    courseKr: '스트로베리 팜스 골프클럽 (Strawberry Farms)',
    location: 'Irvine, CA',
    par: 71,
    dateLabelEn: 'June 2026',
    dateLabelKr: '2026년 6월 정기전',
    formatEn: 'Individual Stroke Play (Gross & Net)',
    formatKr: '개인 스트로크 플레이 (그로스 & 네트)',
    noteEn:
      'Paul Kim and JJ Kang both posted +1, but under the club’s Probation Rule, Jehyung Kim (+3) was awarded June Gross 1st Place.',
    noteKr:
      'Paul Kim과 JJ Kang 회원이 +1을 기록하였지만 Probation 룰에 따라 +3을 기록한 Jehyung Kim이 6월 Gross 1위가 되었습니다.',
    awards: {
      slot1TitleEn: 'JUNE CHAMPION · NET 1ST',
      slot1TitleKr: '6월 챔피언 · NET 1위',
      slot1Player: 'Nathan Yun',
      slot1Score: 'Net -5.9 (Gross +3)',
      slot2TitleEn: 'NET 2ND · RUNNER-UP',
      slot2TitleKr: 'NET 2위 · 네트 준우승',
      slot2Player: 'Wongu Kim',
      slot2Score: 'Net -2.0 (Gross +5)',
      slot3TitleEn: 'GROSS 1ST · MEDALIST',
      slot3TitleKr: 'GROSS 1위 · 메달리스트',
      slot3Player: 'Jehyung Kim',
      slot3Score: 'Gross +3 (Probation Rule)',
    },
    scores: [
      { teeTime: '12:30 (1조)', player: 'Jeongeun Seo', grossScore: 13, hcpIndex: 11.3, courseHcp: 10.1, netScore: 2.9 },
      { teeTime: '12:30 (1조)', player: 'Paul Kim', grossScore: 1, hcpIndex: 2.5, courseHcp: 0.3, netScore: 0.7 },
      { teeTime: '12:30 (1조)', player: 'Jay Kim', grossScore: 14, hcpIndex: 13.1, courseHcp: 12.1, netScore: 1.9 },
      { teeTime: '12:30 (1조)', player: 'Nathan Yun', grossScore: 3, hcpIndex: 10.2, courseHcp: 8.9, netScore: -5.9, award: 'net1', specialAward: '6월 챔피언' },

      { teeTime: '12:30 (2조)', player: 'Michael Tae', grossScore: 18, hcpIndex: 12.2, courseHcp: 11.1, netScore: 6.9 },
      { teeTime: '12:30 (2조)', player: 'Kiho Choi', grossScore: 15, hcpIndex: 13.4, courseHcp: 12.4, netScore: 2.6 },
      { teeTime: '12:30 (2조)', player: 'Jimmy Choi', grossScore: 8, hcpIndex: 7.6, courseHcp: 6.0, netScore: 2.0 },
      { teeTime: '12:30 (2조)', player: 'John Kim', grossScore: 11, hcpIndex: 7.3, courseHcp: 5.6, netScore: 5.4 },

      { teeTime: '12:30 (3조)', player: 'Jehyung Kim', grossScore: 3, hcpIndex: 4.8, courseHcp: 2.9, netScore: 0.1, award: 'gross1' },
      { teeTime: '12:30 (3조)', player: 'Wongu Kim', grossScore: 5, hcpIndex: 8.5, courseHcp: 7.0, netScore: -2.0, award: 'net2' },
      { teeTime: '12:30 (3조)', player: 'JJ Kang', grossScore: 1, hcpIndex: 3.3, courseHcp: 1.2, netScore: -0.2 },

      { teeTime: '12:30 (4조)', player: 'Kunhee Han', grossScore: 8, hcpIndex: 5.8, courseHcp: 4.0, netScore: 4.0 },
      { teeTime: '12:30 (4조)', player: 'EJ Jeon', grossScore: 6, hcpIndex: 3.9, courseHcp: 1.8, netScore: 4.2 },
      { teeTime: '12:30 (4조)', player: 'Jonathan Cho', grossScore: 10, hcpIndex: 6.4, courseHcp: 4.6, netScore: 5.4 },
      { teeTime: '12:30 (4조)', player: 'Jeeseong Chung', grossScore: 14, hcpIndex: 6.0, courseHcp: 4.2, netScore: 9.8 },

      { teeTime: '12:30 (5조)', player: 'William Do', grossScore: 9, hcpIndex: 7.9, courseHcp: 6.3, netScore: 2.7 },
      { teeTime: '12:30 (5조)', player: 'Albert Kim', grossScore: 9, hcpIndex: 5.1, courseHcp: 3.2, netScore: 5.8 },
      { teeTime: '12:30 (5조)', player: 'Ilam Park', grossScore: 11, hcpIndex: 7.2, courseHcp: 5.5, netScore: 5.5 },
      { teeTime: '12:30 (5조)', player: 'Sungjin Lee', grossScore: 4, hcpIndex: 5.4, courseHcp: 3.5, netScore: 0.5 },
    ],
  },

  // =========================================================================
  // 7월 — Skylinks at Long Beach
  // =========================================================================
  {
    month: 7,
    monthLabelEn: 'JUL',
    monthLabelKr: '7월',
    courseEn: 'Skylinks at Long Beach',
    courseKr: '스카이링크스 골프코스 (Skylinks)',
    location: 'Long Beach, CA',
    par: 72,
    dateLabelEn: 'July 2026',
    dateLabelKr: '2026년 7월 정기전',
    formatEn: 'Individual Stroke Play (Gross & Net)',
    formatKr: '개인 스트로크 플레이 (그로스 & 네트)',
    awards: {
      slot1TitleEn: 'JULY CHAMPION · NET 1ST',
      slot1TitleKr: '7월 챔피언 · NET 1위',
      slot1Player: 'Michael Choi',
      slot1Score: 'Net -3.0 (Gross +14)',
      slot2TitleEn: 'NET 2ND · RUNNER-UP',
      slot2TitleKr: 'NET 2위 · 네트 준우승',
      slot2Player: 'Kiho Choi',
      slot2Score: 'Net -1.6 (Gross +11)',
      slot3TitleEn: 'GROSS 1ST · MEDALIST',
      slot3TitleKr: 'GROSS 1위 · 메달리스트',
      slot3Player: 'Steve Yang',
      slot3Score: 'Gross +2 (Net +2.7)',
      extras: [{ labelEn: 'Surprise Award', labelKr: '깜짝상', player: 'Ray Sung (+8.5)' }],
    },
    scores: [
      { teeTime: '11:50', player: 'Ilam Park', grossScore: 9, hcpIndex: 7.4, courseHcp: 6.2, netScore: 2.8 },
      { teeTime: '11:50', player: 'Philip Ahn', grossScore: 10, hcpIndex: 6.8, courseHcp: 5.6, netScore: 4.4 },
      { teeTime: '11:50', player: 'Hugo Kim', grossScore: 13, hcpIndex: 9.8, courseHcp: 8.8, netScore: 4.2 },
      { teeTime: '11:50', player: 'Michael Choi', grossScore: 14, hcpIndex: 17.5, courseHcp: 17.0, netScore: -3.0, award: 'net1', specialAward: '7월 챔피언' },

      { teeTime: '12:00', player: 'Richard Kuk', grossScore: 12, hcpIndex: 8.4, courseHcp: 7.3, netScore: 4.7 },
      { teeTime: '12:00', player: 'Eric Lee', grossScore: 12, hcpIndex: 9.9, courseHcp: 8.9, netScore: 3.1 },
      { teeTime: '12:00', player: 'Kiho Choi', grossScore: 11, hcpIndex: 13.4, courseHcp: 12.6, netScore: -1.6, award: 'net2' },
      { teeTime: '12:00', player: 'Justin Lee', grossScore: 20, hcpIndex: 9.8, courseHcp: 8.8, netScore: 11.2 },

      { teeTime: '12:10', player: 'Jehyung Kim', grossScore: 9, hcpIndex: 5.6, courseHcp: 4.3, netScore: 4.7 },
      { teeTime: '12:10', player: 'John Park', grossScore: 6, hcpIndex: 3.8, courseHcp: 2.4, netScore: 3.6 },
      { teeTime: '12:10', player: 'Jeeseong Chung', grossScore: 15, hcpIndex: 6.0, courseHcp: 4.7, netScore: 10.3 },
      { teeTime: '12:10', player: 'Jonathan Cho', grossScore: 12, hcpIndex: 10.3, courseHcp: 9.3, netScore: 2.7 },

      { teeTime: '12:20', player: 'Steve Yang', grossScore: 2, hcpIndex: 0.9, courseHcp: -0.7, netScore: 2.7, award: 'gross1' },
      { teeTime: '12:20', player: 'Albert Kim', grossScore: 13, hcpIndex: 6.3, courseHcp: 5.0, netScore: 8.0 },
      { teeTime: '12:20', player: 'Michael Tae', grossScore: 10, hcpIndex: 12.1, courseHcp: 11.3, netScore: -1.3 },
      { teeTime: '12:20', player: 'Ray Sung', grossScore: 18, hcpIndex: 10.5, courseHcp: 9.5, netScore: 8.5, specialAward: '깜짝상' },

      { teeTime: '12:30', player: 'Paul Kim', grossScore: 5, hcpIndex: 2.5, courseHcp: 1.0, netScore: 4.0 },
      { teeTime: '12:30', player: 'JongHo Choi', grossScore: 13, hcpIndex: 10.3, courseHcp: 9.3, netScore: 3.7 },
      { teeTime: '12:30', player: 'John Kim', grossScore: 7, hcpIndex: 7.3, courseHcp: 6.1, netScore: 0.9 },

      { teeTime: '12:40', player: 'Sungjin Lee', grossScore: 9, hcpIndex: 8.6, courseHcp: 7.5, netScore: 1.5 },
      { teeTime: '12:40', player: 'EJ Jeon', grossScore: 11, hcpIndex: 4.3, courseHcp: 2.9, netScore: 8.1 },
      { teeTime: '12:40', player: 'John Hong', grossScore: 12, hcpIndex: 9.6, courseHcp: 8.6, netScore: 3.4 },
      { teeTime: '12:40', player: 'Hee Na', grossScore: 12, hcpIndex: 9.6, courseHcp: 8.6, netScore: 3.4 },
    ],
  },

  // =========================================================================
  // 8월 — San Juan Hills Golf Club
  // =========================================================================
  {
    month: 8,
    monthLabelEn: 'AUG',
    monthLabelKr: '8월',
    courseEn: 'San Juan Hills Golf Club',
    courseKr: '산후안 힐스 골프클럽 (San Juan Hills)',
    location: 'San Juan Capistrano, CA',
    par: 71,
    dateLabelEn: 'August 2026',
    dateLabelKr: '2026년 8월 정기전',
    formatEn: 'Individual Stroke Play (Gross & Net)',
    formatKr: '개인 스트로크 플레이 (그로스 & 네트)',
    awards: {
      slot1TitleEn: 'AUGUST CHAMPION · NET 1ST',
      slot1TitleKr: '8월 챔피언 · NET 1위',
      slot1Player: 'Kunhee Han',
      slot1Score: 'Net -1.0 (Gross +6)',
      slot2TitleEn: 'NET 2ND · RUNNER-UP',
      slot2TitleKr: 'NET 2위 · 네트 준우승',
      slot2Player: 'Albert Kim',
      slot2Score: 'Net -0.6 (Gross +6)',
      slot3TitleEn: 'GROSS CHAMPION · MEDALIST',
      slot3TitleKr: 'GROSS 챔피언 · 메달리스트',
      slot3Player: 'EJ Jeon',
      slot3Score: 'Gross +1 (Net -3.6)',
    },
    scores: [
      { teeTime: '11:06', player: 'Kunhee Han', grossScore: 6, hcpIndex: 6.7, courseHcp: 7.0, netScore: -1.0, award: 'net1', specialAward: '8월 챔피언' },
      { teeTime: '11:06', player: 'Ilam Park', grossScore: 8, hcpIndex: 7.4, courseHcp: 7.8, netScore: 0.2 },
      { teeTime: '11:06', player: 'Dong Hoon Lee', grossScore: 22, hcpIndex: 12.1, courseHcp: 13.1, netScore: 8.9 },
      { teeTime: '11:06', player: 'Kiho Choi', grossScore: 18, hcpIndex: 13.4, courseHcp: 14.6, netScore: 3.4 },

      { teeTime: '11:16', player: 'Albert Kim', grossScore: 6, hcpIndex: 6.3, courseHcp: 6.6, netScore: -0.6, award: 'net2' },
      { teeTime: '11:16', player: 'Richard Kuk', grossScore: 13, hcpIndex: 8.4, courseHcp: 8.9, netScore: 4.1 },
      { teeTime: '11:16', player: 'John Chun', grossScore: 21, hcpIndex: 11.6, courseHcp: 12.5, netScore: 8.5 },
      { teeTime: '11:16', player: 'Jay Kim', grossScore: 19, hcpIndex: 13.1, courseHcp: 14.2, netScore: 4.8 },

      { teeTime: '11:26', player: 'EJ Jeon', grossScore: 1, hcpIndex: 4.5, courseHcp: 4.6, netScore: -3.6, award: 'gross1' },
      { teeTime: '11:26', player: 'John Kim', grossScore: 11, hcpIndex: 7.3, courseHcp: 7.7, netScore: 3.3 },
      { teeTime: '11:26', player: 'Wongu Kim', grossScore: 8, hcpIndex: 8.1, courseHcp: 8.6, netScore: -0.6 },
      { teeTime: '11:26', player: 'Michael Tae', grossScore: 23, hcpIndex: 11.8, courseHcp: 12.8, netScore: 10.2 },
    ],
  },

  // =========================================================================
  // 9월 — 골방대전 팀매치 (Team Paul vs Team JJ)
  // =========================================================================
  {
    month: 9,
    monthLabelEn: 'SEP',
    monthLabelKr: '9월',
    courseEn: 'El Dorado Park Golf Course · Golbang Daejeon (Team Match)',
    courseKr: '2026 골방대전 · 엘도라도 파크 골프코스 (El Dorado Park)',
    location: 'Long Beach, CA',
    par: 72,
    dateLabelEn: 'September 2026',
    dateLabelKr: '2026년 9월 골방대전',
    formatEn: 'Team Match Play (Team Paul vs Team JJ)',
    formatKr: '라이더컵 방식 팀 매치플레이 (Team Paul vs Team JJ)',
    isMatchPlay: true,
    awards: {
      slot1TitleEn: 'WINNING TEAM · CHAMPIONS',
      slot1TitleKr: '골방대전 우승 팀',
      slot1Player: 'Team Paul',
      slot1Score: '15.0 pts (4 Match Wins)',
      slot2TitleEn: 'RUNNER-UP TEAM',
      slot2TitleKr: '준우승 팀',
      slot2Player: 'Team JJ',
      slot2Score: '8.5 pts (3 Match Wins)',
      slot3TitleEn: 'TOP SCORING PAIR',
      slot3TitleKr: '최다 득점 조 (5.5 pts)',
      slot3Player: 'Patrick Kim · Jay Kim',
      slot3Score: 'Team Paul · 12:30 Match',
    },
    scores: [],
    matchPlay: {
      teamAName: 'Team Paul',
      teamBName: 'Team JJ',
      teamATotal: 15,
      teamBTotal: 8.5,
      winner: 'A',
      matches: [
        {
          teeTime: '12:30',
          teamAPlayers: ['Patrick Kim', 'Jay Kim'],
          teamAPoints: 5.5,
          teamBPlayers: ['Sukjoo Hong', 'Kiho Choi'],
          teamBPoints: null,
        },
        {
          teeTime: '12:40',
          teamAPlayers: ['Paul Kim', 'Dong Hoon Lee'],
          teamAPoints: 4,
          teamBPlayers: ['JJ Kang', 'Michael Tae'],
          teamBPoints: null,
        },
        {
          teeTime: '12:50',
          teamAPlayers: ['John Park', 'Jonathan Cho'],
          teamAPoints: null,
          teamBPlayers: ['Jehyung Kim', 'John Hong'],
          teamBPoints: 2.5,
        },
        {
          teeTime: '1:00',
          teamAPlayers: ['EJ Jeon', 'Chaechun Yun'],
          teamAPoints: null,
          teamBPlayers: ['Albert Kim', 'Eric Lee'],
          teamBPoints: 4.5,
        },
        {
          teeTime: '1:10',
          teamAPlayers: ['Ilam Park', 'Hugo Kim'],
          teamAPoints: null,
          teamBPlayers: ['Raymond Sun', 'William Do'],
          teamBPoints: 1.5,
        },
        {
          teeTime: '1:20',
          teamAPlayers: ['Sungjin Song', 'Sungjin Lee'],
          teamAPoints: 1.5,
          teamBPlayers: ['Philip Ahn', 'Richard Kuk'],
          teamBPoints: null,
        },
        {
          teeTime: '1:30',
          teamAPlayers: ['John Kim', 'Jimmy Choi'],
          teamAPoints: 4,
          teamBPlayers: ['Nathan Yun', 'Wongu Kim'],
          teamBPoints: null,
        },
      ],
    },
  },

  // =========================================================================
  // 10월 — 골방대전 2차전 개인 홀 매치 (Talega Golf Club)
  // =========================================================================
  {
    month: 10,
    monthLabelEn: 'OCT',
    monthLabelKr: '10월',
    courseEn: 'Talega Golf Club · Golbang Daejeon Round 2 (Singles Match)',
    courseKr: '2026 골방대전 2차전 · 탈레가 골프클럽 (개인 1:1 홀 매치)',
    location: 'San Clemente, CA',
    par: 72,
    dateLabelEn: 'October 2026',
    dateLabelKr: '2026년 10월 골방대전 2차전',
    formatEn: 'Singles Hole Match Play · Final Aggregate (Team Paul vs Team JJ)',
    formatKr: '개인 1:1 홀 매치플레이 · 1·2차전 최종 합산 (Team Paul vs Team JJ)',
    isMatchPlay: true,
    awards: {
      slot1TitleEn: '2026 GOLBANG DAEJEON CHAMPIONS',
      slot1TitleKr: '골방대전 최종 우승 (합산)',
      slot1Player: 'Team Paul',
      slot1Score: 'Final 39.0 pts (R1 15 + R2 24)',
      slot2TitleEn: 'RUNNER-UP TEAM',
      slot2TitleKr: '준우승 팀 (합산)',
      slot2Player: 'Team JJ',
      slot2Score: 'Final 24.5 pts (R1 8.5 + R2 16)',
      slot3TitleEn: 'BIGGEST SINGLES WIN',
      slot3TitleKr: '2차전 최다 홀 승 (9 pts)',
      slot3Player: 'Heeyoung Na (Team JJ)',
      slot3Score: '9 pts · Chaechun Yun (6 pts)',
    },
    scores: [],
    matchPlay: {
      teamAName: 'Team Paul',
      teamBName: 'Team JJ',
      teamATotal: 39,
      teamBTotal: 24.5,
      winner: 'A',
      scoreLabelEn: 'FINAL AGGREGATE (R1 + R2)',
      scoreLabelKr: '1·2차전 최종 합산 우승',
      matches: [
        { teeTime: '11:30', teamAPlayers: ['John Park'], teamAPoints: 4, teamBPlayers: ['JJ Kang'], teamBPoints: null },
        { teeTime: '11:30', teamAPlayers: ['Paul Kim'], teamAPoints: 1, teamBPlayers: ['Jehyung Kim'], teamBPoints: null },
        { teeTime: '11:40', teamAPlayers: ['Hyun Kyu Lim'], teamAPoints: null, teamBPlayers: ['Kiho Choi'], teamBPoints: 1 },
        { teeTime: '11:40', teamAPlayers: ['Michael Choi'], teamAPoints: 5, teamBPlayers: ['Steve Kang'], teamBPoints: null },
        { teeTime: '11:50', teamAPlayers: ['Ilam Park'], teamAPoints: null, teamBPlayers: ['Raymond Sun'], teamBPoints: 2 },
        { teeTime: '11:50', teamAPlayers: ['EJ Jeon'], teamAPoints: 5, teamBPlayers: ['Philip Ahn'], teamBPoints: null },
        { teeTime: '12:00', teamAPlayers: ['Jay Kim'], teamAPoints: null, teamBPlayers: ['Ray Sung'], teamBPoints: 1 },
        { teeTime: '12:00', teamAPlayers: ['Dong Hoon Lee'], teamAPoints: 2, teamBPlayers: ['Michael Tae'], teamBPoints: null },
        { teeTime: '12:10', teamAPlayers: ['Jeongeun Seo'], teamAPoints: null, teamBPlayers: ['Heeyoung Na'], teamBPoints: 9 },
        { teeTime: '12:10', teamAPlayers: ['Jonathan Cho'], teamAPoints: null, teamBPlayers: ['Eric Lee'], teamBPoints: null, halved: true },
        { teeTime: '12:20', teamAPlayers: ['Sungjin Song'], teamAPoints: null, teamBPlayers: ['Nathan Yun'], teamBPoints: 1 },
        { teeTime: '12:20', teamAPlayers: ['Jimmy Choi'], teamAPoints: 1, teamBPlayers: ['Wongu Kim'], teamBPoints: null },
        { teeTime: '12:30', teamAPlayers: ['Hugo Kim'], teamAPoints: null, teamBPlayers: ['Richard Kuk'], teamBPoints: 2 },
        { teeTime: '12:30', teamAPlayers: ['Chaechun Yun'], teamAPoints: 6, teamBPlayers: ['Richard Kuk'], teamBPoints: null },
      ],
      summaryRows: [
        { labelEn: 'Round 2 (Talega Singles)', labelKr: '2차전 결과 (탈레가 개인 매치)', teamAPts: 24, teamBPts: 16 },
        { labelEn: 'Round 1 (El Dorado Team)', labelKr: '1차전 결과 (엘도라도 팀 매치)', teamAPts: 15, teamBPts: 8.5 },
        { labelEn: 'FINAL AGGREGATE', labelKr: '최종 합산 결과', teamAPts: 39, teamBPts: 24.5, isFinal: true },
      ],
    },
  },

  // =========================================================================
  // 12월 — Tijeras Creek Golf Club (2026 클럽챔피언십 & 12월 정기전)
  // =========================================================================
  {
    month: 12,
    monthLabelEn: 'DEC',
    monthLabelKr: '12월',
    courseEn: 'Tijeras Creek Golf Club',
    courseKr: '티에라스 크릭 골프클럽 (Tijeras Creek)',
    location: 'Rancho Santa Margarita, CA',
    par: 72,
    dateLabelEn: 'December 2026 · Club Championship',
    dateLabelKr: '2026년 12월 정기전 · 클럽챔피언십',
    formatEn: 'Individual Stroke Play (Gross & Net)',
    formatKr: '개인 스트로크 플레이 (그로스 & 네트)',
    awards: {
      slot1TitleEn: 'DECEMBER CHAMPION · NET 1ST',
      slot1TitleKr: '12월 챔피언 · NET 1위',
      slot1Player: 'Wongu Kim',
      slot1Score: 'Net -4.9 (Gross +4)',
      slot2TitleEn: 'NET 2ND · RUNNER-UP',
      slot2TitleKr: 'NET 2등 · 네트 준우승',
      slot2Player: 'John Park',
      slot2Score: 'Net +2.5 (Gross +5)',
      slot3TitleEn: '2026 CLUB CHAMPION · GROSS 1ST',
      slot3TitleKr: '2026 클럽챔피언 · GROSS 1위',
      slot3Player: 'Paul Kim',
      slot3Score: 'Gross +4 (Net +1.3)',
    },
    scores: [
      { teeTime: '10:00', player: 'Wongu Kim', grossScore: 4, hcpIndex: 8.1, courseHcp: 8.9, netScore: -4.9, award: 'net1', specialAward: '12월 챔피언' },
      { teeTime: '10:00', player: 'Eric Lee', grossScore: 20, hcpIndex: 9.0, courseHcp: 9.9, netScore: 10.1 },
      { teeTime: '10:00', player: 'John Kim', grossScore: 14, hcpIndex: 7.3, courseHcp: 8.0, netScore: 6.0 },
      { teeTime: '10:00', player: 'Jeongeun Seo', grossScore: 24, hcpIndex: 11.0, courseHcp: 12.3, netScore: 11.7 },

      { teeTime: '10:10', player: 'Sungjin Lee', grossScore: 16, hcpIndex: 8.6, courseHcp: 9.5, netScore: 6.5 },
      { teeTime: '10:10', player: 'Chongho Choi', grossScore: 17, hcpIndex: 10.3, courseHcp: 11.4, netScore: 5.6 },
      { teeTime: '10:10', player: 'Richard Kuk', grossScore: 13, hcpIndex: 8.4, courseHcp: 9.2, netScore: 3.8 },
      { teeTime: '10:10', player: 'Chae Yun', grossScore: 16, hcpIndex: 10.0, courseHcp: 11.1, netScore: 4.9 },

      { teeTime: '10:20', player: 'Jay Kim', grossScore: 30, hcpIndex: 13.1, courseHcp: 14.7, netScore: 15.3 },
      { teeTime: '10:20', player: 'Ray Sung', grossScore: 22, hcpIndex: 12.4, courseHcp: 13.9, netScore: 8.1 },
      { teeTime: '10:20', player: 'Kiho Choi', grossScore: 19, hcpIndex: 13.7, courseHcp: 15.4, netScore: 3.6 },
      { teeTime: '10:20', player: 'Michael Tae', grossScore: 18, hcpIndex: 11.6, courseHcp: 12.9, netScore: 5.1 },

      { teeTime: '10:30', player: 'Ilam Park', grossScore: 12, hcpIndex: 8.1, courseHcp: 8.9, netScore: 3.1 },
      { teeTime: '10:30', player: 'Steve Kang', grossScore: 25, hcpIndex: 17.6, courseHcp: 19.9, netScore: 5.1 },
      { teeTime: '10:30', player: 'Jimmy Choi', grossScore: 15, hcpIndex: 8.3, courseHcp: 9.1, netScore: 5.9 },
      { teeTime: '10:30', player: 'John Hong', grossScore: 18, hcpIndex: 9.6, courseHcp: 10.6, netScore: 7.4 },

      { teeTime: '10:40', player: 'Albert Kim', grossScore: 14, hcpIndex: 6.1, courseHcp: 6.6, netScore: 7.4 },
      { teeTime: '10:40', player: 'Jonathan Cho', grossScore: 21, hcpIndex: 10.5, courseHcp: 11.7, netScore: 9.3 },
      { teeTime: '10:40', player: 'Sungjin Song', grossScore: 11, hcpIndex: 6.9, courseHcp: 7.5, netScore: 3.5 },
      { teeTime: '10:40', player: 'Dong Hoon Lee', grossScore: 22, hcpIndex: 12.7, courseHcp: 14.2, netScore: 7.8 },

      { teeTime: '10:50', player: 'Hyun Kyu Lim', grossScore: 23, hcpIndex: 13.6, courseHcp: 15.3, netScore: 7.7 },
      { teeTime: '10:50', player: 'John Park', grossScore: 5, hcpIndex: 2.6, courseHcp: 2.5, netScore: 2.5, award: 'net2', specialAward: 'Net 2등' },
      { teeTime: '10:50', player: 'Guest (Hyun Kyu Lim)', grossScore: 19, hcpIndex: null, courseHcp: null, netScore: 19.0 },

      { teeTime: '11:00', player: 'Paul Kim', grossScore: 4, hcpIndex: 2.8, courseHcp: 2.7, netScore: 1.3, award: 'gross1', specialAward: '2026 클럽챔피언' },
      { teeTime: '11:00', player: 'EJ Jeon', grossScore: 12, hcpIndex: 3.8, courseHcp: 3.9, netScore: 8.1 },
      { teeTime: '11:00', player: 'Jehyung Kim', grossScore: 8, hcpIndex: 6.0, courseHcp: 6.5, netScore: 1.5 },
      { teeTime: '11:00', player: 'Kunhee Han', grossScore: 8, hcpIndex: 5.2, courseHcp: 5.5, netScore: 2.5 },
    ],
  },
];

export const MONTHS_LIST = [
  { month: 1, en: 'JAN', kr: '1월' },
  { month: 2, en: 'FEB', kr: '2월' },
  { month: 3, en: 'MAR', kr: '3월' },
  { month: 4, en: 'APR', kr: '4월' },
  { month: 5, en: 'MAY', kr: '5월' },
  { month: 6, en: 'JUN', kr: '6월' },
  { month: 7, en: 'JUL', kr: '7월' },
  { month: 8, en: 'AUG', kr: '8월' },
  { month: 9, en: 'SEP', kr: '9월' },
  { month: 10, en: 'OCT', kr: '10월' },
  { month: 11, en: 'NOV', kr: '11월' },
  { month: 12, en: 'DEC', kr: '12월' },
] as const;
