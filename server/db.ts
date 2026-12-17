import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, 'ocgb.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      korean_name TEXT NOT NULL,
      hanja TEXT NOT NULL,
      direction_en TEXT NOT NULL,
      direction_kr TEXT NOT NULL,
      element_en TEXT NOT NULL,
      element_kr TEXT NOT NULL,
      rank INTEGER NOT NULL,
      wins INTEGER NOT NULL,
      losses INTEGER NOT NULL,
      ties INTEGER NOT NULL,
      points INTEGER NOT NULL,
      record_label TEXT NOT NULL,
      badge_text TEXT,
      captain TEXT NOT NULL,
      home_course TEXT NOT NULL,
      motto_en TEXT NOT NULL,
      motto_kr TEXT NOT NULL,
      description_en TEXT NOT NULL,
      description_kr TEXT NOT NULL,
      emblem TEXT NOT NULL,
      accent_color TEXT NOT NULL,
      border_color TEXT NOT NULL,
      pill_bg TEXT NOT NULL,
      soft_bg TEXT NOT NULL,
      cloud_tint TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      member_no INTEGER UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      rank INTEGER NOT NULL,
      name TEXT NOT NULL,
      korean_name TEXT NOT NULL,
      team_id TEXT NOT NULL REFERENCES teams(id),
      title_en TEXT DEFAULT '',
      title_kr TEXT DEFAULT '',
      joined_year INTEGER NOT NULL DEFAULT 2023,
      profile_photo TEXT NOT NULL,
      handicap REAL NOT NULL,
      rounds INTEGER NOT NULL DEFAULT 4,
      total INTEGER NOT NULL DEFAULT 292,
      to_par INTEGER NOT NULL DEFAULT 4,
      avg_score REAL NOT NULL DEFAULT 73.0,
      best_round INTEGER NOT NULL DEFAULT 70,
      birdies INTEGER NOT NULL DEFAULT 10,
      round_scores_json TEXT NOT NULL DEFAULT '[]',
      favorite_course TEXT NOT NULL DEFAULT 'Pelican Hill Golf Club',
      bio_en TEXT NOT NULL DEFAULT '',
      bio_kr TEXT NOT NULL DEFAULT '',
      witb_driver TEXT NOT NULL DEFAULT '',
      witb_wood TEXT NOT NULL DEFAULT '',
      witb_hybrid TEXT NOT NULL DEFAULT '',
      witb_irons TEXT NOT NULL DEFAULT '',
      witb_wedges TEXT NOT NULL DEFAULT '',
      witb_putter TEXT NOT NULL DEFAULT '',
      witb_ball TEXT NOT NULL DEFAULT '',
      witb_bag TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      remember_me INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tournaments (
      id TEXT PRIMARY KEY,
      number INTEGER NOT NULL,
      name TEXT NOT NULL,
      name_kr TEXT NOT NULL,
      course TEXT NOT NULL,
      location TEXT NOT NULL,
      day_of_week TEXT NOT NULL,
      month TEXT NOT NULL,
      day TEXT NOT NULL,
      full_date TEXT NOT NULL,
      full_date_kr TEXT NOT NULL,
      par INTEGER NOT NULL,
      yardage TEXT NOT NULL,
      format TEXT NOT NULL,
      format_kr TEXT NOT NULL,
      field TEXT NOT NULL,
      points_type TEXT NOT NULL,
      status TEXT NOT NULL,
      image TEXT NOT NULL,
      tee_time TEXT NOT NULL,
      entry_fee TEXT NOT NULL,
      team_champion_id TEXT REFERENCES teams(id),
      ind_champion_name TEXT,
      ind_champion_to_par INTEGER,
      ind_champion_score INTEGER,
      ind_champion_team_id TEXT,
      highlights_json TEXT NOT NULL DEFAULT '[]',
      top_scores_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS tournament_rsvps (
      tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      guest_count INTEGER NOT NULL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (tournament_id, member_id)
    );

    CREATE TABLE IF NOT EXISTS gallery_photos (
      id TEXT PRIMARY KEY,
      title_en TEXT NOT NULL,
      title_kr TEXT NOT NULL,
      caption_en TEXT NOT NULL DEFAULT '',
      caption_kr TEXT NOT NULL DEFAULT '',
      album TEXT NOT NULL,
      event_date TEXT NOT NULL,
      image_url TEXT NOT NULL,
      photographer TEXT NOT NULL,
      uploader_id TEXT REFERENCES members(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS gallery_likes (
      photo_id TEXT NOT NULL REFERENCES gallery_photos(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (photo_id, member_id)
    );

    CREATE TABLE IF NOT EXISTS gallery_comments (
      id TEXT PRIMARY KEY,
      photo_id TEXT NOT NULL REFERENCES gallery_photos(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS history_leadership (
      id TEXT PRIMARY KEY,
      term_number INTEGER NOT NULL,
      term_label_en TEXT NOT NULL,
      term_label_kr TEXT NOT NULL,
      years TEXT NOT NULL,
      role_order INTEGER NOT NULL,
      role_en TEXT NOT NULL,
      role_kr TEXT NOT NULL,
      name TEXT NOT NULL,
      korean_name TEXT NOT NULL,
      team_id TEXT NOT NULL REFERENCES teams(id),
      photo_url TEXT NOT NULL,
      quote_en TEXT NOT NULL,
      quote_kr TEXT NOT NULL,
      achievements_en TEXT NOT NULL,
      achievements_kr TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS history_milestones (
      id TEXT PRIMARY KEY,
      year TEXT NOT NULL,
      season_label_en TEXT NOT NULL,
      season_label_kr TEXT NOT NULL,
      title_en TEXT NOT NULL,
      title_kr TEXT NOT NULL,
      description_en TEXT NOT NULL,
      description_kr TEXT NOT NULL,
      champion_team_id TEXT REFERENCES teams(id),
      mvp_name TEXT
    );

    CREATE TABLE IF NOT EXISTS board_posts (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      author_id TEXT REFERENCES members(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      author_team_id TEXT,
      source_name TEXT,
      source_url TEXT UNIQUE,
      image_url TEXT,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      is_auto_news INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      published_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS board_likes (
      post_id TEXT NOT NULL REFERENCES board_posts(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (post_id, member_id)
    );

    CREATE TABLE IF NOT EXISTS board_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES board_posts(id) ON DELETE CASCADE,
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS news_sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ran_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      status TEXT NOT NULL,
      added_count INTEGER NOT NULL DEFAULT 0,
      sources_checked INTEGER NOT NULL DEFAULT 0,
      message TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS donations (
      id TEXT PRIMARY KEY,
      donor_name TEXT NOT NULL,
      note_en TEXT NOT NULL DEFAULT '2027 Season Supporter',
      note_kr TEXT NOT NULL DEFAULT '2027 시즌 후원 감사',
      donated_at TEXT NOT NULL DEFAULT '2027-01',
      display_order INTEGER NOT NULL DEFAULT 100,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS pro_leaderboards (
      tour_key TEXT PRIMARY KEY,
      tour_name TEXT NOT NULL,
      event_name TEXT NOT NULL,
      course_name TEXT NOT NULL DEFAULT '',
      status_text TEXT NOT NULL DEFAULT '',
      event_date TEXT NOT NULL DEFAULT '',
      leaders_json TEXT NOT NULL DEFAULT '[]',
      schedule_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_members_team ON members(team_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_board_posts_category ON board_posts(category);
    CREATE INDEX IF NOT EXISTS idx_board_posts_published ON board_posts(published_at DESC);
  `);

  // Safe additive migration for GHIN fields on existing SQLite DBs
  const memberCols = db.prepare('PRAGMA table_info(members)').all() as { name: string }[];
  const colNames = new Set(memberCols.map((c) => c.name));
  const ghinCols: [string, string][] = [
    ['ghin_number', "TEXT NOT NULL DEFAULT ''"],
    ['ghin_index', 'REAL'],
    ['ghin_club', "TEXT NOT NULL DEFAULT 'OCGB Korean Golf League (SCGA)'"],
    ['ghin_expire_date', "TEXT NOT NULL DEFAULT ''"],
    ['ghin_last_synced', "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [col, def] of ghinCols) {
    if (!colNames.has(col)) {
      db.exec(`ALTER TABLE members ADD COLUMN ${col} ${def};`);
    }
  }

  // Safe additive migration for board_posts news_tag & news_lang
  const postCols = db.prepare('PRAGMA table_info(board_posts)').all() as { name: string }[];
  const postColNames = new Set(postCols.map((c) => c.name));
  if (!postColNames.has('news_tag')) {
    db.exec("ALTER TABLE board_posts ADD COLUMN news_tag TEXT NOT NULL DEFAULT '';");
  }
  if (!postColNames.has('news_lang')) {
    db.exec("ALTER TABLE board_posts ADD COLUMN news_lang TEXT NOT NULL DEFAULT 'en';");
  }

  // Safe additive migration for pro_leaderboards schedule_json
  const lbCols = db.prepare('PRAGMA table_info(pro_leaderboards)').all() as { name: string }[];
  const lbColNames = new Set(lbCols.map((c) => c.name));
  if (!lbColNames.has('schedule_json')) {
    db.exec("ALTER TABLE pro_leaderboards ADD COLUMN schedule_json TEXT NOT NULL DEFAULT '[]';");
  }
}
