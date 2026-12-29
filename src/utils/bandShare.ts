const SITE_ORIGIN = 'https://ocgbleague.com';
export const OCGB_BAND_URL = 'https://www.band.us/band/63463772';
export const OCGB_SCGA_URL = 'https://membership.scga.org/start/join/?cid=7121';

export interface BandSharePayload {
  title: string;
  summary?: string;
  params?: Record<string, string>;
}

/**
 * Builds a canonical ocgbleague.com deep-link URL so members clicking a shared link
 * from Naver BAND land directly on the exact post, gallery photo, or tournament.
 */
export function buildShareUrl(params?: Record<string, string>): string {
  const url = new URL(SITE_ORIGIN);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v) url.searchParams.set(k, v);
    });
  }
  return url.toString();
}

/**
 * Opens Naver BAND's official Web/App Share plugin (no API key required).
 */
export function openBandShare(payload: BandSharePayload): string {
  const shareUrl = buildShareUrl(payload.params);
  const lines = [
    `[OCGB] ${payload.title.trim()}`,
    payload.summary?.trim() ? payload.summary.trim().slice(0, 140) : '',
    shareUrl,
  ].filter(Boolean);
  const body = lines.join('\n');
  const bandPluginUrl = `https://band.us/plugin/share?body=${encodeURIComponent(body)}&route=${encodeURIComponent('ocgbleague.com')}`;
  window.open(bandPluginUrl, '_blank', 'noopener,noreferrer');
  return shareUrl;
}

/**
 * Copies the formatted title + deep-link URL to the clipboard for pasting into BAND or KakaoTalk.
 */
export async function copyShareText(payload: BandSharePayload): Promise<boolean> {
  const shareUrl = buildShareUrl(payload.params);
  const text = `[OCGB] ${payload.title.trim()}\n${shareUrl}`;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch {
    return false;
  }
}

export interface ParsedVideoTarget {
  kind: 'youtube' | 'vimeo' | 'direct' | 'band' | 'link';
  embedUrl: string;
}

/**
 * Resolves any pasted/uploaded video URL into an embeddable player target:
 * - YouTube / Shorts / youtu.be -> responsive YouTube iframe embed
 * - Vimeo -> responsive Vimeo iframe embed
 * - Direct MP4/MOV/WEBM/blob/Storage CDN -> native HTML5 <video> player
 * - BAND video/post URL -> styled BAND video card
 */
export function parseEmbeddableVideo(rawUrl: string): ParsedVideoTarget {
  const url = (rawUrl || '').trim();
  if (!url) return { kind: 'link', embedUrl: '' };

  if (
    url.startsWith('blob:') ||
    url.startsWith('data:video/') ||
    url.includes('/video-') ||
    /\.(mp4|mov|webm|m4v|ogv)(\?|#|$)/i.test(url)
  ) {
    return { kind: 'direct', embedUrl: url };
  }

  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i,
  );
  if (ytMatch) {
    return {
      kind: 'youtube',
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}`,
    };
  }

  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch) {
    return {
      kind: 'vimeo',
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
    };
  }

  if (/band\.us/i.test(url)) {
    return { kind: 'band', embedUrl: url };
  }

  return { kind: 'link', embedUrl: url };
}

export interface ParsedBandImport {
  title: string;
  body: string;
  bandUrl: string;
  videoUrls: string[];
}

/**
 * Smartly parses raw text copied/shared from Naver BAND app or web:
 * - Extracts any band.us post link as `bandUrl`
 * - Extracts YouTube / Vimeo / direct video URLs into `videoUrls`
 * - Strips BAND's trailing boilerplate lines
 * - Splits the first meaningful line into a crisp Title and keeps the rest as Body
 */
export function parseBandPasteText(raw: string): ParsedBandImport {
  const normalized = (raw || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return { title: '', body: '', bandUrl: '', videoUrls: [] };
  }

  const urlRegex = /https?:\/\/[^\s<>"')]+/gi;
  const allUrls = normalized.match(urlRegex) ?? [];

  let bandUrl = '';
  const videoUrls: string[] = [];

  for (const u of allUrls) {
    const clean = u.replace(/[.,;!?]+$/, '');
    if (/band\.us/i.test(clean)) {
      if (!bandUrl) bandUrl = clean;
    } else {
      const target = parseEmbeddableVideo(clean);
      if (target.kind === 'youtube' || target.kind === 'vimeo' || target.kind === 'direct') {
        if (!videoUrls.includes(clean)) videoUrls.push(clean);
      }
    }
  }

  const boilerplateRe =
    /^(?:네이버\s*밴드에서|밴드에서\s*확인|band\s*앱에서|shared\s*from\s*band|\[band\]|\-\s*band)/i;

  const cleanedLines = normalized
    .split('\n')
    .map((line) => {
      let l = line.trim();
      if (bandUrl && l === bandUrl) return '';
      for (const vu of videoUrls) {
        if (l === vu) return '';
      }
      if (boilerplateRe.test(l)) return '';
      // Strip inline band.us URL if appended at end of line
      if (bandUrl && l.includes(bandUrl)) {
        l = l.replace(bandUrl, '').trim();
      }
      return l;
    });

  // Collapse excessive blank lines
  const compact: string[] = [];
  for (const line of cleanedLines) {
    if (line === '') {
      if (compact.length > 0 && compact[compact.length - 1] !== '') {
        compact.push('');
      }
    } else {
      compact.push(line);
    }
  }
  while (compact.length > 0 && compact[compact.length - 1] === '') compact.pop();

  if (compact.length === 0) {
    return { title: '', body: '', bandUrl, videoUrls };
  }

  const firstLine = compact[0];
  const restLines = compact.slice(1);
  while (restLines.length > 0 && restLines[0] === '') restLines.shift();

  let title = firstLine;
  let body = restLines.join('\n').trim();

  // If user pasted a single long paragraph with no line breaks, build a clean title & keep full text in body
  if (!body && firstLine.length > 65) {
    const sentenceEnd = firstLine.search(/[.!?]\s/);
    if (sentenceEnd > 10 && sentenceEnd <= 75) {
      title = firstLine.slice(0, sentenceEnd + 1).trim();
    } else {
      title = `${firstLine.slice(0, 60).trim()}...`;
    }
    body = firstLine;
  } else if (title.length > 90) {
    title = `${title.slice(0, 88).trim()}…`;
  }

  return { title, body, bandUrl, videoUrls };
}
