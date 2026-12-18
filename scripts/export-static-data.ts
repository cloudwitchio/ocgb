import fs from 'node:fs';
import path from 'node:path';
import { db, initSchema } from '../server/db.ts';
import { NON_GOLF_BLOCKLIST, syncExternalGolfNews } from '../server/newsSync.ts';
import { seedDatabase } from '../server/seedData.ts';

function computeGhinStatus(
  ghinNumber: string,
  expireDate: string,
): 'active' | 'expiring_soon' | 'expired' | 'unlinked' {
  if (!ghinNumber.trim()) return 'unlinked';
  if (!expireDate.trim()) return 'active';
  const expMs = Date.parse(`${expireDate}T23:59:59Z`);
  if (Number.isNaN(expMs)) return 'active';
  const diffDays = (expMs - Date.now()) / (1000 * 60 * 60 * 24);
  if (diffDays < 0) return 'expired';
  if (diffDays <= 30) return 'expiring_soon';
  return 'active';
}

async function main() {
  initSchema();
  seedDatabase();

  // Sync latest external KR + US golf news & live Pro Tour leaderboards
  const syncRes = await syncExternalGolfNews();
  console.log('[Export Static Data] News sync:', syncRes.message);

  const teamRows = db.prepare('SELECT * FROM teams ORDER BY rank ASC').all() as Record<
    string,
    unknown
  >[];
  const memberCounts = db
    .prepare('SELECT team_id, COUNT(*) as c FROM members WHERE team_id IS NOT NULL GROUP BY team_id')
    .all() as { team_id: string; c: number }[];
  const countMap = new Map(memberCounts.map((r) => [r.team_id, Number(r.c)]));

  const teams = teamRows.map((t) => ({
    id: String(t.id),
    name: String(t.name),
    koreanName: String(t.korean_name),
    hanja: String(t.hanja),
    directionEn: String(t.direction_en),
    directionKr: String(t.direction_kr),
    elementEn: String(t.element_en),
    elementKr: String(t.element_kr),
    rank: Number(t.rank),
    wins: Number(t.wins),
    losses: Number(t.losses),
    ties: Number(t.ties),
    points: Number(t.points),
    recordLabel: String(t.record_label),
    badgeText: t.badge_text ? String(t.badge_text) : undefined,
    captain: String(t.captain),
    homeCourse: String(t.home_course),
    mottoEn: String(t.motto_en),
    mottoKr: String(t.motto_kr),
    descriptionEn: String(t.description_en),
    descriptionKr: String(t.description_kr),
    emblem: String(t.emblem),
    accentColor: String(t.accent_color),
    borderColor: String(t.border_color),
    pillBg: String(t.pill_bg),
    softBg: String(t.soft_bg),
    cloudTint: String(t.cloud_tint),
    memberCount: countMap.get(String(t.id)) ?? 0,
  }));

  const memberRows = db.prepare('SELECT * FROM members ORDER BY rank ASC').all() as Record<
    string,
    unknown
  >[];
  const members = memberRows.map((m) => {
    const ghinNumber = String(m.ghin_number ?? '');
    const ghinExpireDate = String(m.ghin_expire_date ?? '');
    const ghinIndex =
      m.ghin_index !== null && m.ghin_index !== undefined && Number.isFinite(Number(m.ghin_index))
        ? Number(m.ghin_index)
        : Number(m.handicap);
    return {
      id: String(m.id),
      memberNo: Number(m.member_no),
      email: String(m.email),
      role: String(m.role),
      rank: Number(m.rank),
      name: String(m.name),
      koreanName: String(m.korean_name),
      teamId: m.team_id ? String(m.team_id) : null,
      titleEn: String(m.title_en ?? ''),
      titleKr: String(m.title_kr ?? ''),
      joinedYear: Number(m.joined_year),
      profilePhoto: String(m.profile_photo),
      handicap: Number(m.handicap),
      rounds: Number(m.rounds),
      total: Number(m.total),
      toPar: Number(m.to_par),
      avgScore: Number(m.avg_score),
      bestRound: Number(m.best_round),
      birdies: Number(m.birdies),
      roundScores: JSON.parse(String(m.round_scores_json || '[]')) as number[],
      favoriteCourse: String(m.favorite_course ?? ''),
      bioEn: String(m.bio_en ?? ''),
      bioKr: String(m.bio_kr ?? ''),
      witb: {
        driver: String(m.witb_driver ?? ''),
        wood: String(m.witb_wood ?? ''),
        hybrid: String(m.witb_hybrid ?? ''),
        irons: String(m.witb_irons ?? ''),
        wedges: String(m.witb_wedges ?? ''),
        putter: String(m.witb_putter ?? ''),
        ball: String(m.witb_ball ?? ''),
        bag: String(m.witb_bag ?? ''),
      },
      ghin: {
        number: ghinNumber,
        index: ghinIndex,
        club: String(m.ghin_club ?? 'OCGB Korean Golf League (SCGA)'),
        expireDate: ghinExpireDate,
        status: computeGhinStatus(ghinNumber, ghinExpireDate),
        lastSynced: String(m.ghin_last_synced ?? ''),
      },
    };
  });

  const tournRows = db.prepare('SELECT * FROM tournaments ORDER BY number ASC').all() as Record<
    string,
    unknown
  >[];
  const rsvpCounts = db
    .prepare('SELECT tournament_id, COUNT(*) as c FROM tournament_rsvps GROUP BY tournament_id')
    .all() as { tournament_id: string; c: number }[];
  const rsvpMap = new Map(rsvpCounts.map((r) => [r.tournament_id, Number(r.c)]));

  const tournaments = tournRows.map((t) => ({
    id: String(t.id),
    number: Number(t.number),
    name: String(t.name),
    nameKr: String(t.name_kr),
    course: String(t.course),
    location: String(t.location),
    dayOfWeek: String(t.day_of_week),
    month: String(t.month),
    day: String(t.day),
    fullDate: String(t.full_date),
    fullDateKr: String(t.full_date_kr),
    par: Number(t.par),
    yardage: String(t.yardage),
    format: String(t.format),
    formatKr: String(t.format_kr),
    field: String(t.field),
    pointsType: String(t.points_type),
    status: String(t.status),
    image: String(t.image),
    teeTime: String(t.tee_time),
    entryFee: String(t.entry_fee),
    teamChampionId: t.team_champion_id ? String(t.team_champion_id) : undefined,
    individualChampion: t.ind_champion_name
      ? {
          name: String(t.ind_champion_name),
          toPar: Number(t.ind_champion_to_par ?? 0),
          score: Number(t.ind_champion_score ?? 0),
          teamId: String(t.ind_champion_team_id ?? 'white-tigers'),
        }
      : undefined,
    highlights: JSON.parse(String(t.highlights_json || '[]')) as string[],
    topScores: JSON.parse(String(t.top_scores_json || '[]')),
    rsvpCount: rsvpMap.get(String(t.id)) ?? 0,
    isRegistered: false,
  }));

  const photoRows = db
    .prepare('SELECT * FROM gallery_photos ORDER BY event_date DESC, created_at DESC')
    .all() as Record<string, unknown>[];
  const galLikes = db
    .prepare('SELECT photo_id, COUNT(*) as c FROM gallery_likes GROUP BY photo_id')
    .all() as { photo_id: string; c: number }[];
  const galLikeMap = new Map(galLikes.map((r) => [r.photo_id, Number(r.c)]));
  const galComments = db
    .prepare('SELECT * FROM gallery_comments ORDER BY created_at ASC')
    .all() as Record<string, unknown>[];
  const galCommentMap = new Map<string, Record<string, unknown>[]>();
  for (const c of galComments) {
    const pid = String(c.photo_id);
    if (!galCommentMap.has(pid)) galCommentMap.set(pid, []);
    galCommentMap.get(pid)!.push({
      id: String(c.id),
      authorName: String(c.author_name),
      content: String(c.content),
      createdAt: String(c.created_at),
    });
  }
  const gallery = photoRows.map((p) => ({
    id: String(p.id),
    titleEn: String(p.title_en),
    titleKr: String(p.title_kr),
    captionEn: String(p.caption_en ?? ''),
    captionKr: String(p.caption_kr ?? ''),
    album: String(p.album),
    eventDate: String(p.event_date),
    imageUrl: String(p.image_url),
    photographer: String(p.photographer),
    likesCount: galLikeMap.get(String(p.id)) ?? 0,
    likedByMe: false,
    comments: galCommentMap.get(String(p.id)) ?? [],
  }));

  const leadership = (
    db
      .prepare('SELECT * FROM history_leadership ORDER BY term_number DESC, role_order ASC')
      .all() as Record<string, unknown>[]
  ).map((l) => ({
    id: String(l.id),
    termNumber: Number(l.term_number),
    termLabelEn: String(l.term_label_en),
    termLabelKr: String(l.term_label_kr),
    years: String(l.years),
    roleEn: String(l.role_en),
    roleKr: String(l.role_kr),
    name: String(l.name),
    koreanName: String(l.korean_name),
    teamId: l.team_id ? String(l.team_id) : null,
    photoUrl: String(l.photo_url),
    quoteEn: String(l.quote_en),
    quoteKr: String(l.quote_kr),
    achievementsEn: String(l.achievements_en),
    achievementsKr: String(l.achievements_kr),
  }));

  const milestones = (
    db.prepare('SELECT * FROM history_milestones ORDER BY year DESC').all() as Record<
      string,
      unknown
    >[]
  ).map((m) => ({
    id: String(m.id),
    year: String(m.year),
    seasonLabelEn: String(m.season_label_en),
    seasonLabelKr: String(m.season_label_kr),
    titleEn: String(m.title_en),
    titleKr: String(m.title_kr),
    descriptionEn: String(m.description_en),
    descriptionKr: String(m.description_kr),
    championTeamId: m.champion_team_id ? String(m.champion_team_id) : null,
    mvpName: m.mvp_name ? String(m.mvp_name) : null,
  }));

  const postRows = db
    .prepare('SELECT * FROM board_posts ORDER BY is_pinned DESC, published_at DESC')
    .all() as Record<string, unknown>[];
  const boardLikes = db
    .prepare('SELECT post_id, COUNT(*) as c FROM board_likes GROUP BY post_id')
    .all() as { post_id: string; c: number }[];
  const boardLikeMap = new Map(boardLikes.map((r) => [r.post_id, Number(r.c)]));
  const boardComments = db
    .prepare('SELECT * FROM board_comments ORDER BY created_at ASC')
    .all() as Record<string, unknown>[];
  const boardCommentMap = new Map<string, Record<string, unknown>[]>();
  for (const c of boardComments) {
    const pid = String(c.post_id);
    if (!boardCommentMap.has(pid)) boardCommentMap.set(pid, []);
    boardCommentMap.get(pid)!.push({
      id: String(c.id),
      authorName: String(c.author_name),
      content: String(c.content),
      createdAt: String(c.created_at),
    });
  }
  const lastNewsSync = db
    .prepare('SELECT ran_at, status, added_count, message FROM news_sync_logs ORDER BY id DESC LIMIT 1')
    .get();
  const TOUR_ORDER = ['pga', 'lpga', 'kpga', 'klpga', 'dp_world'];
  const proLeaderboards = (
    db.prepare('SELECT * FROM pro_leaderboards').all() as Record<string, unknown>[]
  )
    .map((lb) => ({
      tourKey: String(lb.tour_key),
      tourName: String(lb.tour_name),
      eventName: String(lb.event_name),
      courseName: String(lb.course_name ?? ''),
      statusText: String(lb.status_text ?? ''),
      eventDate: String(lb.event_date ?? ''),
      updatedAt: String(lb.updated_at ?? ''),
      leaders: JSON.parse(String(lb.leaders_json || '[]')),
      schedule: JSON.parse(String(lb.schedule_json || '[]')),
    }))
    .sort((a, b) => {
      const ia = TOUR_ORDER.indexOf(a.tourKey);
      const ib = TOUR_ORDER.indexOf(b.tourKey);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

  const board = {
    lastNewsSync: lastNewsSync ?? null,
    proLeaderboards,
    posts: postRows.map((p) => ({
      id: String(p.id),
      category: String(p.category),
      newsTag: String(p.news_tag ?? ''),
      newsLang: String(p.news_lang ?? 'en'),
      title: String(p.title),
      content: String(p.content),
      authorId: p.author_id ? String(p.author_id) : null,
      authorName: String(p.author_name),
      authorTeamId: p.author_team_id ? String(p.author_team_id) : null,
      sourceName: p.source_name ? String(p.source_name) : null,
      sourceUrl: p.source_url ? String(p.source_url) : null,
      imageUrl: p.image_url ? String(p.image_url) : null,
      isPinned: Boolean(p.is_pinned),
      isAutoNews: Boolean(p.is_auto_news),
      views: Number(p.views),
      publishedAt: String(p.published_at),
      likesCount: boardLikeMap.get(String(p.id)) ?? 0,
      likedByMe: false,
      comments: boardCommentMap.get(String(p.id)) ?? [],
    })),
  };

  const donationRows = db
    .prepare('SELECT * FROM donations ORDER BY display_order ASC, created_at ASC')
    .all() as Record<string, unknown>[];
  const donations = donationRows.map((d) => ({
    id: String(d.id),
    donorName: String(d.donor_name),
    noteEn: String(d.note_en ?? ''),
    noteKr: String(d.note_kr ?? ''),
    donatedAt: String(d.donated_at ?? ''),
    displayOrder: Number(d.display_order ?? 100),
  }));

  const outPath = path.resolve(process.cwd(), 'public', 'static-data.json');

  // Preserve previously exported full-text KR/US news if a CI runner gets rate-limited on any publisher
  if (fs.existsSync(outPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(outPath, 'utf-8')) as {
        board?: { posts?: typeof board.posts };
      };
      const prevNews = (prev.board?.posts ?? []).filter(
        (p) =>
          p.isAutoNews &&
          typeof p.content === 'string' &&
          p.content.length >= 120 &&
          !NON_GOLF_BLOCKLIST.test(p.title),
      );
      const seenUrls = new Set(
        board.posts.map((p) => p.sourceUrl).filter((u): u is string => Boolean(u)),
      );
      const seenTitles = new Set(board.posts.map((p) => p.title.trim().toLowerCase()));
      const clubPosts = board.posts.filter((p) => !p.isAutoNews);
      const mergedNews = [
        ...board.posts.filter((p) => p.isAutoNews && !NON_GOLF_BLOCKLIST.test(p.title)),
      ];
      for (const oldItem of prevNews) {
        const keyTitle = oldItem.title.trim().toLowerCase();
        if (oldItem.sourceUrl && seenUrls.has(oldItem.sourceUrl)) continue;
        if (seenTitles.has(keyTitle)) continue;
        mergedNews.push(oldItem);
        if (oldItem.sourceUrl) seenUrls.add(oldItem.sourceUrl);
        seenTitles.add(keyTitle);
      }
      mergedNews.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
      board.posts = [...clubPosts, ...mergedNews.slice(0, 80)];
    } catch {
      // ignore invalid previous snapshot
    }
  }

  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        teams,
        members,
        tournaments,
        gallery,
        history: { leadership, milestones },
        board,
        donations,
      },
      null,
      2,
    ),
    'utf-8',
  );
  console.log(
    `[Export Static Data] Wrote ${outPath} (${teams.length} teams, ${members.length} members, ${board.posts.length} posts)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
