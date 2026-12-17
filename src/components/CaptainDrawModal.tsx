import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Dices,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Lang } from '../i18n/translations';
import type { Member, Team, TeamId } from '../types/api';

interface CaptainDrawModalProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  teams: Team[];
  members: Member[];
  onNotify?: (msg: string) => void;
}

/** Cryptographically fair uniform random integer in [0, max) */
function cryptoRandomIndex(max: number): number {
  if (max <= 1) return 0;
  const arr = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / max) * max;
  let r = 0;
  do {
    window.crypto.getRandomValues(arr);
    r = arr[0];
  } while (r >= limit);
  return r % max;
}

function generateDrawCode(): string {
  const arr = new Uint32Array(1);
  window.crypto.getRandomValues(arr);
  return `OCGB-${arr[0].toString(36).toUpperCase().slice(0, 6)}`;
}

/** Lightweight Web Audio synth (no external audio files needed) */
function playSound(type: 'tick' | 'win' | 'fanfare', enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === 'tick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'win') {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.08);
        gain.gain.setValueAtTime(0.09, now + i * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.3);
      });
    } else {
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.11, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.58);
      });
    }
    window.setTimeout(() => {
      void ctx.close();
    }, 900);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

const WHEEL_COLORS = [
  '#0e2847',
  '#9b1c22',
  '#1b5a96',
  '#b48a3e',
  '#233b59',
  '#7c1920',
  '#2c6e63',
  '#46396b',
];

const CONFETTI_PIECES = Array.from({ length: 34 }, (_, i) => ({
  id: i,
  left: `${(i * 29 + 7) % 100}%`,
  delay: `${(i % 7) * 0.08}s`,
  duration: `${1.8 + (i % 5) * 0.28}s`,
  color: ['#9b1c22', '#e6c98a', '#0e2847', '#1b5a96', '#10b981', '#f59e0b'][i % 6],
  rotate: `${(i * 47) % 360}deg`,
}));

