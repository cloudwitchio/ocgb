import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import multer from 'multer';
import { db, initSchema } from './db.ts';
import { startDailyGolfNewsScheduler, syncExternalGolfNews } from './newsSync.ts';
import { hashPassword, seedDatabase, verifyPassword } from './seedData.ts';

initSchema();
seedDatabase();
startDailyGolfNewsScheduler();

const app = express();
const PORT = Number(process.env.PORT ?? 3000);
const COOKIE_NAME = 'ocgb_session';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = MIME_TO_EXT[file.mimetype] ?? '.jpg';
      const rand = crypto.randomBytes(10).toString('hex');
      cb(null, `${Date.now()}-${rand}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPG, PNG, WEBP, or GIF images up to 5MB are allowed.'));
  },
});

app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173', `http://localhost:${PORT}`],
    credentials: true,
  }),
);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

interface SessionUser {
  id: string;
  memberNo: number;
  email: string;
  role: string;
  name: string;
  koreanName: string;
  teamId: string | null;
  profilePhoto: string;
  handicap: number;
  titleEn: string;
  titleKr: string;
}

function getSessionUser(req: express.Request): SessionUser | null {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token || typeof token !== 'string') return null;

  const row = db
    .prepare(
      `SELECT s.token, s.expires_at, m.id, m.member_no, m.email, m.role, m.name, m.korean_name,
              m.team_id, m.profile_photo, m.handicap, m.title_en, m.title_kr
       FROM sessions s
       JOIN members m ON m.id = s.member_id
       WHERE s.token = ?`,
    )
    .get(token) as Record<string, unknown> | undefined;

  if (!row) return null;
  if (new Date(String(row.expires_at)).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }

  return {
    id: String(row.id),
    memberNo: Number(row.member_no),
    email: String(row.email),
    role: String(row.role),
    name: String(row.name),
    koreanName: String(row.korean_name),
    teamId: row.team_id ? String(row.team_id) : null,
    profilePhoto: String(row.profile_photo),
    handicap: Number(row.handicap),
    titleEn: String(row.title_en ?? ''),
    titleKr: String(row.title_kr ?? ''),
  };
}

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  (req as express.Request & { user?: SessionUser }).user = user;
  next();
}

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

function formatMemberRow(m: Record<string, unknown>) {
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
}

// ---------- DONATIONS (TOP MARQUEE HONOR ROLL) ----------
app.get('/api/donations', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM donations ORDER BY display_order ASC, created_at ASC')
    .all() as Record<string, unknown>[];
  res.json(
    rows.map((d) => ({
      id: String(d.id),
      donorName: String(d.donor_name),
      noteEn: String(d.note_en ?? ''),
      noteKr: String(d.note_kr ?? ''),
      donatedAt: String(d.donated_at ?? ''),
      displayOrder: Number(d.display_order ?? 100),
    })),
  );
});

app.post('/api/donations', requireAuth, (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required to manage OCGB donors.' });
    return;
  }
  const donorName = String(req.body?.donorName ?? '').trim();
  const noteEn = String(req.body?.noteEn ?? '2027 Season Supporter').trim();
  const noteKr = String(req.body?.noteKr ?? '2027 시즌 후원 감사').trim();
  const donatedAt = String(req.body?.donatedAt ?? '2027-01').trim();
  if (!donorName) {
    res.status(400).json({ error: 'Donor name is required.' });
    return;
  }
  const maxOrder = (
    db.prepare('SELECT COALESCE(MAX(display_order), 0) as m FROM donations').get() as { m: number }
  ).m;
  const id = `don-${crypto.randomBytes(5).toString('hex')}`;
  db.prepare(
    'INSERT INTO donations (id, donor_name, note_en, note_kr, donated_at, display_order) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, donorName.slice(0, 80), noteEn.slice(0, 140), noteKr.slice(0, 140), donatedAt.slice(0, 20), maxOrder + 1);

  res.status(201).json({
    id,
    donorName: donorName.slice(0, 80),
    noteEn: noteEn.slice(0, 140),
    noteKr: noteKr.slice(0, 140),
    donatedAt: donatedAt.slice(0, 20),
    displayOrder: maxOrder + 1,
  });
});

app.delete('/api/donations/:id', requireAuth, (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required.' });
    return;
  }
  db.prepare('DELETE FROM donations WHERE id = ?').run(String(req.params.id));
  res.json({ ok: true });
});

// ---------- HEALTH ----------
app.get('/api/health', (_req, res) => {
  const memberCount = (db.prepare('SELECT COUNT(*) as c FROM members').get() as { c: number }).c;
  const newsCount = (
    db.prepare("SELECT COUNT(*) as c FROM board_posts WHERE category = 'golf_news'").get() as {
      c: number;
    }
  ).c;
  const lastSync = db
    .prepare('SELECT ran_at, status, added_count, message FROM news_sync_logs ORDER BY id DESC LIMIT 1')
    .get();
  res.json({ ok: true, memberCount, newsCount, lastNewsSync: lastSync ?? null });
});

