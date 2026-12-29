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
  par: 72,
  yardage: '6,951 yds',
  totalGroups: 7,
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
    'kiho-choi',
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
