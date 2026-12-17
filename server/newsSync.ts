import crypto from 'node:crypto';
import cron from 'node-cron';
import Parser from 'rss-parser';
import { db } from './db.ts';

const parser = new Parser({
  timeout: 10000,
  headers: {
    'User-Agent': 'OCGB-Golf-League-NewsBot/1.0 (+https://ocgbgolf.org)',
    Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
  },
});

const GOLF_RSS_FEEDS = [
  { name: 'ESPN Golf', url: 'https://www.espn.com/espn/rss/golf/news' },
  { name: 'Golf.com', url: 'https://golf.com/feed/' },
  { name: 'Golfweek', url: 'https://golfweek.usatoday.com/feed/' },
  { name: 'PGA Tour', url: 'https://www.pgatour.com/rss/news.xml' },
];

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractImageFromItem(item: Record<string, unknown>): string | null {
  const enclosure = item.enclosure as { url?: string } | undefined;
  if (enclosure?.url && /^https?:\/\//i.test(enclosure.url)) {
    return enclosure.url;
  }
  const content = String(item['content:encoded'] ?? item.content ?? '');
  const match = content.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
  if (match?.[1]) return match[1];
  return null;
}

export interface NewsSyncResult {
  status: 'ok' | 'partial' | 'fallback';
  addedCount: number;
  sourcesChecked: number;
  message: string;
}

/**
 * Fetch latest golf news from external RSS sources and post deduplicated items
 * directly into the OCGB community board (`golf_news` category).
 */