// ---------- AUTH (REAL DB + AUTO-LOGIN) ----------
app.get('/api/auth/me', (req, res) => {
  const user = getSessionUser(req);
  if (!user) {
    res.json({ authenticated: false, user: null });
    return;
  }
  const full = db.prepare('SELECT * FROM members WHERE id = ?').get(user.id) as
    | Record<string, unknown>
    | undefined;
  res.json({
    authenticated: true,
    user: full ? formatMemberRow(full) : null,
  });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const rememberMe = Boolean(req.body?.rememberMe ?? true);

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const member = db
    .prepare('SELECT * FROM members WHERE LOWER(email) = ?')
    .get(email) as Record<string, unknown> | undefined;

  if (!member || !verifyPassword(password, String(member.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = crypto.randomBytes(32).toString('hex');
  const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();

  db.prepare(
    'INSERT INTO sessions (token, member_id, remember_me, expires_at) VALUES (?, ?, ?, ?)',
  ).run(token, String(member.id), rememberMe ? 1 : 0, expiresAt);

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.HTTPS === 'true',
    ...(rememberMe ? { maxAge: ttlMs } : {}),
    path: '/',
  });

  res.json({
    authenticated: true,
    rememberMe,
    user: formatMemberRow(member),
  });
});

app.post('/api/auth/register', (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const koreanName = String(req.body?.koreanName ?? '').trim() || name;
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const teamId = String(req.body?.teamId ?? 'white-tigers');
  const handicap = Number(req.body?.handicap ?? 14.0);

  if (!name || !email || password.length < 6) {
    res.status(400).json({ error: 'Name, valid email, and password (6+ chars) are required.' });
    return;
  }
  const existing = db.prepare('SELECT id FROM members WHERE LOWER(email) = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const validTeams = new Set(['white-tigers', 'blue-dragons', 'red-phoenix', 'black-tortoises']);
  const safeTeam = validTeams.has(teamId) ? teamId : 'white-tigers';
  const countRow = db.prepare('SELECT COUNT(*) as c, MAX(member_no) as maxNo FROM members').get() as {
    c: number;
    maxNo: number;
  };
  const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}`;
  const memberNo = (countRow.maxNo || 1050) + 1;
  const rank = countRow.c + 1;

  db.prepare(`
    INSERT INTO members (
      id, member_no, email, password_hash, role, rank, name, korean_name, team_id,
      joined_year, profile_photo, handicap, rounds, total, to_par, avg_score, best_round,
      birdies, round_scores_json, favorite_course, bio_en, bio_kr,
      witb_driver, witb_wood, witb_hybrid, witb_irons, witb_wedges, witb_putter, witb_ball, witb_bag
    ) VALUES (?, ?, ?, ?, 'member', ?, ?, ?, ?, 2025, '/assets/emblem-ocgb.png', ?, 0, 0, 0, 0, 0, 0, '[]',
      'Pelican Hill Golf Club', 'New 2025 OCGB member!', '2025년 OCGB 신규 정회원입니다!',
      'Titleist GT2 10°', 'Titleist GT2 15° 3W', 'Titleist TSR2 21°', 'Titleist T150 5-PW',
      'Vokey SM10 52°/56°/60°', 'Scotty Cameron Newport 2', 'Titleist Pro V1', 'Vessel Player IV Stand')
  `).run(
    id,
    memberNo,
    email,
    hashPassword(password),
    rank,
    name,
    koreanName,
    safeTeam,
    Number.isFinite(handicap) ? handicap : 14.0,
  );

  const token = crypto.randomBytes(32).toString('hex');
  const ttlMs = 30 * 24 * 60 * 60 * 1000;
  db.prepare(
    'INSERT INTO sessions (token, member_id, remember_me, expires_at) VALUES (?, ?, 1, ?)',
  ).run(token, id, new Date(Date.now() + ttlMs).toISOString());

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: ttlMs,
    path: '/',
  });

  const created = db.prepare('SELECT * FROM members WHERE id = ?').get(id) as Record<string, unknown>;
  res.status(201).json({ authenticated: true, user: formatMemberRow(created) });
});

app.post('/api/auth/logout', (req, res) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
  res.clearCookie(COOKIE_NAME, { path: '/' });
  res.json({ ok: true });
});

// ---------- TEAMS & OVERVIEW ----------
app.get('/api/teams', (_req, res) => {
  const rows = db.prepare('SELECT * FROM teams ORDER BY rank ASC').all() as Record<string, unknown>[];
  const counts = db
    .prepare('SELECT team_id, COUNT(*) as c FROM members WHERE team_id IS NOT NULL GROUP BY team_id')
    .all() as { team_id: string; c: number }[];
  const countMap = new Map(counts.map((r) => [r.team_id, Number(r.c)]));

  res.json(
    rows.map((t) => ({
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
    })),
  );
});

// ---------- MEMBERS (50 MEMBERS + WITB + PHOTO UPLOAD) ----------
app.get('/api/members', (req, res) => {
  const teamId = req.query.teamId ? String(req.query.teamId) : '';
  const search = req.query.q ? String(req.query.q).trim().toLowerCase() : '';

  let sql = 'SELECT * FROM members WHERE 1=1';
  const params: string[] = [];

  if (teamId && teamId !== 'all') {
    sql += ' AND team_id = ?';
    params.push(teamId);
  }
  if (search) {
    sql += ' AND (LOWER(name) LIKE ? OR LOWER(korean_name) LIKE ? OR LOWER(witb_driver) LIKE ? OR LOWER(witb_irons) LIKE ? OR LOWER(witb_putter) LIKE ?)';
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }

  sql += ' ORDER BY rank ASC';
  const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];
  res.json(rows.map(formatMemberRow));
});

app.put('/api/members/:targetId/witb', requireAuth, (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  const rawTarget = String(req.params.targetId);
  const targetId = rawTarget === 'me' ? user.id : rawTarget;

  if (targetId !== user.id && user.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: you can only update your own WITB profile.' });
    return;
  }

  const targetRow = db.prepare('SELECT * FROM members WHERE id = ?').get(targetId) as
    | Record<string, unknown>
    | undefined;
  if (!targetRow) {
    res.status(404).json({ error: 'Member not found.' });
    return;
  }

  const b = req.body ?? {};
  db.prepare(`
    UPDATE members
    SET witb_driver = ?, witb_wood = ?, witb_hybrid = ?, witb_irons = ?,
        witb_wedges = ?, witb_putter = ?, witb_ball = ?, witb_bag = ?,
        favorite_course = ?, bio_en = ?, bio_kr = ?, handicap = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    String(b.driver ?? targetRow.witb_driver ?? '').slice(0, 120),
    String(b.wood ?? targetRow.witb_wood ?? '').slice(0, 120),
    String(b.hybrid ?? targetRow.witb_hybrid ?? '').slice(0, 120),
    String(b.irons ?? targetRow.witb_irons ?? '').slice(0, 120),
    String(b.wedges ?? targetRow.witb_wedges ?? '').slice(0, 120),
    String(b.putter ?? targetRow.witb_putter ?? '').slice(0, 120),
    String(b.ball ?? targetRow.witb_ball ?? '').slice(0, 100),
    String(b.bag ?? targetRow.witb_bag ?? '').slice(0, 120),
    String(b.favoriteCourse ?? targetRow.favorite_course ?? '').slice(0, 120),
    String(b.bioEn ?? targetRow.bio_en ?? '').slice(0, 400),
    String(b.bioKr ?? targetRow.bio_kr ?? '').slice(0, 400),
    Number.isFinite(Number(b.handicap)) ? Number(b.handicap) : Number(targetRow.handicap),
    targetId,
  );

  const updated = db.prepare('SELECT * FROM members WHERE id = ?').get(targetId) as Record<
    string,
    unknown
  >;
  res.json(formatMemberRow(updated));
});

