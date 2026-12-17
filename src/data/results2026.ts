export interface ScoreRow2026 {
  teeTime: string;
  player: string;
  grossScore: number; // Over/under par (e.g., +3, +7)
  hcpIndex: number | null; // null = NH
  courseHcp: number | null; // null = NH
  netScore: number | null; // null = NH
  award?: 'net1' | 'net2' | 'gross1';
  star?: boolean;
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
  awards: {
    net1: { player: string; scoreLabel: string };
    net2?: { player: string; scoreLabel: string };
    gross1: { player: string; scoreLabel: string };
  };
  scores: ScoreRow2026[];
}

export const RESULTS_2026: MonthlyResult2026[] = [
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
      net1: { player: 'Richard Kuk', scoreLabel: 'Net -2.5 (Gross +7)' },
      net2: { player: 'Jonathan Cho', scoreLabel: 'Net -2.2 (Gross +7)' },
      gross1: { player: 'Patrick Kim', scoreLabel: 'Gross +3 (Net +1.1)' },
    },
    scores: [
      { teeTime: '8:40', player: 'Kyle NamKoong', grossScore: 5, hcpIndex: 2.4, courseHcp: 2.8, netScore: 2.2 },
      { teeTime: '8:40', player: 'John Kim', grossScore: 12, hcpIndex: 7.3, courseHcp: 8.4, netScore: 3.6 },
      { teeTime: '8:40', player: 'Sangwon Lee', grossScore: 15, hcpIndex: 8.5, courseHcp: 9.8, netScore: 5.2 },
      { teeTime: '8:40', player: 'JongHo Choi', grossScore: 18, hcpIndex: 10.3, courseHcp: 11.9, netScore: 6.1 },

      { teeTime: '8:50', player: 'Steve Yang', grossScore: 14, hcpIndex: 1.9, courseHcp: 2.2, netScore: 11.8 },
      { teeTime: '8:50', player: 'SungJin Song', grossScore: 14, hcpIndex: 6.8, courseHcp: 7.8, netScore: 6.2 },
      { teeTime: '8:50', player: 'Jay Kim', grossScore: 21, hcpIndex: 13.1, courseHcp: 15.2, netScore: 5.8, star: true },
      { teeTime: '8:50', player: 'Kiho Choi', grossScore: 18, hcpIndex: 13.2, courseHcp: 15.2, netScore: 2.8 },

      { teeTime: '9:00', player: 'JJ Kang', grossScore: 10, hcpIndex: 1.8, courseHcp: 2.1, netScore: 7.9 },
      { teeTime: '9:00', player: 'Albert Kim', grossScore: 9, hcpIndex: 5.2, courseHcp: 6.0, netScore: 3.0 },
      { teeTime: '9:00', player: 'Michael', grossScore: 21, hcpIndex: null, courseHcp: null, netScore: null },
      { teeTime: '9:00', player: 'Jonathan Cho', grossScore: 7, hcpIndex: 8.0, courseHcp: 9.2, netScore: -2.2, award: 'net2' },

      { teeTime: '9:10', player: 'KunHee Han', grossScore: 19, hcpIndex: 3.9, courseHcp: 4.5, netScore: 14.5 },
      { teeTime: '9:10', player: 'SungJin Lee', grossScore: 13, hcpIndex: 9.0, courseHcp: 10.4, netScore: 2.6 },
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