export const CaptainDrawModal: React.FC<CaptainDrawModalProps> = ({
  open,
  onClose,
  lang,
  teams,
  members,
  onNotify,
}) => {
  const [drawStyle, setDrawStyle] = useState<'slot' | 'wheel'>('slot');
  const [poolMode, setPoolMode] = useState<'within_team' | 'open_pool'>('within_team');
  const [excludeCurrentCaptains, setExcludeCurrentCaptains] = useState(false);
  const [countingOnly, setCountingOnly] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showCandidatePicker, setShowCandidatePicker] = useState(false);
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => new Set());

  // Winners & live spin states
  const [winners, setWinners] = useState<Partial<Record<TeamId, Member>>>({});
  const [spinningTeams, setSpinningTeams] = useState<Partial<Record<TeamId, boolean>>>({});
  const [rollingNames, setRollingNames] = useState<Partial<Record<TeamId, string>>>({});
  const [isDrawingAll, setIsDrawingAll] = useState(false);
  const [drawTimestamp, setDrawTimestamp] = useState<string>('');
  const [drawCode, setDrawCode] = useState<string>('');
  const [showConfetti, setShowConfetti] = useState(false);
  const [copied, setCopied] = useState(false);

  // Roulette wheel state
  const [wheelTeamIdx, setWheelTeamIdx] = useState(0);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    if (!open) clearTimers();
    return () => clearTimers();
  }, [open]);

  const currentCaptainNames = useMemo(
    () => new Set(teams.map((t) => t.captain.toLowerCase())),
    [teams],
  );

  const isEligible = (m: Member) => {
    if (excludedIds.has(m.id)) return false;
    if (
      excludeCurrentCaptains &&
      (currentCaptainNames.has(m.name.toLowerCase()) ||
        m.titleEn.toUpperCase().includes('CAPTAIN'))
    ) {
      return false;
    }
    if (countingOnly && m.titleEn.toLowerCase().includes('non-counting')) {
      return false;
    }
    return true;
  };

  const getCandidatesForTeam = (teamId: TeamId, alreadyPickedIds: Set<string>): Member[] => {
    return members.filter((m) => {
      if (!isEligible(m)) return false;
      if (alreadyPickedIds.has(m.id)) return false;
      if (poolMode === 'within_team') {
        return m.teamId === teamId;
      }
      return true;
    });
  };

  const triggerConfetti = () => {
    setShowConfetti(true);
    const t = window.setTimeout(() => setShowConfetti(false), 2800);
    timersRef.current.push(t);
  };

  const handleReset = () => {
    clearTimers();
    setWinners({});
    setSpinningTeams({});
    setRollingNames({});
    setIsDrawingAll(false);
    setWheelSpinning(false);
    setDrawTimestamp('');
    setDrawCode('');
    setShowConfetti(false);
    setCopied(false);
    setWheelTeamIdx(0);
  };

  /** Spin a single team in Slot Mode */
  const spinSingleTeam = (teamId: TeamId) => {
    if (isDrawingAll || spinningTeams[teamId]) return;
    const otherWinnerIds = new Set(
      Object.entries(winners)
        .filter(([k, v]) => k !== teamId && v)
        .map(([, v]) => v!.id),
    );
    const pool = getCandidatesForTeam(teamId, otherWinnerIds);
    if (pool.length === 0) {
      onNotify?.(
        lang === 'kr'
          ? '해당 팀에 추첨 가능한 후보가 없습니다. 필터를 조정해 주세요.'
          : 'No eligible candidates for this team. Adjust filters.',
      );
      return;
    }

    const chosen = pool[cryptoRandomIndex(pool.length)];
    setSpinningTeams((prev) => ({ ...prev, [teamId]: true }));
    setDrawCode(generateDrawCode());
    setDrawTimestamp(
      new Date().toLocaleString(lang === 'kr' ? 'ko-KR' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    );

    let ticks = 0;
    const iv = window.setInterval(() => {
      ticks += 1;
      const preview = pool[cryptoRandomIndex(pool.length)];
      setRollingNames((prev) => ({ ...prev, [teamId]: preview.name }));
      if (ticks % 2 === 0) playSound('tick', soundEnabled);
    }, 75);
    timersRef.current.push(iv);

    const stopId = window.setTimeout(() => {
      window.clearInterval(iv);
      setSpinningTeams((prev) => ({ ...prev, [teamId]: false }));
      setRollingNames((prev) => ({ ...prev, [teamId]: chosen.name }));
      setWinners((prev) => ({ ...prev, [teamId]: chosen }));
      playSound('win', soundEnabled);
      triggerConfetti();
    }, 1700);
    timersRef.current.push(stopId);
  };

  /** Dramatic sequential 4-team draw in Slot Mode */
  const handleDrawAllFour = () => {
    if (isDrawingAll) return;
    clearTimers();

    const pickedIds = new Set<string>();
    const chosenMap: Partial<Record<TeamId, Member>> = {};
    const poolMap: Partial<Record<TeamId, Member[]>> = {};

    for (const team of teams) {
      const pool = getCandidatesForTeam(team.id, pickedIds);
      if (pool.length === 0) {
        onNotify?.(
          lang === 'kr'
            ? `${team.koreanName} 팀에 추첨 가능한 후보가 부족합니다.`
            : `Not enough eligible candidates for ${team.name}.`,
        );
        return;
      }
      const winner = pool[cryptoRandomIndex(pool.length)];
      pickedIds.add(winner.id);
      chosenMap[team.id] = winner;
      poolMap[team.id] = pool;
    }

    setIsDrawingAll(true);
    setWinners({});
    setCopied(false);
    setDrawCode(generateDrawCode());
    setDrawTimestamp(
      new Date().toLocaleString(lang === 'kr' ? 'ko-KR' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    );

    const initSpin: Partial<Record<TeamId, boolean>> = {};
    teams.forEach((t) => {
      initSpin[t.id] = true;
    });
    setSpinningTeams(initSpin);

    teams.forEach((team, idx) => {
      const pool = poolMap[team.id]!;
      const chosen = chosenMap[team.id]!;
      const iv = window.setInterval(() => {
        const preview = pool[cryptoRandomIndex(pool.length)];
        setRollingNames((prev) => ({ ...prev, [team.id]: preview.name }));
        if (idx === 0) playSound('tick', soundEnabled);
      }, 75);
      timersRef.current.push(iv);

      // Staggered dramatic reveals: 1.5s, 2.5s, 3.5s, 4.6s
      const lockDelay = 1500 + idx * 1050;
      const stopId = window.setTimeout(() => {
        window.clearInterval(iv);
        setSpinningTeams((prev) => ({ ...prev, [team.id]: false }));
        setRollingNames((prev) => ({ ...prev, [team.id]: chosen.name }));
        setWinners((prev) => ({ ...prev, [team.id]: chosen }));

        if (idx === teams.length - 1) {
          setIsDrawingAll(false);
          playSound('fanfare', soundEnabled);
          triggerConfetti();
        } else {
          playSound('win', soundEnabled);
        }
      }, lockDelay);
      timersRef.current.push(stopId);
    });
  };

  /** Spin SVG Roulette Wheel for the active wheelTeamIdx */
  const activeWheelTeam = teams[wheelTeamIdx] ?? teams[0];
  const wheelCandidates = useMemo(() => {
    if (!activeWheelTeam) return [];
    const otherWinnerIds = new Set(
      Object.entries(winners)
        .filter(([k, v]) => k !== activeWheelTeam.id && v)
        .map(([, v]) => v!.id),
    );
    return getCandidatesForTeam(activeWheelTeam.id, otherWinnerIds);
  }, [activeWheelTeam, winners, members, poolMode, excludeCurrentCaptains, countingOnly, excludedIds]);

  const handleSpinWheel = () => {
    if (wheelSpinning || !activeWheelTeam) return;
    if (wheelCandidates.length === 0) {
      onNotify?.(
        lang === 'kr'
          ? '추첨 가능한 후보가 없습니다. 필터를 확인해 주세요.'
          : 'No eligible candidates on the wheel.',
      );
      return;
    }

    const winIndex = cryptoRandomIndex(wheelCandidates.length);
    const chosen = wheelCandidates[winIndex];
    const sliceAngle = 360 / wheelCandidates.length;
    // Slice i center is at (i + 0.5) * sliceAngle clockwise from 12 o'clock.
    // To land slice winIndex directly under the 12 o'clock pointer (0 deg), rotate to 360 - centerAngle.
    const centerAngle = (winIndex + 0.5) * sliceAngle;
    const jitter = ((cryptoRandomIndex(60) - 30) / 100) * sliceAngle * 0.5;
    const targetMod = (360 - centerAngle + jitter + 360) % 360;
    const currentMod = ((wheelRotation % 360) + 360) % 360;
    const delta = (targetMod - currentMod + 360) % 360;
    const nextRotation = wheelRotation + 360 * 6 + delta;

    setWheelSpinning(true);
    setWheelRotation(nextRotation);
    setDrawCode(generateDrawCode());
    setDrawTimestamp(
      new Date().toLocaleString(lang === 'kr' ? 'ko-KR' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    );

    // Tick audio cadence during spin
    let tickCount = 0;
    const tickIv = window.setInterval(() => {
      tickCount += 1;
      if (tickCount <= 26) playSound('tick', soundEnabled);
    }, 145);
    timersRef.current.push(tickIv);

    const endId = window.setTimeout(() => {
      window.clearInterval(tickIv);
      setWheelSpinning(false);
      setWinners((prev) => {
        const updated = { ...prev, [activeWheelTeam.id]: chosen };
        const allDone = teams.every((t) => Boolean(updated[t.id]));
        playSound(allDone ? 'fanfare' : 'win', soundEnabled);
        return updated;
      });
      triggerConfetti();

      // Auto-advance to the next undrawn team after 1.1s
      const advId = window.setTimeout(() => {
        const nextIdx = teams.findIndex(
          (t, i) => i !== wheelTeamIdx && !winners[t.id] && t.id !== activeWheelTeam.id,
        );
        if (nextIdx !== -1) setWheelTeamIdx(nextIdx);
      }, 1100);
      timersRef.current.push(advId);
    }, 4350);
    timersRef.current.push(endId);
  };

  const handleCopySummary = async () => {
    const lines = [
      `🏆 OCGB 사신수 4팀 캡틴 랜덤 추첨 결과`,
      `📅 ${drawTimestamp || new Date().toLocaleString('ko-KR')} (${drawCode || 'OCGB-DRAW'})`,
      `━━━━━━━━━━━━━━━━━━━━`,
      ...teams.map((t) => {
        const w = winners[t.id];
        return `• ${t.koreanName} (${t.name}): ${w ? `${w.name} (HCP ${w.handicap.toFixed(1)})` : '미추첨'}`;
      }),
      `━━━━━━━━━━━━━━━━━━━━`,
      `공정 난수 추첨 · https://endlessdb.github.io/ocgb/`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onNotify?.(
        lang === 'kr'
          ? '카톡 공유용 캡틴 추첨 결과가 복사되었습니다!'
          : 'Captain draw results copied to clipboard!',
      );
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      onNotify?.(lang === 'kr' ? '복사에 실패했습니다.' : 'Copy failed.');
    }
  };

  const toggleExcludeMember = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const winnerCount = teams.filter((t) => Boolean(winners[t.id])).length;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#071526]/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl max-h-[94vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl overflow-x-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Confetti Celebration Overlay */}
        {showConfetti && (
          <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden="true">
            <style>{`
              @keyframes ocgbConfettiFall {
                0% { transform: translateY(-10vh) rotate(0deg); opacity: 1; }
                100% { transform: translateY(105vh) rotate(720deg); opacity: 0.15; }
              }
            `}</style>
            {CONFETTI_PIECES.map((c) => (
              <span
                key={c.id}
                style={{
                  left: c.left,
                  backgroundColor: c.color,
                  animation: `ocgbConfettiFall ${c.duration} ease-in ${c.delay} forwards`,
                  transform: `rotate(${c.rotate})`,
                }}
                className="absolute top-0 w-2.5 h-4 rounded-[2px] shadow-xs"
              />
            ))}
          </div>
        )}

        {/* Top Header */}
        <div className="sticky top-0 z-20 bg-gradient-to-r from-[#0c2340] via-[#133259] to-[#0c2340] text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-[#e6c98a]/25">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#9b1c22] text-[#f5dda4] flex items-center justify-center shrink-0 shadow-md">
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-extrabold tracking-[0.16em] text-[#e6c98a] uppercase">
                OCGB LIVE EVENT DRAW
              </div>
              <h2 className="font-editorial italic font-bold text-xl sm:text-2xl truncate">
                {lang === 'kr'
                  ? '사신수 4팀 캡틴 랜덤 추첨 이벤트'
                  : 'Four Guardian Teams · Random Captain Draw'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              title={soundEnabled ? 'Mute sound' : 'Enable sound'}
              className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 flex items-center justify-center cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#e6c98a]" />
              ) : (
                <VolumeX className="w-4 h-4 text-white/60" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 flex items-center justify-center cursor-pointer"
              aria-label="Close captain draw"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Style Switcher + Options Bar */}
          <div className="rounded-xl bg-white border border-[#e3dac8] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Slot Draft vs Spinning Wheel */}
              <div className="inline-flex rounded-lg bg-[#f3ede0] p-1 border border-[#dfd5c3]">
                <button
                  type="button"
                  onClick={() => setDrawStyle('slot')}
                  className={`px-3.5 py-2 rounded-md text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                    drawStyle === 'slot'
                      ? 'bg-[#0c2340] text-white shadow-xs'
                      : 'text-[#354c66] hover:text-[#0e2847]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{lang === 'kr' ? '4팀 드래프트 슬롯' : '4-Team Slot Draft'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawStyle('wheel')}
                  className={`px-3.5 py-2 rounded-md text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                    drawStyle === 'wheel'
                      ? 'bg-[#9b1c22] text-white shadow-xs'
                      : 'text-[#354c66] hover:text-[#0e2847]'
                  }`}
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span>{lang === 'kr' ? '행운의 룰렛 휠' : 'Spinning Roulette Wheel'}</span>
                </button>
              </div>

              {/* Pool Mode */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setPoolMode('within_team');
                    handleReset();
                  }}
                  className={`px-3 py-1.5 rounded-md border cursor-pointer transition-colors ${
                    poolMode === 'within_team'
                      ? 'bg-[#0e2847]/10 border-[#0e2847] text-[#0e2847]'
                      : 'bg-white border-[#d6ccb9] text-[#55677d]'
                  }`}
                >
                  {lang === 'kr' ? '각 팀 소속 중 추첨' : 'Within Each Team'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPoolMode('open_pool');
                    handleReset();
                  }}
                  className={`px-3 py-1.5 rounded-md border cursor-pointer transition-colors ${
                    poolMode === 'open_pool'
                      ? 'bg-[#0e2847]/10 border-[#0e2847] text-[#0e2847]'
                      : 'bg-white border-[#d6ccb9] text-[#55677d]'
                  }`}
                >
                  {lang === 'kr' ? '전체 후보 풀 랜덤 배정' : 'Open Candidate Pool'}
                </button>
              </div>
            </div>

            {/* Fair Filter Checkboxes */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[#eee7d8] text-xs">
              <div className="flex flex-wrap items-center gap-4 font-bold text-[#2b425c]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={excludeCurrentCaptains}
                    onChange={(e) => setExcludeCurrentCaptains(e.target.checked)}
                    className="accent-[#9b1c22] w-4 h-4"
                  />
                  <span>{lang === 'kr' ? '기존 캡틴 제외' : 'Exclude Current Captains'}</span>
                </label>

                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={countingOnly}
                    onChange={(e) => setCountingOnly(e.target.checked)}
                    className="accent-[#9b1c22] w-4 h-4"
                  />
                  <span>
                    {lang === 'kr' ? '정규(Counting) 멤버만' : 'Counting Members Only'}
                  </span>
                </label>
              </div>

              <button
                type="button"
                onClick={() => setShowCandidatePicker((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#d6ccb9] bg-[#faf6ee] hover:border-[#0e2847] text-[#0e2847] font-extrabold cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#9b1c22]" />
                <span>
                  {lang === 'kr'
                    ? `후보 직접 선택/제외 (${members.filter(isEligible).length}명 참여)`
                    : `Customize Pool (${members.filter(isEligible).length} eligible)`}
                </span>
              </button>
            </div>

            {/* Optional Collapsible Candidate Picker */}
            {showCandidatePicker && (
              <div className="pt-3 border-t border-[#eee7d8] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#5a6f86]">
                  <span>
                    {lang === 'kr'
                      ? '클릭하여 특정 회원을 추첨 대상에서 제외하거나 다시 포함할 수 있습니다.'
                      : 'Click any member to exclude or re-include them in the draw.'}
                  </span>
                  {excludedIds.size > 0 && (
                    <button
                      type="button"
                      onClick={() => setExcludedIds(new Set())}
                      className="text-[#9b1c22] underline cursor-pointer"
                    >
                      {lang === 'kr' ? '제외 초기화' : 'Reset Exclusions'}
                    </button>
                  )}
                </div>
                <div className="max-h-40 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-1.5 p-1">
                  {members.map((m) => {
                    const active = isEligible(m);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleExcludeMember(m.id)}
                        className={`px-2 py-1 rounded text-[11px] font-bold truncate text-left border cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-50 border-emerald-600/40 text-[#0e2847]'
                            : 'bg-[#f4efe4] border-[#ded5c4] text-[#9aa8b8] line-through'
                        }`}
                      >
                        {m.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* =================================================================
              STYLE 1: 4-TEAM SLOT DRAFT REVEAL
             ================================================================= */}
          {drawStyle === 'slot' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {teams.map((team) => {
                  const winner = winners[team.id];
                  const isSpin = Boolean(spinningTeams[team.id]);
                  const previewName = rollingNames[team.id];
                  const otherWinnerIds = new Set(
                    Object.entries(winners)
                      .filter(([k, v]) => k !== team.id && v)
                      .map(([, v]) => v!.id),
                  );
                  const eligibleCount = getCandidatesForTeam(team.id, otherWinnerIds).length;

                  return (
                    <div
                      key={team.id}
                      style={{ borderColor: winner ? team.accentColor : '#dcd2bf' }}
                      className={`rounded-xl border-2 bg-white overflow-hidden flex flex-col justify-between transition-all ${
                        winner ? 'shadow-lg scale-[1.01]' : 'shadow-xs'
                      }`}
                    >
                      <div
                        style={{ backgroundColor: team.pillBg }}
                        className="px-4 py-3 text-white flex items-center gap-2.5"
                      >
                        <img
                          src={team.emblem}
                          alt={team.name}
                          className="w-10 h-10 object-contain bg-white rounded-lg p-1 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-condensed font-extrabold text-base tracking-wide uppercase truncate">
                            {team.name}
                          </div>
                          <div className="text-[11px] font-bold text-[#f1d9a4]">
                            {team.koreanName} &middot; {eligibleCount}
                            {lang === 'kr' ? '명 후보' : ' eligible'}
                          </div>
                        </div>
                      </div>

                      {/* Slot Display Window */}
                      <div className="p-4 flex-1 flex flex-col items-center justify-center text-center min-h-[156px] bg-gradient-to-b from-[#fdfaf3] to-white">
                        {isSpin ? (
                          <div className="space-y-2">
                            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#9b1c22]/10 text-[#9b1c22] text-[10px] font-extrabold uppercase animate-pulse">
                              {lang === 'kr' ? '추첨 중...' : 'DRAWING...'}
                            </span>
                            <div className="font-editorial italic font-extrabold text-xl text-[#0e2847] min-h-[32px]">
                              {previewName || '...'}
                            </div>
                          </div>
                        ) : winner ? (
                          <div className="space-y-2">
                            <div className="relative inline-block">
                              <img
                                src={winner.profilePhoto}
                                alt={winner.name}
                                className="w-16 h-16 rounded-full object-cover border-2 border-[#b48a3e] shadow-sm mx-auto"
                              />
                              <span className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#9b1c22] text-[#f5dda4] flex items-center justify-center shadow">
                                <Crown className="w-3.5 h-3.5" />
                              </span>
                            </div>
                            <div className="text-lg font-extrabold text-[#0e2847] leading-tight">
                              {winner.name}
                            </div>
                            <div className="text-xs font-bold text-[#52677d]">
                              GHIN HCP {winner.handicap.toFixed(1)}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1.5 text-[#7a8b9e]">
                            <Dices className="w-8 h-8 mx-auto opacity-45" />
                            <div className="text-xs font-bold">
                              {lang === 'kr' ? '추첨 대기 중' : 'Ready to Draw'}
                            </div>
                            <div className="text-[11px]">
                              {lang === 'kr' ? `현 캡틴: ${team.captain}` : `Current: ${team.captain}`}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="px-3.5 py-2.5 bg-[#faf6ed] border-t border-[#ece4d5]">
                        <button
                          type="button"
                          disabled={isDrawingAll || isSpin}
                          onClick={() => spinSingleTeam(team.id)}
                          className="w-full py-1.5 rounded-lg border border-[#0e2847]/30 bg-white hover:bg-[#0e2847] hover:text-white text-[#0e2847] text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-45"
                        >
                          {winner
                            ? lang === 'kr'
                              ? '이 팀만 재추첨'
                              : 'Re-Draw Team'
                            : lang === 'kr'
                              ? '이 팀 추첨'
                              : 'Draw Team'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Main CTA Row */}
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={isDrawingAll}
                  onClick={handleDrawAllFour}
                  className="min-h-[52px] px-8 py-3 rounded-xl bg-gradient-to-r from-[#9b1c22] to-[#b5242b] hover:from-[#82151a] hover:to-[#9b1c22] text-white text-sm sm:text-base font-extrabold shadow-lg inline-flex items-center gap-2.5 cursor-pointer disabled:opacity-50 transition-all active:scale-[0.98]"
                >
                  <Sparkles className="w-5 h-5 text-[#f5dda4]" />
                  <span>
                    {isDrawingAll
                      ? lang === 'kr'
                        ? '사신수 4팀 캡틴 추첨 진행 중...'
                        : 'Drawing All 4 Captains...'
                      : lang === 'kr'
                        ? '전체 4팀 캡틴 순서대로 추첨 시작!'
                        : 'Draw All 4 Team Captains Now!'}
                  </span>
                </button>

                {winnerCount > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handleCopySummary}
                      className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#173a63] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      {copied ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4 text-[#e6c98a]" />
                      )}
                      <span>
                        {copied
                          ? lang === 'kr'
                            ? '복사 완료!'
                            : 'Copied!'
                          : lang === 'kr'
                            ? '카톡 공유용 결과 복사'
                            : 'Copy Results'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleReset}
                      className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#d6ccb9] bg-white hover:border-[#0e2847] text-[#354c66] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{lang === 'kr' ? '초기화' : 'Reset'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* =================================================================
              STYLE 2: SPINNING ROULETTE WHEEL
             ================================================================= */}
          {drawStyle === 'wheel' && activeWheelTeam && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Left: SVG Roulette Wheel */}
              <div className="lg:col-span-7 flex flex-col items-center">
                <div className="mb-3 flex flex-wrap justify-center gap-2">
                  {teams.map((t, idx) => {
                    const isSel = idx === wheelTeamIdx;
                    const hasWin = Boolean(winners[t.id]);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={wheelSpinning}
                        onClick={() => setWheelTeamIdx(idx)}
                        className={`px-3 py-1.5 rounded-full text-xs font-extrabold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                          isSel
                            ? 'bg-[#0c2340] text-white border-[#0c2340]'
                            : hasWin
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-600/40'
                              : 'bg-white text-[#2b425c] border-[#d6ccb9]'
                        }`}
                      >
                        <span>{lang === 'kr' ? t.koreanName : t.name.split(' ')[1]}</span>
                        {hasWin && <Check className="w-3.5 h-3.5" />}
                      </button>
                    );
                  })}
                </div>

                {/* Pointer + Rotating SVG Wheel */}
                <div className="relative w-[300px] h-[300px] sm:w-[360px] sm:h-[360px] flex items-center justify-center">
                  {/* Top Crimson Pointer Triangle */}
                  <div
                    className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[14px] border-r-[14px] border-t-[26px] border-l-transparent border-r-transparent border-t-[#9b1c22] drop-shadow-md"
                    aria-hidden="true"
                  />

                  <div
                    className="w-full h-full rounded-full shadow-2xl border-[6px] border-[#b48a3e] bg-[#0c2340]"
                    style={{
                      transform: `rotate(${wheelRotation}deg)`,
                      transition: wheelSpinning
                        ? 'transform 4.25s cubic-bezier(0.12, 0.82, 0.16, 1)'
                        : 'none',
                    }}
                  >
                    <svg viewBox="-100 -100 200 200" className="w-full h-full">
                      {wheelCandidates.length === 0 ? (
                        <circle cx="0" cy="0" r="98" fill="#1b3454" />
                      ) : (
                        wheelCandidates.map((cand, i) => {
                          const n = wheelCandidates.length;
                          const startDeg = (i * 360) / n - 90;
                          const endDeg = ((i + 1) * 360) / n - 90;
                          const startRad = (startDeg * Math.PI) / 180;
                          const endRad = (endDeg * Math.PI) / 180;
                          const x1 = Math.cos(startRad) * 98;
                          const y1 = Math.sin(startRad) * 98;
                          const x2 = Math.cos(endRad) * 98;
                          const y2 = Math.sin(endRad) * 98;
                          const largeArc = endDeg - startDeg > 180 ? 1 : 0;
                          const midDeg = (startDeg + endDeg) / 2;
                          const fill = WHEEL_COLORS[i % WHEEL_COLORS.length];

                          return (
                            <g key={cand.id}>
                              <path
                                d={`M 0 0 L ${x1} ${y1} A 98 98 0 ${largeArc} 1 ${x2} ${y2} Z`}
                                fill={fill}
                                stroke="#fbf8f1"
                                strokeWidth="0.9"
                              />
                              <text
                                x="60"
                                y="0"
                                fill="#ffffff"
                                fontSize={n > 20 ? '4.2' : n > 12 ? '5.4' : '6.6'}
                                fontWeight="800"
                                textAnchor="middle"
                                dominantBaseline="middle"
                                transform={`rotate(${midDeg})`}
                              >
                                {cand.name.length > 13 ? `${cand.name.slice(0, 12)}…` : cand.name}
                              </text>
                            </g>
                          );
                        })
                      )}
                    </svg>
                  </div>

                  {/* Center Hub Spin Button */}
                  <button
                    type="button"
                    disabled={wheelSpinning || wheelCandidates.length === 0}
                    onClick={handleSpinWheel}
                    className="absolute z-10 w-20 h-20 rounded-full bg-gradient-to-b from-[#9b1c22] to-[#741116] hover:from-[#b5242b] hover:to-[#8c161c] text-white border-4 border-[#f5dda4] shadow-xl flex flex-col items-center justify-center cursor-pointer disabled:opacity-60 transition-transform active:scale-95"
                  >
                    <span className="text-[11px] font-black tracking-wider uppercase leading-none">
                      {wheelSpinning ? '...' : 'SPIN'}
                    </span>
                    <span className="text-[9px] text-[#f5dda4] font-bold mt-0.5">
                      {lang === 'kr' ? '돌리기' : 'GO'}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={wheelSpinning || wheelCandidates.length === 0}
                  onClick={handleSpinWheel}
                  className="mt-4 min-h-[46px] px-7 py-2.5 rounded-xl bg-[#9b1c22] hover:bg-[#82151a] text-white text-sm font-extrabold shadow-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Dices className="w-4 h-4 text-[#f5dda4]" />
                  <span>
                    {lang === 'kr'
                      ? `${activeWheelTeam.koreanName} 캡틴 룰렛 돌리기 (${wheelCandidates.length}명)`
                      : `Spin for ${activeWheelTeam.name} Captain (${wheelCandidates.length})`}
                  </span>
                </button>
              </div>

              {/* Right: Live 4-Team Captain Results Board */}
              <div className="lg:col-span-5 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#55677d]">
                  {lang === 'kr' ? '선정된 4팀 캡틴 현황' : 'Selected 4 Team Captains'}
                </div>

                {teams.map((t, idx) => {
                  const w = winners[t.id];
                  const isCurrent = idx === wheelTeamIdx;
                  return (
                    <div
                      key={t.id}
                      onClick={() => !wheelSpinning && setWheelTeamIdx(idx)}
                      className={`rounded-xl p-3.5 border-2 bg-white flex items-center justify-between gap-3 cursor-pointer transition-all ${
                        isCurrent
                          ? 'border-[#9b1c22] shadow-md'
                          : w
                            ? 'border-emerald-600/45'
                            : 'border-[#e3dac8]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img src={t.emblem} alt="" className="w-10 h-10 object-contain shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[#5a6f86]">
                            {lang === 'kr' ? `${t.koreanName} (${t.name})` : t.name}
                          </div>
                          <div className="text-base font-extrabold text-[#0e2847] truncate">
                            {w ? w.name : lang === 'kr' ? '추첨 대기 중...' : 'Waiting to spin...'}
                          </div>
                        </div>
                      </div>

                      {w ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10.5px] font-extrabold shrink-0">
                          HCP {w.handicap.toFixed(1)}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-[#f4efe4] text-[#7c8ea2] text-[10.5px] font-bold shrink-0">
                          {isCurrent
                            ? lang === 'kr'
                              ? '추첨 순서'
                              : 'Next Up'
                            : lang === 'kr'
                              ? '대기'
                              : 'Pending'}
                        </span>
                      )}
                    </div>
                  );
                })}

                {winnerCount > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleCopySummary}
                      className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#0c2340] hover:bg-[#173a63] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copied ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4 text-[#e6c98a]" />
                      )}
                      <span>
                        {copied
                          ? lang === 'kr'
                            ? '복사 완료!'
                            : 'Copied!'
                          : lang === 'kr'
                            ? '카톡 공유용 복사'
                            : 'Copy Results'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-[#d6ccb9] bg-white hover:border-[#0e2847] text-[#354c66] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{lang === 'kr' ? '초기화' : 'Reset'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Fair Randomness Footer Strip */}
          <div className="rounded-xl bg-[#f4efe4] border border-[#e2d8c5] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#4c627a]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              {lang === 'kr'
                ? '브라우저 암호학적 공정 난수(Web Crypto API)로 중복 없이 공정하게 추첨합니다.'
                : 'Powered by Web Crypto API (crypto.getRandomValues) for verifiable uniform fairness.'}
            </span>
            {drawCode && (
              <span className="font-extrabold text-[#0e2847] tabular-nums">
                ID: {drawCode} &middot; {drawTimestamp}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