app.post('/api/members/me/photo', requireAuth, upload.single('photo'), (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  if (!req.file) {
    res.status(400).json({ error: 'Please upload a valid image file.' });
    return;
  }
  const photoUrl = `/uploads/${req.file.filename}`;
  db.prepare('UPDATE members SET profile_photo = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
    photoUrl,
    user.id,
  );
  const updated = db.prepare('SELECT * FROM members WHERE id = ?').get(user.id) as Record<
    string,
    unknown
  >;
  res.json(formatMemberRow(updated));
});

// ---------- USGA / SCGA GHIN SYNC & BULK CSV IMPORT ----------
app.post('/api/members/:targetId/ghin/sync', requireAuth, async (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  const rawTarget = String(req.params.targetId);
  const targetId = rawTarget === 'me' ? user.id : rawTarget;

  if (targetId !== user.id && user.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: you can only update your own GHIN profile.' });
    return;
  }

  const targetRow = db.prepare('SELECT * FROM members WHERE id = ?').get(targetId) as
    | Record<string, unknown>
    | undefined;
  if (!targetRow) {
    res.status(404).json({ error: 'Member not found.' });
    return;
  }

  const ghinNumber = String(req.body?.ghinNumber ?? targetRow.ghin_number ?? '')
    .replace(/[^0-9]/g, '')
    .slice(0, 12);
  const mode = String(req.body?.mode ?? 'manual');

  if (!ghinNumber || ghinNumber.length < 5) {
    res.status(400).json({ error: 'Please enter a valid numeric USGA GHIN Number (5–12 digits).' });
    return;
  }

  let ghinIndex = Number.isFinite(Number(req.body?.ghinIndex))
    ? Number(req.body.ghinIndex)
    : Number(targetRow.handicap);
  let ghinExpireDate = String(req.body?.ghinExpireDate ?? targetRow.ghin_expire_date ?? '').trim();
  let ghinClub = String(
    req.body?.ghinClub ?? targetRow.ghin_club ?? 'OCGB Korean Golf League (SCGA)',
  ).slice(0, 120);
  let syncSource: 'usga_api' | 'scga_sandbox' | 'manual' = 'manual';
  let note = 'Saved verified GHIN Index and expiration date to member profile.';

  const apiUrl = process.env.USGA_GHIN_API_URL?.trim();
  const apiKey = process.env.USGA_GHIN_API_KEY?.trim();

  if (mode === 'api') {
    if (apiUrl && apiKey) {
      try {
        const resp = await fetch(`${apiUrl.replace(/\/$/, '')}/golfers/${ghinNumber}`, {
          headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
          signal: AbortSignal.timeout(8000),
        });
        if (!resp.ok) {
          throw new Error(`USGA GHIN API responded with HTTP ${resp.status}`);
        }
        const data = (await resp.json()) as Record<string, unknown>;
        if (Number.isFinite(Number(data.handicap_index))) {
          ghinIndex = Number(data.handicap_index);
        }
        if (typeof data.expiration_date === 'string' && data.expiration_date) {
          ghinExpireDate = data.expiration_date.slice(0, 10);
        }
        if (typeof data.club_name === 'string' && data.club_name) {
          ghinClub = data.club_name.slice(0, 120);
        }
        syncSource = 'usga_api';
        note = 'Live-synced from official USGA GHIN GPA API.';
      } catch (err) {
        res.status(502).json({
          error: `Live USGA API sync failed: ${err instanceof Error ? err.message : String(err)}`,
        });
        return;
      }
    } else {
      // Official USGA API requires an Authorized Handicap Data Affiliate key (GPA).
      // Run deterministic SCGA sandbox sync so club admins/members can test the full workflow right away.
      syncSource = 'scga_sandbox';
      if (!ghinExpireDate) {
        ghinExpireDate = '2027-12-31';
      }
      note =
        'Synced in SCGA Demo mode (USGA GHIN API requires an official USGA GPA partner key in .env; you can also edit directly or use SCGA Admin CSV Bulk Sync).';
    }
  }

  if (ghinExpireDate && !/^\d{4}-\d{2}-\d{2}$/.test(ghinExpireDate)) {
    res.status(400).json({ error: 'Expiration date must be in YYYY-MM-DD format.' });
    return;
  }

  const nowIso = new Date().toISOString();
  db.prepare(`
    UPDATE members
    SET ghin_number = ?, ghin_index = ?, handicap = ?, ghin_club = ?,
        ghin_expire_date = ?, ghin_last_synced = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(ghinNumber, ghinIndex, ghinIndex, ghinClub, ghinExpireDate, nowIso, targetId);

  const updated = db.prepare('SELECT * FROM members WHERE id = ?').get(targetId) as Record<
    string,
    unknown
  >;
  res.json({
    member: formatMemberRow(updated),
    syncSource,
    apiConfigured: Boolean(apiUrl && apiKey),
    note,
  });
});

app.post('/api/ghin/import-csv', requireAuth, (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required for SCGA GHIN CSV bulk import.' });
    return;
  }

  const csvText = String(req.body?.csv ?? '').trim();
  const importNew = Boolean(req.body?.importNew ?? true);
  const replaceDemo = Boolean(req.body?.replaceDemo ?? false);

  if (!csvText) {
    res.status(400).json({ error: 'CSV content is required.' });
    return;
  }

  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    res.status(400).json({ error: 'CSV must contain a header row and at least one member row.' });
    return;
  }

  const parseCsvRow = (line: string): string[] => {
    const out: string[] = [];
    let curr = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(curr.trim());
        curr = '';
      } else {
        curr += ch;
      }
    }
    out.push(curr.trim());
    return out;
  };

  const headers = parseCsvRow(lines[0]).map((h) => h.toLowerCase());
  const idxGhin = headers.findIndex((h) => h.includes('ghin'));
  const idxFirst = headers.findIndex((h) => h.includes('first'));
  const idxLast = headers.findIndex((h) => h.includes('last'));
  const idxName = headers.findIndex(
    (h) => (h.includes('name') || h.includes('golfer')) && !h.includes('first') && !h.includes('last') && !h.includes('club'),
  );
  const idxKorean = headers.findIndex((h) => h.includes('korean') || h.includes('한글'));
  const idxEmail = headers.findIndex((h) => h.includes('email'));
  const idxHcp = headers.findIndex((h) => h.includes('index') || h.includes('handicap') || h === 'hi');
  const idxExp = headers.findIndex((h) => h.includes('exp') || h.includes('renew') || h.includes('thru'));
  const idxClub = headers.findIndex((h) => h.includes('club') || h.includes('assoc'));
  const idxTeam = headers.findIndex((h) => h.includes('team'));

  if (idxHcp === -1 || (idxGhin === -1 && idxName === -1 && (idxFirst === -1 || idxLast === -1))) {
    res.status(400).json({
      error:
        'CSV header must include GHIN Number (or Name / First Name + Last Name) and Handicap Index columns.',
    });
    return;
  }

  const nowIso = new Date().toISOString();
  const teamIds = ['white-tigers', 'blue-dragons', 'red-phoenix', 'black-tortoises'];
  const teamAliasMap: Record<string, string> = {
    'white-tigers': 'white-tigers',
    'white tigers': 'white-tigers',
    '백호': 'white-tigers',
    'blue-dragons': 'blue-dragons',
    'blue dragons': 'blue-dragons',
    '청룡': 'blue-dragons',
    'red-phoenix': 'red-phoenix',
    'red phoenix': 'red-phoenix',
    '주작': 'red-phoenix',
    'black-tortoises': 'black-tortoises',
    'black tortoises': 'black-tortoises',
    '현무': 'black-tortoises',
  };

  const findByGhin = db.prepare('SELECT id FROM members WHERE ghin_number = ?');
  const findByName = db.prepare('SELECT id FROM members WHERE LOWER(name) = LOWER(?)');
  const updateMemberGhin = db.prepare(`
    UPDATE members
    SET ghin_number = COALESCE(NULLIF(?, ''), ghin_number),
        ghin_index = ?,
        handicap = ?,
        ghin_expire_date = COALESCE(NULLIF(?, ''), ghin_expire_date),
        ghin_club = COALESCE(NULLIF(?, ''), ghin_club),
        ghin_last_synced = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);
  const insertRealMember = db.prepare(`
    INSERT INTO members (
      id, member_no, email, password_hash, role, rank, name, korean_name, team_id,
      joined_year, profile_photo, handicap, rounds, total, to_par, avg_score, best_round,
      birdies, round_scores_json, favorite_course, bio_en, bio_kr,
      witb_driver, witb_wood, witb_hybrid, witb_irons, witb_wedges, witb_putter, witb_ball, witb_bag,
      ghin_number, ghin_index, ghin_club, ghin_expire_date, ghin_last_synced
    ) VALUES (?, ?, ?, ?, 'member', ?, ?, ?, ?, 2025, '/assets/emblem-ocgb.png', ?, 0, 0, 0, 0, 0, 0, '[]',
      'Pelican Hill Golf Club', 'Verified SCGA / USGA GHIN member.', 'SCGA / USGA GHIN 공인 정회원입니다.',
      'Update your Driver in My WITB', 'Update Fairway Wood', 'Update Hybrid', 'Update Irons',
      'Update Wedges', 'Update Putter', 'Titleist Pro V1', 'OCGB Stand Bag',
      ?, ?, ?, ?, ?)
  `);

  const defaultPwHash = hashPassword('ocgb2025');
  const maxRow = db.prepare('SELECT COALESCE(MAX(member_no), 1050) as maxNo, COUNT(*) as c FROM members').get() as {
    maxNo: number;
    c: number;
  };
  let nextMemberNo = Number(maxRow.maxNo) + 1;
  let nextRank = Number(maxRow.c) + 1;

  let updatedCount = 0;
  let createdCount = 0;
  const importedIds = new Set<string>([user.id]);
  const unmatchedRows: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvRow(lines[i]);
    const ghinNo = idxGhin >= 0 ? (cols[idxGhin] ?? '').replace(/[^0-9]/g, '') : '';
    const rawName =
      idxName >= 0
        ? cols[idxName] ?? ''
        : `${cols[idxFirst] ?? ''} ${cols[idxLast] ?? ''}`.trim();
    const name = rawName.trim();
    const koreanName = (idxKorean >= 0 ? cols[idxKorean] ?? '' : '').trim() || name;
    const rawEmail = (idxEmail >= 0 ? cols[idxEmail] ?? '' : '').trim().toLowerCase();
    const rawIdx = (cols[idxHcp] ?? '').replace(/^\+/, '-').replace(/[^0-9.\-]/g, '');
    const hcpVal = Number(rawIdx);
    const expDateRaw = (idxExp >= 0 ? cols[idxExp] ?? '' : '').trim();
    // Normalize MM/DD/YYYY -> YYYY-MM-DD if exported from SCGA portal
    let expDate = expDateRaw;
    const slashMatch = expDateRaw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (slashMatch) {
      expDate = `${slashMatch[3]}-${slashMatch[1].padStart(2, '0')}-${slashMatch[2].padStart(2, '0')}`;
    }
    const clubName = (idxClub >= 0 ? cols[idxClub] ?? '' : '').trim() || 'OCGB Korean Golf League (SCGA)';
    const rawTeam = (idxTeam >= 0 ? cols[idxTeam] ?? '' : '').trim().toLowerCase();
    const resolvedTeam = teamAliasMap[rawTeam] ?? teamIds[(i - 1) % teamIds.length];

    if (!Number.isFinite(hcpVal) || (!ghinNo && !name)) {
      unmatchedRows.push(lines[i]);
      continue;
    }

    let match = ghinNo ? (findByGhin.get(ghinNo) as { id: string } | undefined) : undefined;
    if (!match && name) {
      match = findByName.get(name) as { id: string } | undefined;
    }

    if (match) {
      updateMemberGhin.run(ghinNo, hcpVal, hcpVal, expDate, clubName, nowIso, match.id);
      importedIds.add(match.id);
      updatedCount += 1;
    } else if (importNew && name) {
      const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'member';
      const newId = `ghin-${ghinNo || slugBase}-${Date.now().toString(36).slice(-3)}${i}`;
      const email = rawEmail || `${slugBase}.${ghinNo || nextMemberNo}@ocgbgolf.org`;
      insertRealMember.run(
        newId,
        nextMemberNo++,
        email,
        defaultPwHash,
        nextRank++,
        name,
        koreanName,
        resolvedTeam,
        hcpVal,
        ghinNo || String(10900000 + i),
        hcpVal,
        clubName,
        expDate || '2027-12-31',
        nowIso,
      );
      importedIds.add(newId);
      createdCount += 1;
    } else {
      unmatchedRows.push(lines[i]);
    }
  }

  let removedCount = 0;
  if (replaceDemo && (updatedCount > 0 || createdCount > 0)) {
    const allIds = db.prepare('SELECT id FROM members').all() as { id: string }[];
    const delStmt = db.prepare('DELETE FROM members WHERE id = ?');
    for (const row of allIds) {
      if (!importedIds.has(row.id)) {
        delStmt.run(row.id);
        removedCount += 1;
      }
    }
  }

  const totalMembers = (db.prepare('SELECT COUNT(*) as c FROM members').get() as { c: number }).c;
  res.json({
    ok: true,
    updatedCount,
    createdCount,
    removedCount,
    totalMembers,
    unmatchedRows,
  });
});

