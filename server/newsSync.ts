import crypto from 'node:crypto';
import cron from 'node-cron';
import Parser from 'rss-parser';
import { db } from './db.ts';

const parser = new Parser({
  timeout: 8000,
});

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

/** Convert rich article HTML into clean, readable multi-paragraph plain text for our in-site reader */
function htmlToReadableParagraphs(html: string, maxChars = 4200): string {
  if (!html) return '';
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<figure[\s\S]*?<\/figure>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const lines = decodeEntities(cleaned)
    .split(/\n+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 20);

  const unique: string[] = [];
  for (const line of lines) {
    if (!unique.includes(line)) unique.push(line);
  }

  let joined = unique.join('\n\n');
  if (!joined) {
    joined = decodeEntities(html.replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();
  }
  if (joined.length > maxChars) {
    joined = `${joined.slice(0, maxChars).trim()}...`;
  }
  return joined;
}

function stripInline(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractImageFromHtml(html: string): string | null {
  const m = html.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
  return m?.[1] ?? null;
}

/** Classify any golf article into our structured news categories */
function classifyNewsTag(title: string, text: string, defaultTag: NewsTag): NewsTag {
  const hay = `${title} ${text.slice(0, 400)}`.toLowerCase();
  if (defaultTag === 'klpga' || /klpga|한국여자프로골프/.test(hay)) return 'klpga';
  if (defaultTag === 'kpga' || /kpga|코리안투어|한국프로골프/.test(hay)) return 'kpga';
  if (defaultTag === 'dp_world' || /dp world|유러피안|european tour|유럽투어/.test(hay)) return 'dp_world';
  if (defaultTag === 'lpga' || /\blpga\b|미국여자프로골프/.test(hay)) return 'lpga';
  if (
    defaultTag === 'equipment' ||
    /\b(driver|putter|iron|irons|wedge|wedges|shaft|golf ball|witb|tested|review|mygolfspy|golfwrx|titleist|taylormade|ping|callaway|scotty cameron|mizuno|드라이버|퍼터|아이언|웨지|샤프트|장비)\b/.test(
      hay,
    )
  ) {
    return 'equipment';
  }
  if (
    defaultTag === 'leaderboard' ||
    /\b(leaderboard|final round|round [1-4]|wins|victory|champion|playoff|우승|선두|리더보드|최종라운드)\b/.test(
      hay,
    )
  ) {
    return 'leaderboard';
  }
  if (defaultTag === 'pga' || /\bpga\b|masters|u\.s\. open|fedexcup|scottie scheffler|rory mcilroy/.test(hay)) {
    return 'pga';
  }
  return defaultTag;
}

/** Try extracting clean readable paragraphs from an article URL when RSS only gives a short snippet */
async function tryFetchFullArticleText(url: string): Promise<{ text: string; image: string | null } | null> {
  // Skip Google News redirect URLs or non-http
  if (!/^https?:\/\//i.test(url) || url.includes('news.google.com')) return null;
  try {
    const resp = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok) return null;
    const html = await resp.text();
    const ogImg =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["'](https?:\/\/[^"']+)["']/i)?.[1] ??
      html.match(/<meta[^>]+content=["'](https?:\/\/[^"']+)["'][^>]+property=["']og:image["']/i)?.[1] ??
      null;

    // Extract main article paragraphs
    const articleBlock =
      html.match(/<article[\s\S]*?<\/article>/i)?.[0] ??
      html.match(/<main[\s\S]*?<\/main>/i)?.[0] ??
      html;
    const pMatches = [...articleBlock.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => stripInline(m[1]))
      .filter(
        (t) =>
          t.length >= 35 &&
          !/^(copyright|subscribe|sign up|cookie|advertisement|follow us|무단 전재|저작권자|기사제보)/i.test(
            t,
          ),
      );
    if (pMatches.length >= 2) {
      return {
        text: pMatches.slice(0, 14).join('\n\n').slice(0, 4200),
        image: ogImg,
      };
    }
    return null;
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
}[] = [
  {
    name: 'MyGolfSpy',
    url: 'https://mygolfspy.com/wp-json/wp/v2/posts?per_page=4&_embed',
    defaultTag: 'equipment',
    lang: 'en',
    limit: 4,
  },
  {
    name: 'GolfWRX',
    url: 'https://www.golfwrx.com/wp-json/wp/v2/posts?per_page=4&_embed',
    defaultTag: 'equipment',
    lang: 'en',
    limit: 4,
  },
  {
    name: 'Golf.com',
    url: 'https://golf.com/wp-json/wp/v2/posts?per_page=4&_embed',
    defaultTag: 'general',
    lang: 'en',
    limit: 4,
  },
];

const RSS_SOURCES: {
  name: string;
  url: string;
  defaultTag: NewsTag;
  lang: 'en' | 'kr';
  limit: number;
  golfKeywordOnly?: boolean;
}[] = [
  {
    name: 'Yahoo Sports Golf',
    url: 'https://sports.yahoo.com/golf/rss/',
    defaultTag: 'pga',
    lang: 'en',
    limit: 4,
  },
  {
    name: 'ESPN Golf',
    url: 'https://www.espn.com/espn/rss/golf/news',
    defaultTag: 'pga',
    lang: 'en',
    limit: 3,
  },
  {
    name: 'Golf Digest',
    url: 'https://news.google.com/rss/search?q=site:golfdigest.com+golf+when:7d&hl=en-US&gl=US&ceid=US:en',
    defaultTag: 'general',
    lang: 'en',
    limit: 3,
  },
  {
    name: 'DP World Tour',
    url: 'https://news.google.com/rss/search?q=%22DP+World+Tour%22+golf+when:7d&hl=en-US&gl=US&ceid=US:en',
    defaultTag: 'dp_world',
    lang: 'en',
    limit: 3,
  },
  {
    name: 'LPGA Tour News',
    url: 'https://news.google.com/rss/search?q=LPGA+golf+when:7d&hl=en-US&gl=US&ceid=US:en',
    defaultTag: 'lpga',
    lang: 'en',
    limit: 3,
  },
  // Korean Golf News (매일경제·한국경제 + 네이버/다음 제휴 국내 주요 골프매체)
  {
    name: '매일경제 골프',
    url: 'https://www.mk.co.kr/rss/71000001/',
    defaultTag: 'general',
    lang: 'kr',
    limit: 4,
    golfKeywordOnly: true,
  },
  {
    name: '한국경제 골프',
    url: 'https://www.hankyung.com/feed/sports',
    defaultTag: 'general',
    lang: 'kr',
    limit: 4,
    golfKeywordOnly: true,
  },
  {
    name: 'KLPGA 한국골프뉴스',
    url: 'https://news.google.com/rss/search?q=KLPGA+%EA%B3%A8%ED%94%84+when:7d&hl=ko&gl=KR&ceid=KR:ko',
    defaultTag: 'klpga',
    lang: 'kr',
    limit: 4,
  },
  {
    name: 'KPGA 한국골프뉴스',
    url: 'https://news.google.com/rss/search?q=KPGA+%EA%B3%A8%ED%94%84+when:7d&hl=ko&gl=KR&ceid=KR:ko',
    defaultTag: 'kpga',
    lang: 'kr',
    limit: 4,
  },
  {
    name: 'LPGA 한국골프뉴스',
    url: 'https://news.google.com/rss/search?q=LPGA+%ED%95%9C%EA%B5%AD+%EA%B3%A8%ED%94%84+when:7d&hl=ko&gl=KR&ceid=KR:ko',
    defaultTag: 'lpga',
    lang: 'kr',
    limit: 4,
  },
  {
    name: '한국 골프 종합뉴스',
    url: 'https://news.google.com/rss/search?q=%EA%B3%A8%ED%94%84+PGA+OR+%EC%9C%A0%EB%9F%AC%ED%94%BC%EC%95%88%ED%88%AC%EC%96%B4+OR+%EB%93%9C%EB%9D%BC%EC%9D%B4%EB%B2%84+when:5d&hl=ko&gl=KR&ceid=KR:ko',
    defaultTag: 'general',
    lang: 'kr',
    limit: 4,
  },
];

const GOLF_KR_FILTER = /골프|pga|lpga|klpga|kpga|유러피안|dp월드|버디|이글|홀인원|드라이버|퍼터|아이언|오거스타|마스터스|타이거|임성재|김주형|고진영|유해란|윤이나|박현경|황유민/i;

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
    INSERT INTO pro_leaderboards (tour_key, tour_name, event_name, course_name, status_text, event_date, leaders_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(tour_key) DO UPDATE SET
      event_name = excluded.event_name,
      course_name = excluded.course_name,
      status_text = excluded.status_text,
      event_date = excluded.event_date,
      leaders_json = excluded.leaders_json,
      updated_at = excluded.updated_at
  `);

  const results = await Promise.allSettled(
    tours.map(async (tour) => {
      const resp = await fetch(tour.url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = (await resp.json()) as {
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
      if (!ev) return false;
      const comp = ev.competitions?.[0];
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
        ev.name ?? `${tour.name} Event`,
        comp?.venue?.fullName ?? '',
        ev.status?.type?.detail ?? ev.status?.type?.description ?? 'Scheduled',
        (ev.date ?? new Date().toISOString()).slice(0, 10),
        JSON.stringify(leaders),
        new Date().toISOString(),
      );
      return true;
    }),
  );

  return results.filter((r) => r.status === 'fulfilled' && r.value).length;
}

export interface NewsSyncResult {
  status: 'ok' | 'partial' | 'fallback';
  addedCount: number;
  sourcesChecked: number;
  leaderboardsSynced: number;
  message: string;
}

/**
 * Daily automated KR + US Golf News & Pro Leaderboard aggregator.
 * Fetches full in-site readable articles from MyGolfSpy, GolfWRX, Golf.com, Yahoo Sports,
 * ESPN Golf, Golf Digest, DP World Tour, LPGA, KLPGA, KPGA, 매일경제 & 한국경제.
 */
export async function syncExternalGolfNews(): Promise<NewsSyncResult> {
  const articles: NormalizedArticle[] = [];
  let sourcesSucceeded = 0;
  const totalSources = WP_JSON_SOURCES.length + RSS_SOURCES.length;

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
        const content = htmlToReadableParagraphs(fullHtml, 4200) || title;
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

  // 2. RSS Sources (Yahoo Sports Golf, ESPN, Golf Digest, DP World, LPGA, KLPGA, KPGA, MK, Hankyung)
  const rssPromise = Promise.allSettled(
    RSS_SOURCES.map(async (src) => {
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
      const picked: NormalizedArticle[] = [];

      const rawItems = parsed.items ?? [];
      for (const item of rawItems) {
        if (picked.length >= src.limit) break;
        const title = stripInline(item.title ?? '').slice(0, 220);
        const link = (item.link ?? item.guid ?? '').trim();
        if (!title || !link || !/^https?:\/\//i.test(link)) continue;

        const encoded = String(
          (item as unknown as Record<string, unknown>)['content:encoded'] ??
            item.content ??
            item.summary ??
            item.contentSnippet ??
            '',
        );

        if (src.golfKeywordOnly && !GOLF_KR_FILTER.test(`${title} ${encoded}`)) {
          continue;
        }

        let content = htmlToReadableParagraphs(encoded, 4200);
        const enclosure = item.enclosure as { url?: string } | undefined;
        let imageUrl: string | null =
          enclosure?.url && /^https?:\/\//i.test(enclosure.url)
            ? enclosure.url
            : extractImageFromHtml(encoded);

        // If RSS only had a brief blurb (e.g. MK / Hankyung / ESPN), try fetching full readable paragraphs
        if (content.length < 280) {
          const fetched = await tryFetchFullArticleText(link);
          if (fetched?.text && fetched.text.length > content.length) {
            content = fetched.text;
          }
          if (!imageUrl && fetched?.image) {
            imageUrl = fetched.image;
          }
        }

        // Clean Google News source suffix in KR/EN titles if present
        const sourceFromItem =
          typeof (item as unknown as Record<string, unknown>).source === 'string'
            ? String((item as unknown as Record<string, unknown>).source)
            : null;
        const displaySource = sourceFromItem || src.name;

        if (!content || content.length < 15) {
          content =
            src.lang === 'kr'
              ? `${title}\n\n${displaySource}에서 보도된 최신 골프 뉴스입니다. 자세한 전문은 하단 원문 출처에서도 확인하실 수 있습니다.`
              : `${title}\n\nLatest golf headline reported by ${displaySource}.`;
        }

        picked.push({
          title,
          content,
          sourceName: displaySource,
          sourceUrl: link,
          imageUrl,
          publishedAt: item.isoDate ?? new Date().toISOString(),
          newsTag: classifyNewsTag(title, content, src.defaultTag),
          newsLang: src.lang,
        });
      }
      return picked;
    }),
  );

  // 3. Live Pro Tour Leaderboards (PGA, LPGA, DP World Tour)
  const lbPromise = syncProTourLeaderboards();

  const [wpResults, rssResults, leaderboardsSynced] = await Promise.all([
    wpPromise,
    rssPromise,
    lbPromise,
  ]);

  for (const r of [...wpResults, ...rssResults]) {
    if (r.status === 'fulfilled') {
      sourcesSucceeded += 1;
      articles.push(...r.value);
    }
  }

  const upsertPost = db.prepare(`
    INSERT INTO board_posts (
      id, category, title, content, author_id, author_name, author_team_id,
      source_name, source_url, image_url, is_pinned, is_auto_news, views,
      published_at, news_tag, news_lang
    ) VALUES (?, 'golf_news', ?, ?, NULL, ?, NULL, ?, ?, ?, 0, 1, 0, ?, ?, ?)
    ON CONFLICT(source_url) DO UPDATE SET
      content = CASE WHEN LENGTH(excluded.content) > LENGTH(board_posts.content) THEN excluded.content ELSE board_posts.content END,
      image_url = COALESCE(board_posts.image_url, excluded.image_url),
      news_tag = CASE WHEN board_posts.news_tag = '' THEN excluded.news_tag ELSE board_posts.news_tag END,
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
  const message = `Checked ${totalSources} KR/US golf news feeds (${sourcesSucceeded} ok), added ${addedCount} articles, synced ${leaderboardsSynced} pro leaderboards.`;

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

/**
 * Schedules automated daily KR + US Golf News & Pro Tour Leaderboard sync at 07:00 AM PT.
 */
export function startDailyGolfNewsScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  cron.schedule(
    '0 7 * * *',
    () => {
      console.log('[OCGB Cron] Running daily KR/US golf news & leaderboard sync (07:00 PT)...');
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
    console.log('[OCGB Cron] Running initial KR/US golf news & pro leaderboard sync...');
    void syncExternalGolfNews().then((res) => {
      console.log('[OCGB Cron] Initial sync:', res.message);
    });
  }
}
