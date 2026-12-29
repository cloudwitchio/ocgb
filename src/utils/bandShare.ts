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