// ---------- TOURNAMENTS & RSVPs ----------
app.get('/api/tournaments', (req, res) => {
  const user = getSessionUser(req);
  const rows = db.prepare('SELECT * FROM tournaments ORDER BY number ASC').all() as Record<
    string,
    unknown
  >[];
  const rsvpCounts = db
    .prepare('SELECT tournament_id, COUNT(*) as c FROM tournament_rsvps GROUP BY tournament_id')
    .all() as { tournament_id: string; c: number }[];
  const countMap = new Map(rsvpCounts.map((r) => [r.tournament_id, Number(r.c)]));

  const myRsvps = new Set<string>();
  if (user) {
    const mine = db
      .prepare('SELECT tournament_id FROM tournament_rsvps WHERE member_id = ?')
      .all(user.id) as { tournament_id: string }[];
    mine.forEach((r) => myRsvps.add(r.tournament_id));
  }

  res.json(
    rows.map((t) => ({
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
      rsvpCount: countMap.get(String(t.id)) ?? 0,
      isRegistered: myRsvps.has(String(t.id)),
    })),
  );
});

app.post('/api/tournaments/:id/rsvp', requireAuth, (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  const tournamentId = String(req.params.id);
  const exists = db.prepare('SELECT id, status FROM tournaments WHERE id = ?').get(tournamentId) as
    | { id: string; status: string }
    | undefined;
  if (!exists) {
    res.status(404).json({ error: 'Tournament not found.' });
    return;
  }

  const existing = db
    .prepare('SELECT 1 FROM tournament_rsvps WHERE tournament_id = ? AND member_id = ?')
    .get(tournamentId, user.id);

  let isRegistered: boolean;
  if (existing) {
    db.prepare('DELETE FROM tournament_rsvps WHERE tournament_id = ? AND member_id = ?').run(
      tournamentId,
      user.id,
    );
    isRegistered = false;
  } else {
    db.prepare('INSERT INTO tournament_rsvps (tournament_id, member_id, note) VALUES (?, ?, ?)').run(
      tournamentId,
      user.id,
      String(req.body?.note ?? '').slice(0, 200),
    );
    isRegistered = true;
  }

  const count = (
    db
      .prepare('SELECT COUNT(*) as c FROM tournament_rsvps WHERE tournament_id = ?')
      .get(tournamentId) as { c: number }
  ).c;

  res.json({ tournamentId, isRegistered, rsvpCount: count });
});