export async function syncExternalGolfNews(maxPerSource = 3): Promise<NewsSyncResult> {
  let addedCount = 0;
  let sourcesSucceeded = 0;
  const errors: string[] = [];

  const insertPost = db.prepare(`
    INSERT OR IGNORE INTO board_posts (
      id, category, title, content, author_id, author_name, author_team_id,
      source_name, source_url, image_url, is_pinned, is_auto_news, views, published_at
    ) VALUES (?, 'golf_news', ?, ?, NULL, ?, NULL, ?, ?, ?, 0, 1, 0, ?)
  `);

  const feedResults = await Promise.allSettled(
    GOLF_RSS_FEEDS.map(async (feed) => {
      const resp = await fetch(feed.url, {
        headers: {
          'User-Agent': 'OCGB-Golf-League-NewsBot/1.0 (+https://ocgbgolf.org)',
          Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
        },
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const xml = await resp.text();
      const parsed = await parser.parseString(xml);
      return { feed, parsed };
    }),
  );

  for (let i = 0; i < feedResults.length; i++) {
    const settled = feedResults[i];
    const feed = GOLF_RSS_FEEDS[i];
    if (settled.status === 'rejected') {
      errors.push(`${feed.name}: ${settled.reason instanceof Error ? settled.reason.message : String(settled.reason)}`);
      continue;
    }
    sourcesSucceeded += 1;
    const items = (settled.value.parsed.items ?? []).slice(0, maxPerSource);

    for (const item of items) {
      const title = stripHtml(item.title ?? '').slice(0, 220);
      const link = (item.link ?? item.guid ?? '').trim();
      if (!title || !link || !/^https?:\/\//i.test(link)) continue;

      const rawSnippet = stripHtml(
        item.contentSnippet ?? item.summary ?? item.content ?? '',
      );
      const summary =
        rawSnippet.length > 420 ? `${rawSnippet.slice(0, 417)}...` : rawSnippet;
      const body = `${summary || title}\n\n[Source: ${feed.name}]`;
      const image = extractImageFromItem(item as unknown as Record<string, unknown>);
      const publishedAt = item.isoDate ?? new Date().toISOString();
      const postId = `news-${crypto.createHash('sha1').update(link).digest('hex').slice(0, 14)}`;

      const result = insertPost.run(
        postId,
        title,
        body,
        `${feed.name} (Auto News)`,
        feed.name,
        link,
        image,
        publishedAt,
      );
      if (Number(result.changes) > 0) {
        addedCount += 1;
      }
    }
  }

  // Fallback curated briefing if network/all feeds are temporarily unreachable and no news exists yet
  const existingNews = db
    .prepare("SELECT COUNT(*) as c FROM board_posts WHERE category = 'golf_news'")
    .get() as { c: number };

  let status: 'ok' | 'partial' | 'fallback' = 'ok';
  let message = `Checked ${GOLF_RSS_FEEDS.length} feeds (${sourcesSucceeded} succeeded), added ${addedCount} new articles.`;

  if (sourcesSucceeded === 0 && existingNews.c === 0) {
    status = 'fallback';
    const fallbackItems = [
      {
        title: 'PGA Tour West Coast Swing: Key Takeaways for Southern California Golfers',
        content:
          'Coastal poa annua greens and afternoon marine-layer winds remain the defining test across Southern California championship layouts. Players who flight short irons low and keep approach shots below the hole continue to separate themselves.\n\n[Source: OCGB Daily Golf Digest]',
        source: 'OCGB Golf Wire',
        url: 'https://www.pgatour.com/news',
        image: '/assets/hero-golf-coast.jpg',
      },
      {
        title: '2025 Equipment Watch: Forged Cavity Irons & Zero-Torque Putters Lead Club Trends',
        content:
          'Tour-validated forged cavity-back irons and zero-torque mallet putters are seeing record adoption among single-digit and mid-handicap club golfers looking for tighter dispersion without sacrificing feel.\n\n[Source: OCGB Equipment Briefing]',
        source: 'OCGB Golf Wire',
        url: 'https://golf.com/gear/',
        image: '/assets/gallery-witb.jpg',
      },
    ];
    for (const item of fallbackItems) {
      const postId = `news-${crypto.createHash('sha1').update(item.url).digest('hex').slice(0, 14)}`;
      const res = insertPost.run(
        postId,
        item.title,
        item.content,
        `${item.source} (Auto News)`,
        item.source,
        item.url,
        item.image,
        new Date().toISOString(),
      );
      if (Number(res.changes) > 0) addedCount += 1;
    }
    message = `External RSS unreachable (${errors.join('; ')}); seeded fallback golf wire articles.`;
  } else if (sourcesSucceeded < GOLF_RSS_FEEDS.length) {
    status = 'partial';
  }

  db.prepare(
    'INSERT INTO news_sync_logs (ran_at, status, added_count, sources_checked, message) VALUES (?, ?, ?, ?, ?)',
  ).run(new Date().toISOString(), status, addedCount, GOLF_RSS_FEEDS.length, message);

  return {
    status,
    addedCount,
    sourcesChecked: GOLF_RSS_FEEDS.length,
    message,
  };
}

let schedulerStarted = false;

/**
 * Schedules automated daily Golf News ingestion at 07:00 AM America/Los_Angeles.
 * Also performs an initial sync on startup if today has not been synced yet.
 */
export function startDailyGolfNewsScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  // Daily at 7:00 AM Pacific Time (Orange County local time)
  cron.schedule(
    '0 7 * * *',
    () => {
      console.log('[OCGB Cron] Running scheduled daily golf news sync (07:00 PT)...');
      void syncExternalGolfNews(3).then((res) => {
        console.log('[OCGB Cron] Result:', res.message);
      });
    },
    { timezone: 'America/Los_Angeles' },
  );

  // Check if we synced within the last 18 hours; if not, run non-blocking startup sync
  const lastLog = db
    .prepare('SELECT ran_at FROM news_sync_logs ORDER BY id DESC LIMIT 1')
    .get() as { ran_at?: string } | undefined;

  const shouldInitialSync =
    !lastLog?.ran_at ||
    Date.now() - new Date(lastLog.ran_at).getTime() > 18 * 60 * 60 * 1000;

  if (shouldInitialSync) {
    console.log('[OCGB Cron] Running initial daily golf news sync on startup...');
    void syncExternalGolfNews(3).then((res) => {
      console.log('[OCGB Cron] Initial sync:', res.message);
    });
  }
}
