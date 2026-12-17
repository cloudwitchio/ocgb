# OCGB Korean Golf League — Full-Stack Web Platform

Official web application for **OCGB Korean Golf League (Orange County, California)**.
Built with **React + TypeScript + Tailwind CSS v4** frontend and **Express + Node 22 Built-in SQLite (`node:sqlite`)** backend, packaged as a single-process server for ultra-low-cost hosting.

## Key Features
- **Season Dashboard & Standings**: Team Standings (Guardian Cup 4 teams), Individual Standings, Upcoming Tournament card, Recent Results banner, and Four Guardian Teams showcase.
- **50 Members Directory & WITB**: Searchable/filterable roster of all 50 active members across White Tigers (백호), Blue Dragons (청룡), Red Phoenix (주작), and Black Tortoises (현무), complete with profile photos and full *What's In The Bag* (WITB) equipment specs + inline editing & photo upload.
- **Real Authentication + 30-Day Auto-Login**: Salted `scrypt` password hashing, SQLite-backed sessions, and HttpOnly Remember-Me cookies.
- **Bilingual (English / 한국어) + Senior-Friendly UX**: One-tap `EN / 한국어` language switcher, `A / A+` Large Text toggle, and a thumb-friendly mobile bottom navigation bar.
- **Photo Gallery**: Albums, full-screen Lightbox, real image upload (`uploads/`), likes, and comments.
- **History & Past Leadership (역대 운영진)**: 1st–4th Executive Boards by term, quotes, contributions, and league heritage timeline.
- **Automated Daily Golf News + Community Board**: `node-cron` runs daily at **7:00 AM PT (`America/Los_Angeles`)** to fetch deduplicated golf news from external RSS feeds (ESPN Golf, Golf.com, Golfweek, PGA Tour) and post directly to the club board.

## Local Development & Running
```bash
npm install
npm run build
npm start
```
Then open **http://localhost:3000** (or `npm run dev` for hot-reloading Vite + API dev mode).

### Demo Accounts (Password: `ocgb2025`)
- Admin / President: `daniel.kim@ocgbgolf.org`
- Team Captain: `justin.park@ocgbgolf.org`

## Production Deployment (Single Container / VPS)
Because the backend uses Node 22's built-in `node:sqlite` (zero native compilation) and serves the compiled `dist/` React app, deploying to any Linux host or Docker platform requires just mounting persistent storage for `data/` and `uploads/`:
```bash
docker build -t ocgb-web .
docker run -d -p 3000:3000 -v ocgb_data:/app/data -v ocgb_uploads:/app/uploads ocgb-web
```