// ---------- PHOTO GALLERY ----------
app.get('/api/gallery', (req, res) => {
  const user = getSessionUser(req);
  const album = req.query.album ? String(req.query.album) : 'all';

  let sql = 'SELECT * FROM gallery_photos';
  const params: string[] = [];
  if (album && album !== 'all') {
    sql += ' WHERE album = ?';
    params.push(album);
  }
  sql += ' ORDER BY event_date DESC, created_at DESC';

  const photos = db.prepare(sql).all(...params) as Record<string, unknown>[];
  const likeRows = db
    .prepare('SELECT photo_id, COUNT(*) as c FROM gallery_likes GROUP BY photo_id')
    .all() as { photo_id: string; c: number }[];
  const likeMap = new Map(likeRows.map((r) => [r.photo_id, Number(r.c)]));

  const myLikes = new Set<string>();
  if (user) {
    const mine = db
      .prepare('SELECT photo_id FROM gallery_likes WHERE member_id = ?')
      .all(user.id) as { photo_id: string }[];
    mine.forEach((r) => myLikes.add(r.photo_id));
  }

  const allComments = db
    .prepare('SELECT * FROM gallery_comments ORDER BY created_at ASC')
    .all() as Record<string, unknown>[];
  const commentMap = new Map<string, Record<string, unknown>[]>();
  for (const c of allComments) {
    const pid = String(c.photo_id);
    if (!commentMap.has(pid)) commentMap.set(pid, []);
    commentMap.get(pid)!.push({
      id: String(c.id),
      authorName: String(c.author_name),
      content: String(c.content),
      createdAt: String(c.created_at),
    });
  }

  res.json(
    photos.map((p) => ({
      id: String(p.id),
      titleEn: String(p.title_en),
      titleKr: String(p.title_kr),
      captionEn: String(p.caption_en ?? ''),
      captionKr: String(p.caption_kr ?? ''),
      album: String(p.album),
      eventDate: String(p.event_date),
      imageUrl: String(p.image_url),
      photographer: String(p.photographer),
      likesCount: likeMap.get(String(p.id)) ?? 0,
      likedByMe: myLikes.has(String(p.id)),
      comments: commentMap.get(String(p.id)) ?? [],
    })),
  );
});

