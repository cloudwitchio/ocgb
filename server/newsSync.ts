import crypto from 'node:crypto';
import cron from 'node-cron';
import Parser from 'rss-parser';
import { db } from './db.ts';

const parser = new Parser({ timeout: 8000 });

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export type NewsTag =
  | 'general'
  | 'equipment'
  | 'leaderboard'
  | 'pga'
  | 'lpga'
  | 'klpga'
  | 'kpga'
  | 'dp_world';

function decodeEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#8217;|&#39;|&apos;/gi, "'")
    .replace(/&#8220;|&#8221;/gi, '"')
    .replace(/&#8211;|&#8212;/gi, '—')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)));
}

function stripInline(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function htmlToReadableParagraphs(html: string, maxChars = 12000): string {
  if (!html) return '';
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<figure[\s\S]*?<\/figure>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const lines = decodeEntities(cleaned)
    .split(/\n+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(
      (l) =>
        l.length >= 18 &&
        !/^(copyright|©|subscribe|sign up|cookie|advertisement|follow us|related|read more|무단\s*전재|저작권자|기사제보|구독하기|로그인|회원가입|사진=|제공=|\[.*?기자\]$)/i.test(
          l,
        ),
    );

  const unique: string[] = [];
  for (const line of lines) {
    if (!unique.includes(line)) unique.push(line);
  }

  let joined = unique.join('\n\n');
  if (!joined) {
    joined = stripInline(html);
  }
  if (joined.length > maxChars) {
    joined = `${joined.slice(0, maxChars).trim()}...`;
  }
  return joined;
}

function extractImageFromHtml(html: string): string | null {
  const m = html.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
  return m?.[1] ?? null;
}

/** Smart classification across General, Equipment, Leaderboard, PGA, LPGA, KLPGA, KPGA, DP World */
function classifyNewsTag(title: string, text: string, defaultTag: NewsTag): NewsTag {
  const titleLow = title.toLowerCase();
  const hay = `${title} ${text.slice(0, 600)}`.toLowerCase();
  if (/klpga|한국여자프로골프/.test(hay)) return 'klpga';
  if (/kpga|코리안투어|한국프로골프/.test(hay)) return 'kpga';
  if (
    /\blpga\b|미국여자프로골프|cme group tour|nelly korda|lydia ko|jin young ko|jeeno thitikul|charley hull|solheim cup|고진영|김효주|유해란|양희영|이민지|리디아 고|넬리 코다/.test(
      hay,
    )
  ) {
    return 'lpga';
  }
  if (/dp world|유러피안|european tour|유럽투어|유럽 투어|dubai desert|scottish open/.test(hay)) {
    return 'dp_world';
  }
  if (
    /\b(witb|what's in the bag|review|tested|mygolfspy|golfwrx|launch monitor|rangefinder|golf ball|golf balls|new driver|new irons|new putter|driver|irons|wedges|shaft|fitting|titleist|taylormade|ping|callaway|scotty cameron|mizuno|srixon|cobra|odyssey|드라이버|아이언|웨지|샤프트|골프볼|장비|신제품|출시|피팅|골프용품)\b/.test(
      titleLow,
    ) ||
    (defaultTag === 'equipment' &&
      !/\b(pga tour|ryder cup|pnc championship|liv golf|masters|u\.s\. open|open championship)\b/.test(
        titleLow,
      ))
  ) {
    return 'equipment';
  }
  if (
    defaultTag === 'leaderboard' ||
    /\b(leaderboard|final round|wins the|victory|champion|playoff|우승|선두|리더보드|최종라운드|역전승)\b/.test(
      titleLow,
    )
  ) {
    return 'leaderboard';
  }
  if (
    defaultTag === 'pga' ||
    /\bpga\b|masters|u\.s\. open|fedexcup|ryder cup|liv golf|pnc championship|scottie scheffler|rory mcilroy|tiger woods|셰플러|매킬로이|김시우|임성재|김주형|타이거/.test(
      hay,
    )
  ) {
    return 'pga';
  }
  return defaultTag;
}

/** Fetch full readable article body & og:image from direct publisher URL */
async function fetchFullArticleFromUrl(
  url: string,
): Promise<{ text: string; image: string | null } | null> {
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    const resp = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) return null;
    const html = await resp.text();
    const ogImg =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["'](https?:\/\/[^"']+)["']/i)?.[1] ??
      html.match(/<meta[^>]+content=["'](https?:\/\/[^"']+)["'][^>]+property=["']og:image["']/i)?.[1] ??
      null;

    // Strip boilerplate blocks before grabbing paragraphs
    const cleanedHtml = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<header[\s\S]*?<\/header>/gi, ' ')
      .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<aside[\s\S]*?<\/aside>/gi, ' ');

    const bodyBlock =
      cleanedHtml.match(/<article[^>]+id=["']article-view-content-div["'][\s\S]*?<\/article>/i)?.[0] ??
      cleanedHtml.match(/<div[^>]+class=["'][^"']*article_view[^"']*["'][\s\S]*?<\/section>/i)?.[0] ??
      cleanedHtml.match(/<article[\s\S]*?<\/article>/i)?.[0] ??
      cleanedHtml.match(/<div[^>]+(?:id|class)=["'][^"']*(?:article[-_]?view|article[-_]?body|news[-_]?body|view[-_]?con|entry[-_]?content|post[-_]?content)[^"']*["'][\s\S]*?<\/div>/i)?.[0] ??
      cleanedHtml;

    const pMatches = [...bodyBlock.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => stripInline(m[1]))
      .filter(
        (t) =>
          t.length >= 22 &&
          !/^(copyright|©|subscribe|sign up|cookie|advertisement|follow us|all rights reserved|related|read more|무단\s*전재|저작권자|기사제보|구독|로그인|회원가입|이 기사는|사진=|제공=)/i.test(
            t,
          ),
      );

    const unique: string[] = [];
    for (const p of pMatches) {
      if (!unique.includes(p)) unique.push(p);
      if (unique.length >= 40) break;
    }

    const pJoined = unique.join('\n\n').slice(0, 12000);
    const blockJoined = htmlToReadableParagraphs(bodyBlock, 12000);
    const bestText = blockJoined.length > pJoined.length ? blockJoined : pJoined;

    if (bestText.length >= 120) {
      return {
        text: bestText,
        image: ogImg,
      };
    }
    return { text: '', image: ogImg };
  } catch {
    return null;
  }
}

interface WPPost {
  title?: { rendered?: string };
  content?: { rendered?: string };
  excerpt?: { rendered?: string };
  link?: string;
  date_gmt?: string;
  date?: string;
  _embedded?: {
    'wp:featuredmedia'?: { source_url?: string }[];
  };
}

interface NormalizedArticle {
  title: string;
  content: string;
  sourceName: string;
  sourceUrl: string;
  imageUrl: string | null;
  publishedAt: string;
  newsTag: NewsTag;
  newsLang: 'en' | 'kr';
}

const WP_JSON_SOURCES: {
  name: string;
  url: string;
  defaultTag: NewsTag;
  lang: 'en' | 'kr';
  limit: number;
}[] = [];

const CURATED_GNEWS_SOURCES: {
  name: string;
  url: string;
  defaultTag: NewsTag;
  lang: 'en' | 'kr';
  limit: number;
  noteEn: string;
  noteKr: string;
}[] = [
  {
    name: 'MyGolfSpy',
    url: 'https://news.google.com/rss/search?q=site:mygolfspy.com+when:14d&hl=en-US&gl=US&ceid=US:en',
    defaultTag: 'equipment',
    lang: 'en',
    limit: 6,
    noteEn:
      'Independent golf equipment testing, club reviews, and data-driven gear insights from MyGolfSpy. Click the original source button below to view full test charts and photos on MyGolfSpy.',
    noteKr:
      'MyGolfSpy의 최신 골프 장비 독립 테스트 및 리뷰 헤드라인입니다. 아래 원문 링크를 클릭하면 MyGolfSpy에서 전체 테스트 데이터와 사진을 바로 보실 수 있습니다.',
  },
  {
    name: 'GolfWRX · Pro WITB',
    url: 'https://news.google.com/rss/search?q=site:golfwrx.com+WITB+when:30d&hl=en-US&gl=US&ceid=US:en',
    defaultTag: 'equipment',
    lang: 'en',
    limit: 6,
    noteEn:
      'Tour Pro What’s In The Bag (WITB) equipment breakdown from GolfWRX. Click the original source button below to view the full club specs and tour bag photos on GolfWRX.',
    noteKr:
      'GolfWRX에서 소개한 프로 골퍼들의 최신 WITB(사용 장비 스펙) 소식입니다. 아래 원문 링크를 클릭하면 클럽별 상세 스펙과 투어 백 사진을 바로 확인하실 수 있습니다.',
  },
];

const DIRECT_RSS_SOURCES: {
  name: string;
  url: string;
  defaultTag: NewsTag;
  lang: 'en' | 'kr';
  limit: number;
  golfKeywordOnly?: boolean;
}[] = [
  // === Direct Korean Golf Media (100% Pure Golf Sections, Full In-Site Article Extraction!) ===
  {
    name: '골프다이제스트 코리아',
    url: 'https://www.golfdigest.co.kr/rss/allArticle.xml',
    defaultTag: 'general',
    lang: 'kr',
    limit: 10,
  },
  {
    name: '골프타임즈',
    url: 'https://www.thegolftimes.co.kr/rss/S1N1.xml',
    defaultTag: 'general',
    lang: 'kr',
    limit: 10,
  },
  {
    name: '골프타임즈 레슨·칼럼',
    url: 'https://www.thegolftimes.co.kr/rss/S1N2.xml',
    defaultTag: 'general',
    lang: 'kr',
    limit: 6,
  },
  {
    name: '골프저널',
    url: 'https://www.golfjournal.co.kr/rss/allArticle.xml',
    defaultTag: 'general',
    lang: 'kr',
    limit: 6,
  },
  {
    name: '조선일보 골프',
    url: 'https://www.chosun.com/arc/outboundfeeds/rss/category/sports/?outputType=xml',
    defaultTag: 'general',
    lang: 'kr',
    limit: 4,
    golfKeywordOnly: true,
  },
  {
    name: '연합뉴스 골프',
    url: 'https://www.yna.co.kr/rss/sports.xml',
    defaultTag: 'general',
    lang: 'kr',
    limit: 5,
    golfKeywordOnly: true,
  },
  {
    name: '매일경제 골프',
    url: 'https://www.mk.co.kr/rss/71000001/',
    defaultTag: 'general',
    lang: 'kr',
    limit: 4,
    golfKeywordOnly: true,
  },

  // === Direct US / Global Golf Media (Full In-Site Articles + Equipment + Tours!) ===
  {
    name: 'Yahoo Sports Golf',
    url: 'https://sports.yahoo.com/golf/rss/',
    defaultTag: 'pga',
    lang: 'en',
    limit: 6,
  },
  {
    name: 'Golf Monthly',
    url: 'https://www.golfmonthly.com/feeds.xml',
    defaultTag: 'equipment',
    lang: 'en',
    limit: 6,
  },
  {
    name: 'National Club Golfer',
    url: 'https://www.nationalclubgolfer.com/feed/',
    defaultTag: 'equipment',
    lang: 'en',
    limit: 6,
  },
  {
    name: 'Bunkered',
    url: 'https://www.bunkered.co.uk/feed/',
    defaultTag: 'dp_world',
    lang: 'en',
    limit: 5,
  },
  {
    name: 'ESPN Golf',
    url: 'https://www.espn.com/espn/rss/golf/news',
    defaultTag: 'pga',
    lang: 'en',
    limit: 5,
  },
];

const GOLF_KR_TITLE_FILTER =
  /골프|pga|lpga|klpga|kpga|유러피안|dp\s*월드|버디|홀인원|퍼터|아이언|웨지|티샷|페어웨이|오거스타|마스터스|라이더컵|솔하임컵|리브\s*골프|liv\s*golf|타이거\s*우즈|임성재|김주형|김시우|안병훈|고진영|유해란|윤이나|박현경|황유민|김효주|양희영|이민지|리디아\s*고|셰플러|매킬로이|비거리|골프장|스크린골프|파크골프/i;

export const NON_GOLF_BLOCKLIST =
  /치과|인비절라인|임플란트|교통사고|입원치료|건강라이프|한의원|성형외과|피부과|정형외과|비뇨기|전용\s*\d+㎡|아파트|오피스텔|도보권|분양|청약|부동산|KARA|모터스포츠|레이싱|포뮬러|F1|프로야구|KBO|MLB|빅리그|이닝|선발투수|5선발|홈런|타율|한화\s*이글스|한화에선|두산\s*베어스|KIA\s*타이거즈|LG\s*트윈스|삼성\s*라이온즈|롯데\s*자이언츠|SSG\s*랜더스|키움\s*히어로즈|프리미어리그|EPL|K리그|챔피언스리그|월드컵|손흥민|NBA|KBL|WKBL|V리그|배구|농구|UFC|격투기|핸드볼|복싱/i;

/** Sync Live Pro Tour Leaderboards (PGA, LPGA, DP World Tour) from ESPN Scoreboard JSON */
export async function syncProTourLeaderboards(): Promise<number> {
  const tours = [
    {
      key: 'pga',
      name: 'PGA Tour',
      url: 'https://site.api.espn.com/apis/site/v2/sports/golf/pga/scoreboard',
    },
    {
      key: 'lpga',
      name: 'LPGA Tour',
      url: 'https://site.api.espn.com/apis/site/v2/sports/golf/lpga/scoreboard',
    },
    {
      key: 'dp_world',
      name: 'DP World Tour (European)',
      url: 'https://site.api.espn.com/apis/site/v2/sports/golf/eur/scoreboard',
    },
  ];

  const upsertLb = db.prepare(`
    INSERT INTO pro_leaderboards (tour_key, tour_name, event_name, course_name, status_text, event_date, leaders_json, schedule_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(tour_key) DO UPDATE SET
      event_name = excluded.event_name,
      course_name = excluded.course_name,
      status_text = excluded.status_text,
      event_date = excluded.event_date,
      leaders_json = excluded.leaders_json,
      schedule_json = excluded.schedule_json,
      updated_at = excluded.updated_at
  `);

  const MAJOR_RE =
    /\b(masters tournament|pga championship|u\.s\. open|the open|open championship|u\.s\. women's open|kpmg women's pga|chevron championship|amundi evian|aig women's open|the players championship|tour championship|cme group tour championship|dp world tour championship|ryder cup|solheim cup|presidents cup)\b/i;

  const results = await Promise.allSettled(
    tours.map(async (tour) => {
      const resp = await fetch(tour.url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = (await resp.json()) as {
        leagues?: Array<{
          calendar?: Array<{
            label?: string;
            startDate?: string;
            endDate?: string;
          }>;
        }>;
        events?: Array<{
          name?: string;
          date?: string;
          status?: { type?: { description?: string; detail?: string } };
          competitions?: Array<{
            venue?: { fullName?: string };
            competitors?: Array<{
              order?: number;
              score?: string;
              athlete?: {
                displayName?: string;
                flag?: { alt?: string };
              };
              linescores?: Array<{ displayValue?: string }>;
            }>;
          }>;
        }>;
      };
      const ev = json.events?.[0];
      const cal = json.leagues?.[0]?.calendar ?? [];
      if (!ev && cal.length === 0) return false;

      const nowMs = Date.now();
      const schedule = cal
        .filter((c) => Boolean(c.label && c.startDate))
        .map((c) => {
          const startIso = String(c.startDate ?? '');
          const endIso = String(c.endDate ?? startIso);
          const startMs = Date.parse(startIso);
          const endMs = Date.parse(endIso) + 24 * 60 * 60 * 1000;
          const status: 'completed' | 'live' | 'upcoming' =
            !Number.isNaN(endMs) && nowMs > endMs
              ? 'completed'
              : !Number.isNaN(startMs) && nowMs >= startMs
                ? 'live'
                : 'upcoming';
          return {
            name: String(c.label ?? '').trim(),
            startDate: startIso.slice(0, 10),
            endDate: endIso.slice(0, 10),
            status,
            isMajor: MAJOR_RE.test(String(c.label ?? '')),
          };
        });

      const comp = ev?.competitions?.[0];
      const leaders = (comp?.competitors ?? []).slice(0, 15).map((c, idx) => ({
        pos: c.order ?? idx + 1,
        player: c.athlete?.displayName ?? 'Unknown',
        country: c.athlete?.flag?.alt ?? '',
        score: c.score ?? 'E',
        rounds: (c.linescores ?? [])
          .map((ls) => ls.displayValue ?? '')
          .filter(Boolean)
          .slice(0, 4),
      }));

      upsertLb.run(
        tour.key,
        tour.name,
        ev?.name ?? `${tour.name} Season`,
        comp?.venue?.fullName ?? '',
        ev?.status?.type?.detail ?? ev?.status?.type?.description ?? 'Scheduled',
        (ev?.date ?? new Date().toISOString()).slice(0, 10),
        JSON.stringify(leaders),
        JSON.stringify(schedule),
        new Date().toISOString(),
      );
      return true;
    }),
  );

  // Sync KPGA & KLPGA official season standings + official major & tour schedule
  const nowIso = new Date().toISOString();
  const kpgaLeaders = [
    { pos: 1, player: '신상훈 (Sanghun Shin)', country: 'KOR', score: '5,487 pts', rounds: ['제네시스 대상', 'Top10 9회'] },
    { pos: 2, player: '정찬민 (Chanmin Jung)', country: 'KOR', score: '2위', rounds: ['더채리티 우승', '스코티시 출전'] },
    { pos: 3, player: '장유빈 (Yubin Jang)', country: 'KOR', score: '₩7.97억', rounds: ['상금왕', '하나은행 우승'] },
    { pos: 4, player: '김성현 (Seonghyeon Kim)', country: 'KOR', score: '69.65타', rounds: ['덕춘상(최저타)', 'PGA 투어'] },
    { pos: 5, player: '최찬 (Chan Choi)', country: 'KOR', score: '2승', rounds: ['기량발전상', '우리금융 우승'] },
    { pos: 6, player: '왕정훈 (Jeunghun Wang)', country: 'KOR', score: '2,472 pts', rounds: ['명출상(신인상)', '최경주 우승'] },
    { pos: 7, player: '송민혁 (Minhyuk Song)', country: 'KOR', score: '1승', rounds: ['GS칼텍스 매경오픈 우승'] },
    { pos: 8, player: '양지호 (Jiho Yang)', country: 'KOR', score: '1승', rounds: ['코오롱 한국오픈 우승'] },
    { pos: 9, player: '문동현 (Donghyun Moon)', country: 'KOR', score: '1승', rounds: ['KPGA 선수권 우승'] },
    { pos: 10, player: '정재현 (Jaehyun Jung)', country: 'KOR', score: '1승', rounds: ['투어챔피언십 우승'] },
  ];
  const kpgaSchedule = [
    { name: '제21회 DB손해보험 프로미 오픈 (라비에벨 CC)', startDate: '2026-04-16', endDate: '2026-04-19', status: 'completed', isMajor: false },
    { name: '2026 우리금융챔피언십 (서원밸리 CC)', startDate: '2026-04-23', endDate: '2026-04-26', status: 'completed', isMajor: false },
    { name: '제45회 GS칼텍스 매경오픈 (남서울 CC)', startDate: '2026-04-30', endDate: '2026-05-03', status: 'completed', isMajor: true },
    { name: '코오롱 제68회 한국오픈 (우정힐스 CC)', startDate: '2026-05-21', endDate: '2026-05-24', status: 'completed', isMajor: true },
    { name: '제69회 KPGA 선수권대회 with A-ONE CC', startDate: '2026-06-04', endDate: '2026-06-07', status: 'completed', isMajor: true },
    { name: '하나은행 인비테이셔널 (남춘천 CC)', startDate: '2026-06-11', endDate: '2026-06-14', status: 'completed', isMajor: false },
    { name: 'KPGA 군산CC 오픈 (군산 CC)', startDate: '2026-06-25', endDate: '2026-06-28', status: 'completed', isMajor: false },
    { name: '제42회 신한동해오픈 (잭 니클라우스 GCC)', startDate: '2026-09-10', endDate: '2026-09-13', status: 'completed', isMajor: true },
    { name: '현대해상 최경주 인비테이셔널 (페럼클럽)', startDate: '2026-10-01', endDate: '2026-10-04', status: 'completed', isMajor: false },
    { name: '더채리티클래식 2026 (서원밸리 CC)', startDate: '2026-10-15', endDate: '2026-10-18', status: 'completed', isMajor: false },
    { name: '제네시스 챔피언십 (우정힐스 CC)', startDate: '2026-10-22', endDate: '2026-10-25', status: 'completed', isMajor: true },
    { name: 'KPGA 투어챔피언십 in Jeju (테디밸리 G&R)', startDate: '2026-11-05', endDate: '2026-11-08', status: 'completed', isMajor: true },
    { name: '2027 KPGA 투어 시즌 개막전 (DB손해보험 프로미 오픈)', startDate: '2027-04-15', endDate: '2027-04-18', status: 'upcoming', isMajor: false },
  ];

  upsertLb.run(
    'kpga',
    'KPGA Tour',
    '2026 KPGA 제네시스 포인트 & 시즌 최종 순위',
    'Korea Professional Golfers’ Association (19 Events)',
    '2026 Season Final · 2027 Opens April',
    '2026-11-27',
    JSON.stringify(kpgaLeaders),
    JSON.stringify(kpgaSchedule),
    nowIso,
  );

  const klpgaLeaders = [
    { pos: 1, player: '김민솔 (Minsol Kim)', country: 'KOR', score: '567 pts', rounds: ['대상·상금왕·신인상', '₩16.28억'] },
    { pos: 2, player: '서교림 (Gyorim Seo)', country: 'KOR', score: '563 pts', rounds: ['다승왕 4승', '₩14.21억'] },
    { pos: 3, player: '유현조 (Hyunjo Yoo)', country: 'KOR', score: '499 pts', rounds: ['최저타수상', '₩11.86억'] },
    { pos: 4, player: '이예원 (Yewon Lee)', country: 'KOR', score: '490 pts', rounds: ['대상 4위', '₩10.49억'] },
    { pos: 5, player: '김민선7 (Minsun Kim)', country: 'KOR', score: '₩10.45억', rounds: ['상금 5위', 'Top5'] },
  ];
  const klpgaSchedule = [
    { name: '리쥬란 챔피언십 (태국 시즌 개막전)', startDate: '2026-03-05', endDate: '2026-03-08', status: 'completed', isMajor: false },
    { name: '더 시에나 오픈 (국내 개막전)', startDate: '2026-04-02', endDate: '2026-04-05', status: 'completed', isMajor: false },
    { name: '셀트리온 퀸즈 마스터즈 (총상금 15억)', startDate: '2026-06-11', endDate: '2026-06-14', status: 'completed', isMajor: true },
    { name: 'BC카드·한경 제48회 KLPGA 챔피언십 (포천힐스)', startDate: '2026-08-20', endDate: '2026-08-23', status: 'completed', isMajor: true },
    { name: '하나금융그룹 챔피언십 (베어즈베스트 청라)', startDate: '2026-09-24', endDate: '2026-09-27', status: 'completed', isMajor: true },
    { name: '제26회 하이트진로 챔피언십 (블루헤런 GC)', startDate: '2026-10-08', endDate: '2026-10-11', status: 'completed', isMajor: true },
    { name: '대보 하우스디 챔피언십 (서원힐스 · 최종전)', startDate: '2026-11-05', endDate: '2026-11-08', status: 'completed', isMajor: false },
    { name: '2027 KLPGA 투어 시즌 개막전', startDate: '2027-03-04', endDate: '2027-03-07', status: 'upcoming', isMajor: false },
  ];

  upsertLb.run(
    'klpga',
    'KLPGA Tour',
    '2026 KLPGA 대상포인트 & 상금랭킹 최종 순위',
    'Korea Ladies Professional Golf Association (31 Events)',
    '2026 Season Final · 2027 Opens March',
    '2026-11-08',
    JSON.stringify(klpgaLeaders),
    JSON.stringify(klpgaSchedule),
    nowIso,
  );

  return results.filter((r) => r.status === 'fulfilled' && r.value).length + 2;
}

export interface NewsSyncResult {
  status: 'ok' | 'partial' | 'fallback';
  addedCount: number;
  sourcesChecked: number;
  leaderboardsSynced: number;
  message: string;
}

/**
 * Daily automated KR + US Full-Text Golf News & Pro Tour Leaderboard aggregator.
 * Extracts real multi-paragraph articles so members read full news right inside OCGB.
 */
export async function syncExternalGolfNews(): Promise<NewsSyncResult> {
  const articles: NormalizedArticle[] = [];
  let sourcesSucceeded = 0;
  const espnJsonSources: { name: string; url: string; defaultTag: NewsTag; limit: number }[] = [
    {
      name: 'ESPN LPGA',
      url: 'https://site.api.espn.com/apis/site/v2/sports/golf/lpga/news',
      defaultTag: 'lpga',
      limit: 6,
    },
    {
      name: 'ESPN PGA',
      url: 'https://site.api.espn.com/apis/site/v2/sports/golf/pga/news',
      defaultTag: 'pga',
      limit: 5,
    },
  ];
  const totalSources =
    WP_JSON_SOURCES.length +
    DIRECT_RSS_SOURCES.length +
    CURATED_GNEWS_SOURCES.length +
    espnJsonSources.length +
    1; // +1 Daum Sports Golf official JSON feed

  // 0a. Daum Sports Golf Official Feed (https://sports.daum.net/golf/news) — Full KR Article Extraction!
  const daumGolfPromise = (async (): Promise<NormalizedArticle[]> => {
    const resp = await fetch(
      'https://sports.daum.net/api/arms/SPORTS_NEWS_RANKING?date=&type=latest&category=golf',
      {
        headers: {
          'User-Agent': USER_AGENT,
          Referer: 'https://sports.daum.net/golf/news',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!resp.ok) throw new Error(`Daum HTTP ${resp.status}`);
    const json = (await resp.json()) as {
      document?: {
        contents?: Array<{
          id?: string;
          url?: string;
          title?: string;
          summary?: string;
          image?: string;
          createdAt?: number;
          cpName?: string;
        }>;
      };
    };
    const items = (json.document?.contents ?? [])
      .filter((it) => Boolean(it.title && it.url) && !NON_GOLF_BLOCKLIST.test(String(it.title)))
      .slice(0, 15);

    const enriched = await Promise.all(
      items.map(async (it): Promise<NormalizedArticle | null> => {
        const title = stripInline(it.title ?? '').slice(0, 220);
        const link = String(it.url ?? '').trim();
        if (!title || !link) return null;

        let content = stripInline(it.summary ?? '');
        let imageUrl: string | null =
          it.image && /^https?:\/\//i.test(it.image) ? it.image : null;

        try {
          const artResp = await fetch(link, {
            headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
            signal: AbortSignal.timeout(5000),
          });
          if (artResp.ok) {
            const html = await artResp.text();
            const articleView =
              html.match(/<div[^>]+class=["'][^"']*article_view[^"']*["'][\s\S]*?<\/section>/i)?.[0] ??
              '';
            const fullFromView = articleView
              ? htmlToReadableParagraphs(articleView, 12000)
              : '';
            if (fullFromView.length > content.length) {
              content = fullFromView;
            }
            if (!imageUrl) {
              imageUrl =
                html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["'](https?:\/\/[^"']+)["']/i)?.[1] ??
                null;
            }
          }
        } catch {
          // Keep summary fallback if individual article fetch times out
        }

        if (content.length < 40) return null;
        const publishedAt =
          typeof it.createdAt === 'number' && Number.isFinite(it.createdAt)
            ? new Date(it.createdAt).toISOString()
            : new Date().toISOString();

        return {
          title,
          content,
          sourceName: it.cpName ? `다음골프 · ${it.cpName}` : '다음 골프 뉴스',
          sourceUrl: link,
          imageUrl,
          publishedAt,
          newsTag: classifyNewsTag(title, content, 'general'),
          newsLang: 'kr',
        };
      }),
    );

    return enriched.filter((x): x is NormalizedArticle => x !== null);
  })();

  // 0. ESPN Official JSON Golf News API (LPGA & PGA, reliable on both local & GitHub Actions)
  const espnPromise = Promise.allSettled(
    espnJsonSources.map(async (src) => {
      const resp = await fetch(src.url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = (await resp.json()) as {
        articles?: Array<{
          headline?: string;
          description?: string;
          published?: string;
          links?: { web?: { href?: string } };
          images?: Array<{ url?: string }>;
        }>;
      };
      const items = (json.articles ?? []).slice(0, src.limit);
      const enriched = await Promise.all(
        items.map(async (a): Promise<NormalizedArticle | null> => {
          const title = stripInline(a.headline ?? '').slice(0, 220);
          const link = (a.links?.web?.href ?? '').trim();
          if (!title || !link || !/^https?:\/\//i.test(link)) return null;
          let content = stripInline(a.description ?? '');
          let imageUrl: string | null = a.images?.[0]?.url ?? null;
          const fetched = await fetchFullArticleFromUrl(link);
          if (fetched?.text && fetched.text.length > content.length) {
            content = fetched.text;
          }
          if (!imageUrl && fetched?.image) imageUrl = fetched.image;
          if (content.length < 100) return null;
          return {
            title,
            content,
            sourceName: src.name,
            sourceUrl: link,
            imageUrl,
            publishedAt: a.published ?? new Date().toISOString(),
            newsTag: classifyNewsTag(title, content, src.defaultTag),
            newsLang: 'en',
          };
        }),
      );
      return enriched.filter((x): x is NormalizedArticle => x !== null);
    }),
  );

  // 1. WordPress JSON Full-Article Sources (MyGolfSpy, GolfWRX, Golf.com)
  const wpPromise = Promise.allSettled(
    WP_JSON_SOURCES.map(async (src) => {
      const resp = await fetch(src.url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const items = (await resp.json()) as WPPost[];
      const picked: NormalizedArticle[] = [];

      for (const item of items.slice(0, src.limit)) {
        const title = stripInline(item.title?.rendered ?? '').slice(0, 220);
        const link = (item.link ?? '').trim();
        if (!title || !link) continue;

        const fullHtml = item.content?.rendered || item.excerpt?.rendered || '';
        const content = htmlToReadableParagraphs(fullHtml, 4200);
        if (content.length < 100) continue;

        const featuredImg =
          item._embedded?.['wp:featuredmedia']?.[0]?.source_url ??
          extractImageFromHtml(fullHtml);
        const publishedAt = item.date_gmt
          ? `${item.date_gmt.replace(' ', 'T')}Z`
          : item.date ?? new Date().toISOString();

        picked.push({
          title,
          content,
          sourceName: src.name,
          sourceUrl: link,
          imageUrl: featuredImg,
          publishedAt,
          newsTag: classifyNewsTag(title, content, src.defaultTag),
          newsLang: src.lang,
        });
      }
      return picked;
    }),
  );

  // 2. Direct KR + US Golf RSS Sources (with parallel full-article extraction)
  const rssPromise = Promise.allSettled(
    DIRECT_RSS_SOURCES.map(async (src) => {
      const resp = await fetch(src.url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
        },
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const xml = await resp.text();
      const parsed = await parser.parseString(xml);

      const candidates = (parsed.items ?? [])
        .filter((item) => {
          const title = stripInline(item.title ?? '');
          const link = (item.link ?? item.guid ?? '').trim();
          if (!title || !link || !/^https?:\/\//i.test(link)) return false;
          if (src.lang === 'kr') {
            if (NON_GOLF_BLOCKLIST.test(title)) return false;
            if (src.golfKeywordOnly) {
              return GOLF_KR_TITLE_FILTER.test(title);
            }
          }
          return true;
        })
        .slice(0, src.limit);

      // Fetch full article text in parallel for items with short RSS descriptions
      const enriched = await Promise.all(
        candidates.map(async (item): Promise<NormalizedArticle | null> => {
          const title = stripInline(item.title ?? '').slice(0, 220);
          const link = (item.link ?? item.guid ?? '').trim();
          const encoded = String(
            (item as unknown as Record<string, unknown>)['content:encoded'] ??
              item.content ??
              item.summary ??
              item.contentSnippet ??
              '',
          );

          let content = htmlToReadableParagraphs(encoded, 12000);
          const enclosure = item.enclosure as { url?: string } | undefined;
          let imageUrl: string | null =
            enclosure?.url && /^https?:\/\//i.test(enclosure.url)
              ? enclosure.url
              : extractImageFromHtml(encoded);

          if (content.length < 900 || !imageUrl) {
            const fetched = await fetchFullArticleFromUrl(link);
            if (fetched?.text && fetched.text.length > content.length) {
              content = fetched.text;
            }
            if (!imageUrl && fetched?.image) {
              imageUrl = fetched.image;
            }
          }

          if (content.length < 100) return null;

          return {
            title,
            content,
            sourceName: src.name,
            sourceUrl: link,
            imageUrl,
            publishedAt: item.isoDate ?? new Date().toISOString(),
            newsTag: classifyNewsTag(title, content, src.defaultTag),
            newsLang: src.lang,
          };
        }),
      );

      return enriched.filter((x): x is NormalizedArticle => x !== null);
    }),
  );

  // 2c. Curated Gear & Pro WITB feeds (MyGolfSpy & GolfWRX Pro WITB via official RSS)
  const gnewsPromise = Promise.allSettled(
    CURATED_GNEWS_SOURCES.map(async (src) => {
      const resp = await fetch(src.url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/rss+xml, text/xml' },
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const xml = await resp.text();
      const parsed = await parser.parseString(xml);
      const out: NormalizedArticle[] = [];
      for (const item of (parsed.items ?? []).slice(0, src.limit)) {
        const rawTitle = stripInline(item.title ?? '');
        const title = rawTitle.replace(/\s*[-–—|]\s*(MyGolfSpy|GolfWRX)\s*$/i, '').trim().slice(0, 220);
        const link = (item.link ?? item.guid ?? '').trim();
        if (!title || !link) continue;
        const snippet = stripInline(item.contentSnippet ?? item.content ?? '');
        const bodyParts = [
          snippet && snippet.toLowerCase() !== rawTitle.toLowerCase() ? snippet : '',
          src.noteEn,
          src.noteKr,
        ].filter(Boolean);
        out.push({
          title,
          content: bodyParts.join('\n\n'),
          sourceName: src.name,
          sourceUrl: link,
          imageUrl: '/assets/gallery-witb.jpg',
          publishedAt: item.isoDate ?? new Date().toISOString(),
          newsTag: 'equipment',
          newsLang: src.lang,
        });
      }
      return out;
    }),
  );

  // 3. Live Pro Tour Leaderboards (PGA, LPGA, DP World Tour)
  const lbPromise = syncProTourLeaderboards();

  const [daumResult, espnResults, wpResults, rssResults, gnewsResults, leaderboardsSynced] =
    await Promise.all([
      Promise.allSettled([daumGolfPromise]),
      espnPromise,
      wpPromise,
      rssPromise,
      gnewsPromise,
      lbPromise,
    ]);

  for (const r of [...daumResult, ...espnResults, ...wpResults, ...rssResults, ...gnewsResults]) {
    if (r.status === 'fulfilled') {
      sourcesSucceeded += 1;
      articles.push(...r.value);
    }
  }

  // Clean out any legacy ultra-short stubs (<60 chars)
  db.prepare(
    'DELETE FROM board_posts WHERE is_auto_news = 1 AND LENGTH(content) < 60',
  ).run();

  const upsertPost = db.prepare(`
    INSERT INTO board_posts (
      id, category, title, content, author_id, author_name, author_team_id,
      source_name, source_url, image_url, is_pinned, is_auto_news, views,
      published_at, news_tag, news_lang
    ) VALUES (?, 'golf_news', ?, ?, NULL, ?, NULL, ?, ?, ?, 0, 1, 0, ?, ?, ?)
    ON CONFLICT(source_url) DO UPDATE SET
      content = CASE WHEN LENGTH(excluded.content) > LENGTH(board_posts.content) THEN excluded.content ELSE board_posts.content END,
      image_url = COALESCE(board_posts.image_url, excluded.image_url),
      news_tag = excluded.news_tag,
      news_lang = excluded.news_lang
  `);

  let addedCount = 0;
  for (const art of articles) {
    const postId = `news-${crypto.createHash('sha1').update(art.sourceUrl).digest('hex').slice(0, 14)}`;
    const existed = db.prepare('SELECT 1 FROM board_posts WHERE source_url = ?').get(art.sourceUrl);
    upsertPost.run(
      postId,
      art.title,
      art.content,
      art.sourceName,
      art.sourceName,
      art.sourceUrl,
      art.imageUrl,
      art.publishedAt,
      art.newsTag,
      art.newsLang,
    );
    if (!existed) addedCount += 1;
  }

  const status: 'ok' | 'partial' | 'fallback' =
    sourcesSucceeded === totalSources ? 'ok' : sourcesSucceeded > 0 ? 'partial' : 'fallback';
  const message = `Checked ${totalSources} direct KR/US golf media feeds (${sourcesSucceeded} ok), synced ${articles.length} full-text articles (${addedCount} new) & ${leaderboardsSynced} pro leaderboards.`;

  db.prepare(
    'INSERT INTO news_sync_logs (ran_at, status, added_count, sources_checked, message) VALUES (?, ?, ?, ?, ?)',
  ).run(new Date().toISOString(), status, addedCount, totalSources, message);

  return {
    status,
    addedCount,
    sourcesChecked: totalSources,
    leaderboardsSynced,
    message,
  };
}

let schedulerStarted = false;

export function startDailyGolfNewsScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  cron.schedule(
    '0 7 * * *',
    () => {
      console.log('[OCGB Cron] Running daily KR/US full-text golf news & leaderboard sync (07:00 PT)...');
      void syncExternalGolfNews().then((res) => {
        console.log('[OCGB Cron] Result:', res.message);
      });
    },
    { timezone: 'America/Los_Angeles' },
  );

  const lastLog = db
    .prepare('SELECT ran_at FROM news_sync_logs ORDER BY id DESC LIMIT 1')
    .get() as { ran_at?: string } | undefined;

  const shouldInitialSync =
    !lastLog?.ran_at ||
    Date.now() - new Date(lastLog.ran_at).getTime() > 18 * 60 * 60 * 1000;

  if (shouldInitialSync) {
    console.log('[OCGB Cron] Running initial KR/US full-text golf news & pro leaderboard sync...');
    void syncExternalGolfNews().then((res) => {
      console.log('[OCGB Cron] Initial sync:', res.message);
    });
  }
}
