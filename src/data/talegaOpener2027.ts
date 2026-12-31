import type { TeamId } from '../types/api';

export const TALEGA_OPENER_META = {
  tournamentId: 't1-talega',
  courseName: 'Talega Golf Club',
  address: '990 Avenida Talega, San Clemente, CA 92673',
  googleMapsUrl:
    'https://www.google.com/maps/dir/?api=1&destination=Talega+Golf+Club+990+Avenida+Talega+San+Clemente+CA+92673',
  dateEn: 'Saturday, January 16, 2027',
  dateKr: '2027년 1월 16일 (토)',
  checkInTime: '10:00 AM',
  firstTeeTime: '10:40 AM',
  greenFee: '$139',
  venmoUrl: 'https://venmo.com/code?user_id=2412106473275392006&created=1798584558',
  par: 72,
  yardage: '6,951 yds',
  scoringRuleEn: 'Winning team is determined by combining each team’s Top 4 Net scores.',
  scoringRuleShortEn: 'Top 4 Net Scores Combined Decide the Winning Team',
} as const;

/**
 * Confirmed 28-player roster for the 2027 January Talega Season Opener (7 Foursomes).
 * White Tigers (6) · Blue Dragons (8) · Red Phoenix (6) · Black Tortoises (8)
 */
export const TALEGA_OPENER_ROSTER_BY_TEAM: Record<TeamId, string[]> = {
  'white-tigers': [
    'jonathan-cho',
    'albert-kim',
    'john-chun',
    'michael-choi',
    'michael-tae',
    'jeeseong-chung',
  ],
  'blue-dragons': [
    'dj-deukjae-oh',
    'jehyung-kim',
    'jimmy-choi',
    'nathan-yun',
    'steve-yang',
    'won-pyo-hong',
    'wongu-kim',
    'dylan-kwon',
  ],
  'red-phoenix': [
    'eric-lee',
    'ej-jeon',
    'hyun-kyu-lim',
    'john-kim',
    'john-park',
    'richard-kuk',
  ],
  'black-tortoises': [
    'ilam-park',
    'dustin-yongwoo-lee',
    'jay-kim',
    'paul-kim',
    'philip-ahn',
    'sungjin-song',
    'sungjin-lee',
    'chongho-choi',
  ],
};

export const TALEGA_OPENER_TEAM_ORDER: TeamId[] = [
  'white-tigers',
  'blue-dragons',
  'red-phoenix',
  'black-tortoises',
];

export const TALEGA_OPENER_MEMBER_IDS: string[] = TALEGA_OPENER_TEAM_ORDER.flatMap(
  (tid) => TALEGA_OPENER_ROSTER_BY_TEAM[tid],
);

/**
 * Members who have completed the $139 Green Fee payment via Venmo.
 */
export const TALEGA_OPENER_GREEN_FEE_PAID_IDS = new Set<string>([
  'john-chun',
  'albert-kim',
  'jonathan-cho',
  'jeeseong-chung',
  'jehyung-kim',
  'richard-kuk',
  'wongu-kim',
  'chongho-choi',
  'paul-kim',
  'ilam-park',
  'sungjin-lee',
]);