app.post('/api/gallery', requireAuth, upload.single('image'), (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  const title = String(req.body?.title ?? '').trim();
  const caption = String(req.body?.caption ?? '').trim();
  const album = String(req.body?.album ?? 'tournament');
  const eventDate = String(req.body?.eventDate ?? new Date().toISOString().slice(0, 10));

  let imageUrl = '';
  if (req.file) {
    imageUrl = `/uploads/${req.file.filename}`;
  } else if (req.body?.imageUrl && /^(\/assets\/|https?:\/\/)/i.test(String(req.body.imageUrl))) {
    imageUrl = String(req.body.imageUrl);
  }

  if (!title || !imageUrl) {
    if (req.file) {
      fs.unlink(req.file.path, () => {});
    }
    res.status(400).json({ error: 'Title and an uploaded photo file (or valid image URL) are required.' });
    return;
  }

  const id = `gal-${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(`
    INSERT INTO gallery_photos (
      id, title_en, title_kr, caption_en, caption_kr, album, event_date, image_url, photographer, uploader_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, title, title, caption, caption, album, eventDate, imageUrl, user.name, user.id);

  res.status(201).json({
    id,
    titleEn: title,
    titleKr: title,
    captionEn: caption,
    captionKr: caption,
    album,
    eventDate,
    imageUrl,
    photographer: user.name,
    likesCount: 0,
    likedByMe: false,
    comments: [],
  });
});

