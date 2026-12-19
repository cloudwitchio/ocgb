import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Move,
  RotateCcw,
  Sparkles,
  Upload,
  Wand2,
  X,
  ZoomIn,
} from 'lucide-react';
import type { Lang } from '../i18n/translations';
import type { Member, Team } from '../types/api';

export type StudioThemeId =
  | 'original'
  | 'clean_pro'
  | 'tour_swing'
  | 'masters_champ'
  | 'magazine_cover'
  | 'guardian_card'
  | 'fairway_boss';

interface StudioTheme {
  id: StudioThemeId;
  labelEn: string;
  labelKr: string;
  descKr: string;
  badge: string;
}

const STUDIO_THEMES: StudioTheme[] = [
  {
    id: 'original',
    labelEn: 'Original HD Photo',
    labelKr: '원본 사진 그대로 (고화질)',
    descKr: '리사이즈·합성 없이 원본 해상도 그대로 저장',
    badge: '📷',
  },
  {
    id: 'tour_swing',
    labelEn: 'Tour Swing',
    labelKr: '프로 스윙 합성',
    descKr: '석양 페어웨이 + 다이나믹 스윙 실루엣',
    badge: '🏌️',
  },
  {
    id: 'magazine_cover',
    labelEn: 'Golf Magazine',
    labelKr: '골프 매거진 표지',
    descKr: '재미있는 잡지 커버 헤드라인 합성',
    badge: '📰',
  },
  {
    id: 'masters_champ',
    labelEn: 'Green Jacket',
    labelKr: '마스터즈 챔피언',
    descKr: '오거스타 그린·골드 월계관 프레임',
    badge: '🏆',
  },
  {
    id: 'fairway_boss',
    labelEn: 'Fairway Boss',
    labelKr: '필드 위 보스',
    descKr: '골드 선버스트 + 유쾌한 스탬프',
    badge: '😎',
  },
  {
    id: 'guardian_card',
    labelEn: 'Guardian Card',
    labelKr: '사신수 카드',
    descKr: '소속 팀 컬러 & OCGB 2027 카드',
    badge: '🐯',
  },
  {
    id: 'clean_pro',
    labelEn: 'Natural Glow',
    labelKr: '자연 인물 보정',
    descKr: '화사한 톤 보정 + 깔끔한 골드 테두리',
    badge: '✨',
  },
];

interface PhotoStudioModalProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  member: Member;
  team?: Team;
  onSaveBlob: (file: File) => Promise<void>;
}

/** Draw stylized golfer follow-through swing silhouette vector on canvas */
function drawGolferSwingSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Head
  ctx.beginPath();
  ctx.arc(0, -68, 12, 0, Math.PI * 2);
  ctx.fill();

  // Torso (arched athletic follow-through)
  ctx.beginPath();
  ctx.moveTo(-10, -54);
  ctx.quadraticCurveTo(-18, -22, -12, 4);
  ctx.lineTo(14, 4);
  ctx.quadraticCurveTo(16, -24, 10, -52);
  ctx.closePath();
  ctx.fill();

  // Front leg (planted)
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(-7, 2);
  ctx.lineTo(-14, 56);
  ctx.stroke();

  // Back leg (pivoted on toe)
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(8, 2);
  ctx.quadraticCurveTo(22, 26, 18, 54);
  ctx.stroke();

  // Arms raised high in finish pose
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-6, -46);
  ctx.quadraticCurveTo(-30, -62, -24, -84);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(6, -46);
  ctx.quadraticCurveTo(-10, -68, -22, -84);
  ctx.stroke();

  // Golf club shaft sweeping behind shoulders
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-24, -84);
  ctx.lineTo(44, -108);
  ctx.stroke();

  // Driver head
  ctx.beginPath();
  ctx.ellipse(48, -110, 9, 5.5, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Dynamic swing arc swoosh
  ctx.strokeStyle = 'rgba(245, 221, 164, 0.85)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(-6, -34, 78, -Math.PI * 0.92, -Math.PI * 0.22);
  ctx.stroke();

  ctx.restore();
}

