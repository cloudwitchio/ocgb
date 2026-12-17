import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  DollarSign,
  Flag,
  Lock,
  Mail,
  MapPin,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import { api, type Member, type TeamId, type Tournament } from '../types/api';
import { KoreanSealStamp } from './KoreanAccents';
import { assetUrl } from '../utils/assetUrl';

interface TournamentModalProps {
  lang: Lang;
  tournament: Tournament | null;
  currentUser: Member | null;
  onClose: () => void;
  onToggleRegister: (id: string) => Promise<void>;
  onRequireLogin: () => void;
}

export const TournamentModal: React.FC<TournamentModalProps> = ({
  lang,
  tournament,
  currentUser,
  onClose,
  onToggleRegister,
  onRequireLogin,
}) => {
  const tr = TRANSLATIONS[lang];
  const [busy, setBusy] = useState(false);

  if (!tournament) return null;

  const handleRsvp = async () => {
    if (!currentUser) {
      onClose();
      onRequireLogin();
      return;
    }
    setBusy(true);
    try {
      await onToggleRegister(tournament.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-52 sm:h-60">
          <img
            src={tournament.image}
            alt={tournament.name}
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(8,22,40,0.2) 0%, rgba(8,22,40,0.88) 100%)',
            }}
          />
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
            <div className="text-white">
              <p className="text-[11px] font-extrabold tracking-[0.14em] text-[#ecd6a1] uppercase">
                #{tournament.number} &bull; {lang === 'kr' ? tournament.fullDateKr : tournament.fullDate}
              </p>
              <h3 className="font-editorial italic font-bold text-3xl leading-tight mt-0.5">
                {lang === 'kr' ? tournament.nameKr : tournament.name}
              </h3>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-white/90">
                <MapPin className="w-3.5 h-3.5 text-[#ecd6a1]" />
                {tournament.course} &nbsp;|&nbsp; {tournament.location}
              </p>
            </div>
            <div className="bg-white rounded-md px-3 py-1.5 text-center shadow-md shrink-0">
              <div className="text-[9.5px] font-extrabold text-[#55677d]">{tournament.dayOfWeek}</div>
              <div className="text-[11px] font-extrabold text-[#0e2847]">{tournament.month}</div>
              <div className="text-2xl font-black text-[#0e2847] leading-none">{tournament.day}</div>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            <div className="rounded-lg bg-white border border-[#e3dac9] p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#5c7086]">
                <Flag className="w-3.5 h-3.5 text-[#9b1c22]" /> {lang === 'kr' ? '방식' : 'Format'}
              </div>
              <p className="mt-1 text-xs font-extrabold text-[#0e2847]">
                {lang === 'kr' ? tournament.formatKr : tournament.format}
              </p>
            </div>
            <div className="rounded-lg bg-white border border-[#e3dac9] p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#5c7086]">
                <Clock className="w-3.5 h-3.5 text-[#9b1c22]" /> {lang === 'kr' ? '티오프' : 'Tee Time'}
              </div>
              <p className="mt-1 text-xs font-extrabold text-[#0e2847]">{tournament.teeTime}</p>
            </div>
            <div className="rounded-lg bg-white border border-[#e3dac9] p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#5c7086]">
                <Trophy className="w-3.5 h-3.5 text-[#9b1c22]" /> {lang === 'kr' ? '코스' : 'Course'}
              </div>
              <p className="mt-1 text-xs font-extrabold text-[#0e2847]">
                Par {tournament.par} &bull; {tournament.yardage}
              </p>
            </div>
            <div className="rounded-lg bg-white border border-[#e3dac9] p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#5c7086]">
                <DollarSign className="w-3.5 h-3.5 text-[#9b1c22]" /> {lang === 'kr' ? '참가비' : 'Green Fee'}
              </div>
              <p className="mt-1 text-xs font-extrabold text-[#0e2847]">{tournament.entryFee}</p>
            </div>
          </div>

          {tournament.highlights.length > 0 && (
            <div className="mb-5">
              <h4 className="font-condensed font-bold text-sm tracking-[0.08em] uppercase text-[#0e2847] mb-2">
                {lang === 'kr' ? '대회 안내 및 하이라이트' : 'Event Notes & Highlights'}
              </h4>
              <ul className="space-y-1.5 text-sm text-[#2d435e]">
                {tournament.highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#9b1c22] shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#e3dac9]">
            <div className="flex items-center gap-4 text-xs font-bold text-[#475d75]">
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#0e2847]" />
                {tournament.rsvpCount} {tr.common.rsvpCount}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#0e2847]" /> {tournament.pointsType}
              </span>
            </div>

            {tournament.status !== 'completed' ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleRsvp}
                className={`min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                  tournament.isRegistered
                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                    : 'bg-gradient-to-b from-[#9e1f25] to-[#7f1419] hover:from-[#b0252c] hover:to-[#8f181d] text-white'
                }`}
              >
                {tournament.isRegistered ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{tr.common.rsvpCancel}</span>
                  </>
                ) : (
                  <span>{busy ? '...' : tr.common.rsvpConfirm}</span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0e2847] text-white text-xs font-bold cursor-pointer"
              >
                {tr.common.close}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface LoginModalProps {
  lang: Lang;
  open: boolean;
  onClose: () => void;
  onAuthenticated: (user: Member) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  lang,
  open,
  onClose,
  onAuthenticated,
}) => {
  const tr = TRANSLATIONS[lang];
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('ilam.park@ocgbgolf.org');
  const [password, setPassword] = useState('ocgb2025');
  const [rememberMe, setRememberMe] = useState(true);
  const [name, setName] = useState('');
  const [koreanName, setKoreanName] = useState('');
  const [teamId, setTeamId] = useState<TeamId>('white-tigers');
  const [handicap, setHandicap] = useState('12.0');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (mode === 'login') {
        const res = await api.login(email, password, rememberMe);
        onAuthenticated(res.user);
      } else {
        const res = await api.register({
          name,
          koreanName: koreanName || name,
          email,
          password,
          teamId,
          handicap: Number(handicap) || 14.0,
        });
        onAuthenticated(res.user);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#0c2340] to-[#133259] text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={assetUrl('/assets/emblem-ocgb.png')}
              alt="OCGB"
              className="w-10 h-10 object-contain bg-white rounded-full p-1"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-condensed font-extrabold text-xl tracking-wide leading-none">
                  {tr.auth.portalTitle}
                </span>
                <KoreanSealStamp size="sm" className="w-3.5 h-5" />
              </div>
              <p className="text-[11px] text-white/75 mt-1">{tr.auth.portalSub}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/75 hover:text-white cursor-pointer"
            aria-label="Close login modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 border-b border-[#e3dac9] bg-white">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-3 text-sm font-extrabold cursor-pointer transition-colors ${
              mode === 'login'
                ? 'text-[#9b1c22] border-b-2 border-[#9b1c22]'
                : 'text-[#5a6d82] hover:text-[#0e2847]'
            }`}
          >
            {tr.auth.signInTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-3 text-sm font-extrabold cursor-pointer transition-colors ${
              mode === 'register'
                ? 'text-[#9b1c22] border-b-2 border-[#9b1c22]'
                : 'text-[#5a6d82] hover:text-[#0e2847]'
            }`}
          >
            {tr.auth.registerTab}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
                    {tr.auth.fullName}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#62758a] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Jinsoo Park"
                      className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
                    {tr.auth.koreanName}
                  </label>
                  <input
                    type="text"
                    required
                    value={koreanName}
                    onChange={(e) => setKoreanName(e.target.value)}
                    placeholder="예: 박진수"
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
                    {tr.auth.teamLabel}
                  </label>
                  <select
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value as TeamId)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm font-semibold text-[#0e2847]"
                  >
                    <option value="white-tigers">White Tigers (백호)</option>
                    <option value="blue-dragons">Blue Dragons (청룡)</option>
                    <option value="red-phoenix">Red Phoenix (주작)</option>
                    <option value="black-tortoises">Black Tortoises (현무)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
                    {tr.auth.handicapLabel}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={handicap}
                    onChange={(e) => setHandicap(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#334b66] mb-1.5">
              {tr.auth.email}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#62758a] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[46px] pl-9 pr-3 py-2.5 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#334b66] mb-1.5">
              {tr.auth.password}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#62758a] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[46px] pl-9 pr-3 py-2.5 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
              />
            </div>
          </div>

          {mode === 'login' && (
            <label className="flex items-center gap-2.5 text-sm font-bold text-[#0e2847] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 accent-[#9b1c22] rounded"
              />
              <span>{tr.auth.rememberMe}</span>
            </label>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] rounded-lg bg-gradient-to-b from-[#9e1f25] to-[#7f1419] hover:from-[#b0252c] hover:to-[#8f181d] text-white text-sm font-extrabold tracking-wide shadow-sm transition-all cursor-pointer"
          >
            {loading ? '...' : mode === 'login' ? tr.auth.signInBtn : tr.auth.registerBtn}
          </button>

          {mode === 'login' && (
            <div className="pt-3 border-t border-[#e3dac9]">
              <p className="text-[11px] font-bold text-[#5e7186] mb-2 text-center">
                {tr.auth.quickDemo}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEmail('ilam.park@ocgbgolf.org');
                    setPassword('ocgb2025');
                  }}
                  className="py-2 px-2.5 rounded-md bg-white border border-[#d6ccb9] hover:border-[#0e2847] text-[11px] font-bold text-[#0e2847] cursor-pointer"
                >
                  Ilam Park (Capt · Admin)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('eric.lee@ocgbgolf.org');
                    setPassword('ocgb2025');
                  }}
                  className="py-2 px-2.5 rounded-md bg-white border border-[#d6ccb9] hover:border-[#0e2847] text-[11px] font-bold text-[#0e2847] cursor-pointer"
                >
                  Eric Lee (Team B Capt)
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