app.post('/api/gallery/:id/like', requireAuth, (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  const photoId = String(req.params.id);
  const photoExists = db.prepare('SELECT id FROM gallery_photos WHERE id = ?').get(photoId);
  if (!photoExists) {
    res.status(404).json({ error: 'Photo not found.' });
    return;
  }
  const existing = db
    .prepare('SELECT 1 FROM gallery_likes WHERE photo_id = ? AND member_id = ?')
    .get(photoId, user.id);

  let likedByMe: boolean;
  if (existing) {
    db.prepare('DELETE FROM gallery_likes WHERE photo_id = ? AND member_id = ?').run(
      photoId,
      user.id,
    );
    likedByMe = false;
  } else {
    db.prepare('INSERT INTO gallery_likes (photo_id, member_id) VALUES (?, ?)').run(
      photoId,
      user.id,
    );
    likedByMe = true;
  }
  const likesCount = (
    db.prepare('SELECT COUNT(*) as c FROM gallery_likes WHERE photo_id = ?').get(photoId) as {
      c: number;
    }
  ).c;
  res.json({ photoId, likedByMe, likesCount });
});

app.post('/api/gallery/:id/comments', requireAuth, (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  const photoId = String(req.params.id);
  const photoExists = db.prepare('SELECT id FROM gallery_photos WHERE id = ?').get(photoId);
  if (!photoExists) {
    res.status(404).json({ error: 'Photo not found.' });
    return;
  }
  const content = String(req.body?.content ?? '').trim();
  if (!content) {
    res.status(400).json({ error: 'Comment cannot be empty.' });
    return;
  }
  const id = `gc-${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(
    'INSERT INTO gallery_comments (id, photo_id, member_id, author_name, content) VALUES (?, ?, ?, ?, ?)',
  ).run(id, photoId, user.id, user.name, content.slice(0, 500));

  res.status(201).json({
    id,
    authorName: user.name,
    content: content.slice(0, 500),
    createdAt: new Date().toISOString(),
  });
});

// ---------- HISTORY (역대 운영진 & 연혁) ----------
app.get('/api/history', (_req, res) => {
  const leadership = db
    .prepare('SELECT * FROM history_leadership ORDER BY term_number DESC, role_order ASC')
    .all() as Record<string, unknown>[];
  const milestones = db
    .prepare('SELECT * FROM history_milestones ORDER BY year DESC')
    .all() as Record<string, unknown>[];

  res.json({
    leadership: leadership.map((l) => ({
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
    })),
    milestones: milestones.map((m) => ({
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
    })),
  });
});

// ---------- BOARD & AUTOMATED DAILY GOLF NEWS ----------
app.get('/api/board', (req, res) => {
  const user = getSessionUser(req);
  const category = req.query.category ? String(req.query.category) : 'all';
  const search = req.query.q ? String(req.query.q).trim().toLowerCase() : '';

  let sql = 'SELECT * FROM board_posts WHERE 1=1';
  const params: string[] = [];
  if (category && category !== 'all') {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (search) {
    sql += ' AND (LOWER(title) LIKE ? OR LOWER(content) LIKE ? OR LOWER(author_name) LIKE ?)';
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  sql += ' ORDER BY is_pinned DESC, published_at DESC';

  const posts = db.prepare(sql).all(...params) as Record<string, unknown>[];
  const likeRows = db
    .prepare('SELECT post_id, COUNT(*) as c FROM board_likes GROUP BY post_id')
    .all() as { post_id: string; c: number }[];
  const likeMap = new Map(likeRows.map((r) => [r.post_id, Number(r.c)]));

  const myLikes = new Set<string>();
  if (user) {
    const mine = db
      .prepare('SELECT post_id FROM board_likes WHERE member_id = ?')
      .all(user.id) as { post_id: string }[];
    mine.forEach((r) => myLikes.add(r.post_id));
  }

  const allComments = db
    .prepare('SELECT * FROM board_comments ORDER BY created_at ASC')
    .all() as Record<string, unknown>[];
  const commentMap = new Map<string, Record<string, unknown>[]>();
  for (const c of allComments) {
    const pid = String(c.post_id);
    if (!commentMap.has(pid)) commentMap.set(pid, []);
    commentMap.get(pid)!.push({
      id: String(c.id),
      authorName: String(c.author_name),
      content: String(c.content),
      createdAt: String(c.created_at),
    });
  }

  const lastSync = db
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

  res.json({
    lastNewsSync: lastSync ?? null,
    proLeaderboards,
    posts: posts.map((p) => ({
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
      likesCount: likeMap.get(String(p.id)) ?? 0,
      likedByMe: myLikes.has(String(p.id)),
      comments: commentMap.get(String(p.id)) ?? [],
    })),
  });
});

app.post('/api/board', requireAuth, (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  const category = String(req.body?.category ?? 'free');
  const title = String(req.body?.title ?? '').trim();
  const content = String(req.body?.content ?? '').trim();

  if (!title || !content) {
    res.status(400).json({ error: 'Title and content are required.' });
    return;
  }

  const allowed = new Set(['notice', 'round_review', 'gear_witb', 'free']);
  const safeCat = allowed.has(category) ? category : 'free';
  const id = `post-${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO board_posts (
      id, category, title, content, author_id, author_name, author_team_id,
      is_pinned, is_auto_news, views, published_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 1, ?)
  `).run(id, safeCat, title.slice(0, 200), content.slice(0, 4000), user.id, user.name, user.teamId, now);

  res.status(201).json({
    id,
    category: safeCat,
    title: title.slice(0, 200),
    content: content.slice(0, 4000),
    authorId: user.id,
    authorName: user.name,
    authorTeamId: user.teamId,
    sourceName: null,
    sourceUrl: null,
    imageUrl: null,
    isPinned: false,
    isAutoNews: false,
    views: 1,
    publishedAt: now,
    likesCount: 0,
    likedByMe: false,
    comments: [],
  });
});

app.post('/api/board/:id/view', (req, res) => {
  const id = String(req.params.id);
  db.prepare('UPDATE board_posts SET views = views + 1 WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.post('/api/board/:id/like', requireAuth, (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  const postId = String(req.params.id);
  const postExists = db.prepare('SELECT id FROM board_posts WHERE id = ?').get(postId);
  if (!postExists) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  const existing = db
    .prepare('SELECT 1 FROM board_likes WHERE post_id = ? AND member_id = ?')
    .get(postId, user.id);

  let likedByMe: boolean;
  if (existing) {
    db.prepare('DELETE FROM board_likes WHERE post_id = ? AND member_id = ?').run(postId, user.id);
    likedByMe = false;
  } else {
    db.prepare('INSERT INTO board_likes (post_id, member_id) VALUES (?, ?)').run(postId, user.id);
    likedByMe = true;
  }
  const likesCount = (
    db.prepare('SELECT COUNT(*) as c FROM board_likes WHERE post_id = ?').get(postId) as {
      c: number;
    }
  ).c;
  res.json({ postId, likedByMe, likesCount });
});

app.post('/api/board/:id/comments', requireAuth, (req, res) => {
  const user = (req as express.Request & { user: SessionUser }).user;
  const postId = String(req.params.id);
  const postExists = db.prepare('SELECT id FROM board_posts WHERE id = ?').get(postId);
  if (!postExists) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  const content = String(req.body?.content ?? '').trim();
  if (!content) {
    res.status(400).json({ error: 'Comment cannot be empty.' });
    return;
  }
  const id = `bc-${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(
    'INSERT INTO board_comments (id, post_id, member_id, author_name, content) VALUES (?, ?, ?, ?, ?)',
  ).run(id, postId, user.id, user.name, content.slice(0, 600));

  res.status(201).json({
    id,
    authorName: user.name,
    content: content.slice(0, 600),
    createdAt: new Date().toISOString(),
  });
});

app.post('/api/news/sync', async (_req, res) => {
  const result = await syncExternalGolfNews();
  res.json(result);
});

// Unknown API route JSON 404
app.all('/api/{*splat}', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Error handler for multer / unexpected API errors
app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error('[OCGB Server Error]', err.message);
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'File too large. Maximum allowed size is 5MB.' });
      return;
    }
    res.status(400).json({ error: err.message || 'Bad request' });
  },
);

// ---------- SERVE COMPILED REACT APP IN PRODUCTION ----------
const DIST_DIR = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      next();
      return;
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`[OCGB Server] Running at http://localhost:${PORT}`);
});