export const PhotoStudioModal: React.FC<PhotoStudioModalProps> = ({
  open,
  onClose,
  lang,
  member,
  team,
  onSaveBlob,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [pickedPreviewUrl, setPickedPreviewUrl] = useState<string | null>(null);
  const [theme, setTheme] = useState<StudioThemeId>('original');
  const [autoEnhance, setAutoEnhance] = useState(true);
  const [warmGlow, setWarmGlow] = useState(25); // 0..60
  const [zoom, setZoom] = useState(1.0);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Load existing profile photo as initial preview if available
  useEffect(() => {
    if (!open) return;
    setError('');
    setPickedFile(null);
    setPickedPreviewUrl(null);
    setTheme('original');
    if (member.profilePhoto) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => setSourceImg(img);
      img.onerror = () => setSourceImg(null);
      img.src = member.profilePhoto;
    }
  }, [open, member.profilePhoto]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setPickedFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setPickedPreviewUrl(dataUrl);
      const img = new Image();
      img.onload = () => {
        setSourceImg(img);
        setZoom(1.0);
        setOffsetX(0);
        setOffsetY(0);
      };
      img.onerror = () => {
        setError(
          lang === 'kr'
            ? '이 이미지 형식은 브라우저에서 미리보기가 지원되지 않습니다. JPG 또는 PNG 사진을 선택해 주세요.'
            : 'This image format could not be loaded. Please choose a JPG or PNG photo.',
        );
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Render composite canvas whenever any control changes (2x Retina 1280x1280 HD!)
  useEffect(() => {
    if (!open || theme === 'original') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const S = 640;
    const SCALE = 2; // Export crisp 1280x1280 HD
    canvas.width = S * SCALE;
    canvas.height = S * SCALE;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const teamAccent = team?.accentColor || '#0e2847';
    const teamPill = team?.pillBg || '#0c2340';
    const teamKr = team?.koreanName || 'OCGB';

    // 1. Base Backdrop
    ctx.clearRect(0, 0, S, S);
    const baseBg = ctx.createLinearGradient(0, 0, 0, S);
    baseBg.addColorStop(0, '#0c2340');
    baseBg.addColorStop(1, '#1b3d66');
    ctx.fillStyle = baseBg;
    ctx.fillRect(0, 0, S, S);

    // Helper: draw user's portrait with auto-enhance & zoom/pan
    const drawUserPortrait = (
      dx: number,
      dy: number,
      dw: number,
      dh: number,
      clipCircle?: { cx: number; cy: number; r: number },
    ) => {
      ctx.save();
      if (clipCircle) {
        ctx.beginPath();
        ctx.arc(clipCircle.cx, clipCircle.cy, clipCircle.r, 0, Math.PI * 2);
        ctx.clip();
      } else {
        ctx.beginPath();
        ctx.rect(dx, dy, dw, dh);
        ctx.clip();
      }

      if (sourceImg) {
        const brightness = autoEnhance ? 1.08 + warmGlow * 0.002 : 1.0;
        const contrast = autoEnhance ? 1.07 : 1.0;
        const saturate = autoEnhance ? 1.14 : 1.0;
        ctx.filter = `brightness(${brightness}) contrast(${contrast}) saturate(${saturate})`;

        const imgRatio = sourceImg.width / sourceImg.height;
        const boxRatio = dw / dh;
        let drawW = dw;
        let drawH = dh;
        if (imgRatio > boxRatio) {
          drawH = dh * zoom;
          drawW = drawH * imgRatio;
        } else {
          drawW = dw * zoom;
          drawH = drawW / imgRatio;
        }
        const cx = dx + (dw - drawW) / 2 + offsetX * 2.2;
        const cy = dy + (dh - drawH) / 2 + offsetY * 2.2;
        ctx.drawImage(sourceImg, cx, cy, drawW, drawH);
        ctx.filter = 'none';

        // Soft warm golden-hour portrait glow
        if (autoEnhance && warmGlow > 0) {
          const glow = ctx.createRadialGradient(
            dx + dw * 0.5,
            dy + dh * 0.35,
            dw * 0.1,
            dx + dw * 0.5,
            dy + dh * 0.5,
            dw * 0.72,
          );
          glow.addColorStop(0, `rgba(255, 232, 185, ${warmGlow * 0.0025})`);
          glow.addColorStop(1, 'rgba(14, 40, 71, 0.14)');
          ctx.fillStyle = glow;
          ctx.fillRect(dx, dy, dw, dh);
        }
      } else {
        ctx.fillStyle = '#1b3556';
        ctx.fillRect(dx, dy, dw, dh);
        ctx.fillStyle = '#e6c98a';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('사진을 선택해 주세요', dx + dw / 2, dy + dh / 2);
      }
      ctx.restore();
    };

    // =========================================================================
    // THEME RENDERERS
    // =========================================================================
    if (theme === 'clean_pro') {
      drawUserPortrait(0, 0, S, S);
      // Subtle vignette & luxury double gold border
      const vig = ctx.createLinearGradient(0, S * 0.68, 0, S);
      vig.addColorStop(0, 'rgba(12,35,64,0)');
      vig.addColorStop(1, 'rgba(12,35,64,0.78)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, S * 0.68, S, S * 0.32);

      ctx.strokeStyle = '#e6c98a';
      ctx.lineWidth = 10;
      ctx.strokeRect(12, 12, S - 24, S - 24);

      ctx.fillStyle = '#f5dda4';
      ctx.font = '800 18px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('OCGB KOREAN GOLF LEAGUE', 32, S - 54);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 32px sans-serif';
      ctx.fillText(member.name.toUpperCase(), 32, S - 22);
    } else if (theme === 'tour_swing') {
      // Sunset fairway gradient sky & rolling emerald hill
      const sky = ctx.createLinearGradient(0, 0, 0, S);
      sky.addColorStop(0, '#0b2240');
      sky.addColorStop(0.55, '#1d4973');
      sky.addColorStop(0.8, '#d98f4e');
      sky.addColorStop(1, '#1a4d36');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, S, S);

      // Sunburst behind portrait
      const sun = ctx.createRadialGradient(S * 0.34, S * 0.42, 20, S * 0.34, S * 0.42, 310);
      sun.addColorStop(0, 'rgba(255, 223, 148, 0.55)');
      sun.addColorStop(1, 'rgba(255, 223, 148, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, S, S);

      // Rolling fairway silhouette at bottom
      ctx.fillStyle = '#14452f';
      ctx.beginPath();
      ctx.moveTo(0, S * 0.78);
      ctx.quadraticCurveTo(S * 0.35, S * 0.67, S, S * 0.76);
      ctx.lineTo(S, S);
      ctx.lineTo(0, S);
      ctx.closePath();
      ctx.fill();

      // Big centered-left user portrait (crisp circular medallion with gold ring!)
      const cx = S * 0.38;
      const cy = S * 0.44;
      const r = 205;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
      ctx.fillStyle = '#e6c98a';
      ctx.fill();
      ctx.restore();

      drawUserPortrait(cx - r, cy - r, r * 2, r * 2, { cx, cy, r });

      // Dynamic Tour Golfer Swing Silhouette overlapping right side
      drawGolferSwingSilhouette(ctx, S * 0.81, S * 0.63, 1.85, '#0a1c34');

      // Flying golf ball trail
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(S * 0.82, S * 0.27);
      ctx.quadraticCurveTo(S * 0.68, S * 0.08, S * 0.45, S * 0.07);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(S * 0.44, S * 0.07, 7, 0, Math.PI * 2);
      ctx.fill();

      // Bottom Championship Banner
      ctx.fillStyle = 'rgba(10, 26, 48, 0.9)';
      ctx.fillRect(0, S - 92, S, 92);
      ctx.fillStyle = '#9b1c22';
      ctx.fillRect(0, S - 96, S, 5);

      ctx.fillStyle = '#f5dda4';
      ctx.font = '800 17px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`OCGB TOUR PRO • HCP ${member.handicap.toFixed(1)}`, 28, S - 56);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic 900 36px Georgia, serif';
      ctx.fillText(member.name, 28, S - 18);
    } else if (theme === 'magazine_cover') {
      // Full-bleed portrait as a fun Golf Magazine Cover!
      drawUserPortrait(0, 0, S, S);

      // Top & bottom contrast gradient for magazine typography
      const topG = ctx.createLinearGradient(0, 0, 0, 180);
      topG.addColorStop(0, 'rgba(10, 24, 44, 0.84)');
      topG.addColorStop(1, 'rgba(10, 24, 44, 0)');
      ctx.fillStyle = topG;
      ctx.fillRect(0, 0, S, 180);

      const botG = ctx.createLinearGradient(0, S - 210, 0, S);
      botG.addColorStop(0, 'rgba(10, 24, 44, 0)');
      botG.addColorStop(1, 'rgba(10, 24, 44, 0.92)');
      ctx.fillStyle = botG;
      ctx.fillRect(0, S - 210, S, 210);

      // Magazine outer border
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, S - 14, S - 14);

      // Masthead: OCGB DIGEST
      ctx.fillStyle = '#d9232a';
      ctx.font = '900 76px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('OCGB DIGEST', S / 2, 88);

      ctx.fillStyle = '#f5dda4';
      ctx.font = '800 15px sans-serif';
      ctx.fillText('ORANGE COUNTY’S #1 KOREAN GOLF MAGAZINE • 2027 SPECIAL', S / 2, 114);

      // Fun side cover blurbs
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffe27a';
      ctx.font = '900 22px sans-serif';
      ctx.fillText('300 YD BOMBER!', 28, S - 146);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 16px sans-serif';
      ctx.fillText('Secret WITB Inside →', 28, S - 122);

      // Right badge circle
      ctx.save();
      ctx.fillStyle = '#9b1c22';
      ctx.beginPath();
      ctx.arc(S - 86, S - 142, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f5dda4';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '900 15px sans-serif';
      ctx.fillText('GHIN', S - 86, S - 150);
      ctx.font = '900 28px sans-serif';
      ctx.fillStyle = '#f5dda4';
      ctx.fillText(member.handicap.toFixed(1), S - 86, S - 120);
      ctx.restore();

      // Big Cover Star Name
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic 900 44px Georgia, serif';
      ctx.fillText(member.name, 28, S - 42);
    } else if (theme === 'masters_champ') {
      // Augusta Emerald Green & Gold Championship Frame
      const grn = ctx.createLinearGradient(0, 0, S, S);
      grn.addColorStop(0, '#07422a');
      grn.addColorStop(0.5, '#0b5c3b');
      grn.addColorStop(1, '#052b1b');
      ctx.fillStyle = grn;
      ctx.fillRect(0, 0, S, S);

      // Subtle diagonal championship pinstripes
      ctx.strokeStyle = 'rgba(245, 221, 164, 0.08)';
      ctx.lineWidth = 10;
      for (let i = -S; i < S * 2; i += 44) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i - S, S);
        ctx.stroke();
      }

      // Large Portrait Circle
      const cx = S / 2;
      const cy = S * 0.44;
      const r = 212;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
      ctx.fillStyle = '#e6c98a';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
      ctx.fillStyle = '#07422a';
      ctx.fill();

      drawUserPortrait(cx - r, cy - r, r * 2, r * 2, { cx, cy, r });

      // Top Gold Championship Crest Text
      ctx.fillStyle = '#f5dda4';
      ctx.font = '900 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('★  OCGB GREEN JACKET CLUB  ★', S / 2, 46);

      // Bottom Gold Ribbon Banner
      ctx.fillStyle = '#e6c98a';
      ctx.fillRect(54, S - 108, S - 108, 72);
      ctx.strokeStyle = '#07422a';
      ctx.lineWidth = 3;
      ctx.strokeRect(60, S - 102, S - 120, 60);

      ctx.fillStyle = '#073823';
      ctx.font = 'italic 900 34px Georgia, serif';
      ctx.fillText(member.name, S / 2, S - 64);
      ctx.font = '800 14px sans-serif';
      ctx.fillText(`2027 CONTENDER • GHIN ${member.handicap.toFixed(1)}`, S / 2, S - 43);
    } else if (theme === 'fairway_boss') {
      // Fun Comic Golden Sunburst Backdrop
      ctx.fillStyle = '#0c2340';
      ctx.fillRect(0, 0, S, S);
      const rays = 16;
      for (let i = 0; i < rays; i++) {
        ctx.beginPath();
        ctx.moveTo(S / 2, S * 0.45);
        const a1 = (i * 2 * Math.PI) / rays;
        const a2 = ((i + 0.5) * 2 * Math.PI) / rays;
        ctx.arc(S / 2, S * 0.45, S, a1, a2);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? 'rgba(230, 201, 138, 0.22)' : 'rgba(155, 28, 34, 0.22)';
        ctx.fill();
      }

      // Large Rounded Portrait Card
      const pad = 64;
      const box = S - pad * 2;
      ctx.save();
      ctx.fillStyle = '#f5dda4';
      ctx.fillRect(pad - 8, 52, box + 16, box - 26);
      drawUserPortrait(pad, 60, box, box - 42);
      ctx.restore();

      // Fun Tilted Crimson Stamp Top-Right
      ctx.save();
      ctx.translate(S - 110, 92);
      ctx.rotate(0.18);
      ctx.fillStyle = '#9b1c22';
      ctx.fillRect(-84, -26, 168, 52);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(-79, -21, 158, 42);
      ctx.fillStyle = '#ffe58f';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BIRDIE HUNTER!', 0, 7);
      ctx.restore();

      // Fun bottom arcade plate
      ctx.fillStyle = '#9b1c22';
      ctx.fillRect(42, S - 98, S - 84, 68);
      ctx.strokeStyle = '#f5dda4';
      ctx.lineWidth = 4;
      ctx.strokeRect(42, S - 98, S - 84, 68);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${member.name.toUpperCase()}`, S / 2, S - 58);
      ctx.fillStyle = '#f5dda4';
      ctx.font = '800 15px sans-serif';
      ctx.fillText('FAIRWAY LEGEND • OCGB 2027', S / 2, S - 37);
    } else if (theme === 'guardian_card') {
      // Guardian Team Collector Card
      const bg = ctx.createLinearGradient(0, 0, S, S);
      bg.addColorStop(0, teamPill);
      bg.addColorStop(1, '#081629');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, S, S);

      // Decorative diagonal crimson/gold sash
      ctx.fillStyle = 'rgba(230, 201, 138, 0.16)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(S * 0.65, 0);
      ctx.lineTo(0, S * 0.65);
      ctx.closePath();
      ctx.fill();

      drawUserPortrait(36, 36, S - 72, S - 148);

      ctx.strokeStyle = '#e6c98a';
      ctx.lineWidth = 5;
      ctx.strokeRect(36, 36, S - 72, S - 148);

      // Top team ribbon
      ctx.fillStyle = teamAccent;
      ctx.fillRect(36, 36, 210, 42);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`OCGB • ${teamKr}`, 52, 63);

      // Bottom player nameplate
      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic 900 36px Georgia, serif';
      ctx.fillText(member.name, 40, S - 56);
      ctx.fillStyle = '#e6c98a';
      ctx.font = '800 17px sans-serif';
      ctx.fillText(`2027 GUARDIAN ROSTER  |  GHIN ${member.handicap.toFixed(1)}`, 40, S - 26);
    }
  }, [open, sourceImg, theme, autoEnhance, warmGlow, zoom, offsetX, offsetY, member, team]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      // Original HD Photo mode: upload the exact untouched original file!
      if (theme === 'original') {
        if (!pickedFile) {
          throw new Error(
            lang === 'kr'
              ? '먼저 기기에서 새 원본 사진을 선택해 주세요.'
              : 'Please choose a new original photo from your device first.',
          );
        }
        await onSaveBlob(pickedFile);
        onClose();
        return;
      }

      const canvas = canvasRef.current;
      if (!canvas) return;
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.94),
      );
      if (!blob) throw new Error('Could not export image.');
      const file = new File([blob], `ocgb-profile-${member.id}.jpg`, { type: 'image/jpeg' });
      await onSaveBlob(file);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save photo');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#071526]/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[94vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-gradient-to-r from-[#0c2340] to-[#15365f] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Wand2 className="w-5 h-5 text-[#e6c98a]" />
            <div>
              <div className="text-[10px] font-extrabold tracking-widest text-[#e6c98a] uppercase">
                OCGB PHOTO STUDIO
              </div>
              <h3 className="font-editorial italic font-bold text-xl leading-tight">
                {lang === 'kr'
                  ? '프로필 사진 자동 보정 & 골프 합성 스튜디오'
                  : 'Profile Photo Enhancer & Golf Card Studio'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Large Live Preview (Original Image or HD Composite Canvas) */}
          <div className="lg:col-span-6 flex flex-col items-center space-y-3">
            <div className="w-full max-w-[380px] aspect-square rounded-2xl overflow-hidden shadow-xl border-2 border-[#d6ccb9] bg-[#0c2340] flex items-center justify-center">
              {theme === 'original' ? (
                pickedPreviewUrl || member.profilePhoto ? (
                  <img
                    src={pickedPreviewUrl || member.profilePhoto}
                    alt={member.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-sm font-bold text-[#e6c98a]">
                    {lang === 'kr' ? '사진을 선택해 주세요' : 'Please choose a photo'}
                  </span>
                )
              ) : (
                <canvas ref={canvasRef} className="w-full h-full block" />
              )}
            </div>

            <label className="w-full max-w-[380px] min-h-[46px] rounded-xl bg-[#0e2847] hover:bg-[#193b63] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-colors">
              <Upload className="w-4 h-4 text-[#e6c98a]" />
              <span>
                {lang === 'kr' ? '내 얼굴 / 새 사진 불러오기' : 'Choose New Photo from Device'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFilePick}
              />
            </label>
            {pickedFile && (
              <p className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 w-full max-w-[380px] truncate text-center">
                ✓ {pickedFile.name} ({(pickedFile.size / (1024 * 1024)).toFixed(2)} MB)
              </p>
            )}
          </div>

          {/* Right: Themes + Auto-Enhance & Position Controls */}
          <div className="lg:col-span-6 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                {error}
              </div>
            )}

            {/* Theme Selector Grid */}
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#334b66] mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#9b1c22]" />
                <span>
                  {lang === 'kr'
                    ? '1. 골프 합성 스타일 선택 (6종)'
                    : '1. Choose Golf Composite Theme'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {STUDIO_THEMES.map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      className={`text-left p-2.5 rounded-xl border-2 transition-all cursor-pointer ${
                        active
                          ? 'border-[#9b1c22] bg-[#fff8f0] shadow-xs'
                          : 'border-[#e3dac8] bg-white hover:border-[#0e2847]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0e2847]">
                        <span>{t.badge}</span>
                        <span>{lang === 'kr' ? t.labelKr : t.labelEn}</span>
                      </div>
                      <p className="text-[10.5px] text-[#5a6f86] mt-0.5 line-clamp-1">
                        {t.descKr}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Auto Portrait Touch-Up & Zoom/Position (only for composite themes) */}
            {theme === 'original' ? (
              <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 p-4 text-xs font-semibold text-emerald-900 leading-relaxed">
                {lang === 'kr'
                  ? '선택하신 원본 사진 파일이 해상도 손실·압축 없이 그대로 클라우드에 고화질로 저장됩니다. (합성/보정을 원하시면 위 스타일 중 하나를 선택해 주세요)'
                  : 'Your selected photo will be uploaded at full original resolution with zero compression or downscaling. (Pick any style above if you want golf card effects.)'}
              </div>
            ) : (
              <div className="rounded-xl bg-white border border-[#e3dac8] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#0e2847] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoEnhance}
                    onChange={(e) => setAutoEnhance(e.target.checked)}
                    className="w-4 h-4 accent-[#9b1c22]"
                  />
                  <span>
                    {lang === 'kr'
                      ? '2. 자동 인물 보정 (밝기·생기·따뜻한 톤)'
                      : '2. Auto Portrait Enhance (Bright + Warm Glow)'}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1.12);
                    setOffsetX(0);
                    setOffsetY(0);
                    setWarmGlow(25);
                    setAutoEnhance(true);
                  }}
                  className="text-[11px] font-bold text-[#5a6f86] hover:text-[#9b1c22] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{lang === 'kr' ? '초기화' : 'Reset'}</span>
                </button>
              </div>

              {autoEnhance && (
                <div>
                  <div className="flex justify-between text-[11px] font-bold text-[#4a6078] mb-1">
                    <span>{lang === 'kr' ? '보정 화사함 강도' : 'Glow Intensity'}</span>
                    <span>{warmGlow}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    value={warmGlow}
                    onChange={(e) => setWarmGlow(Number(e.target.value))}
                    className="w-full accent-[#9b1c22]"
                  />
                </div>
              )}

              <div>
                <div className="flex justify-between text-[11px] font-bold text-[#4a6078] mb-1">
                  <span className="inline-flex items-center gap-1">
                    <ZoomIn className="w-3 h-3" />
                    {lang === 'kr' ? '얼굴 확대 / 축소' : 'Zoom Face'}
                  </span>
                  <span>{Math.round(zoom * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.9}
                  max={2.2}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-[#0e2847]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] font-bold text-[#4a6078] mb-1">
                    <span className="inline-flex items-center gap-1">
                      <Move className="w-3 h-3" />
                      {lang === 'kr' ? '좌우 위치' : 'Left / Right'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-80}
                    max={80}
                    value={offsetX}
                    onChange={(e) => setOffsetX(Number(e.target.value))}
                    className="w-full accent-[#0e2847]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-bold text-[#4a6078] mb-1">
                    <span>{lang === 'kr' ? '상하 위치' : 'Up / Down'}</span>
                  </div>
                  <input
                    type="range"
                    min={-80}
                    max={80}
                    value={offsetY}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="w-full accent-[#0e2847]"
                  />
                </div>
              </div>
            </div>
            )}

            {/* Save Button */}
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                {error}
              </div>
            )}
            <button
              type="button"
              disabled={saving || (theme === 'original' ? !pickedFile : !sourceImg)}
              onClick={handleSave}
              className="w-full min-h-[50px] rounded-xl bg-gradient-to-r from-[#9b1c22] to-[#b5242b] hover:from-[#82151a] hover:to-[#9b1c22] text-white text-sm sm:text-base font-extrabold shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <span>{lang === 'kr' ? '저장 중...' : 'Saving...'}</span>
              ) : (
                <>
                  <Check className="w-5 h-5" />
                  <span>
                    {theme === 'original'
                      ? lang === 'kr'
                        ? '원본 고화질 사진으로 프로필 저장!'
                        : 'Save Original HD Profile Photo'
                      : lang === 'kr'
                        ? '고화질 보정·합성 사진으로 저장!'
                        : 'Save HD Golf Profile Photo'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
