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
  let pathname = '/';
  if (params?.photo) {
    pathname = '/board/gallery';
  } else if (params?.post) {
    pathname = '/board/club';
  } else if (params?.tournament === 't1-talega') {
    pathname = '/schedule/talega-opener';
  } else if (params?.tournament) {
    pathname = '/schedule';
  }
  const url = new URL(pathname, SITE_ORIGIN);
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

export type ClipboardRichBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; url: string; alt?: string }
  | { type: 'video'; url: string };

export interface ParsedRichClipboard {
  title: string;
  body: string;
  bandUrl: string;
  imageUrls: string[];
  videoUrls: string[];
  blocks: ClipboardRichBlock[];
}

const NOISE_IMAGE_RE =
  /(?:\/static\/bandweb\/|favicon|\/emoji\/|\/emoticon|sticker|sprite|badge|icon[_-]|\/icons\/|blank\.gif|spacer\.gif|pixel\.gif|profile[_-]?img|avatar|type=(?:s|c\d{2}|f[1-6]\d|m[1-6]\d)(?:&|$))/i;

function isLikelyContentImageUrl(url: string, el?: Element): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/svg')) return false;
  if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('data:image/')) return false;
  if (NOISE_IMAGE_RE.test(trimmed)) return false;

  if (el) {
    const alt = (el.getAttribute('alt') || '').toLowerCase();
    const cls = (el.getAttribute('class') || '').toLowerCase();
    if (/(?:emoji|emoticon|sticker|avatar|profile|badge|icon)/i.test(cls)) return false;
    if (/^(?:profile|avatar|icon|logo|band)$/i.test(alt.trim())) return false;

    const wAttr = parseInt(el.getAttribute('width') || '', 10);
    const hAttr = parseInt(el.getAttribute('height') || '', 10);
    if (!Number.isNaN(wAttr) && !Number.isNaN(hAttr) && wAttr <= 48 && hAttr <= 48) {
      return false;
    }
  }
  return true;
}

function extractCssBgUrl(styleAttr: string): string | null {
  if (!styleAttr || !styleAttr.includes('url(')) return null;
  const match = styleAttr.match(/url\(\s*['"]?([^'")\s]+)['"]?\s*\)/i);
  return match?.[1] ?? null;
}

const BLOCK_TAGS = new Set([
  'P',
  'DIV',
  'SECTION',
  'ARTICLE',
  'LI',
  'UL',
  'OL',
  'BLOCKQUOTE',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'TR',
  'FIGURE',
  'FIGCAPTION',
  'PRE',
]);

/**
 * Parses `clipboardData.getData('text/html')` (from Naver BAND web, blogs, KakaoTalk, etc.)
 * preserving the EXACT interleaving order of paragraphs, images, and embedded videos,
 * while filtering out UI sprites, tiny icons, and profile avatars.
 */
export function parseRichClipboardHtml(html: string, plainFallback = ''): ParsedRichClipboard {
  const plainParsed = parseBandPasteText(plainFallback);
  if (!html || typeof DOMParser === 'undefined') {
    const fallbackBlocks: ClipboardRichBlock[] = [];
    if (plainParsed.body) fallbackBlocks.push({ type: 'text', text: plainParsed.body });
    plainParsed.videoUrls.forEach((url) => fallbackBlocks.push({ type: 'video', url }));
    return {
      title: plainParsed.title,
      body: plainParsed.body,
      bandUrl: plainParsed.bandUrl,
      imageUrls: [],
      videoUrls: plainParsed.videoUrls,
      blocks: fallbackBlocks,
    };
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  const seenImages = new Set<string>();
  const seenVideos = new Set<string>();
  const imageUrls: string[] = [];
  const videoUrls: string[] = [...plainParsed.videoUrls];
  videoUrls.forEach((v) => seenVideos.add(v));

  let bandUrl = plainParsed.bandUrl;
  const rawBlocks: ClipboardRichBlock[] = [];
  let textBuf = '';

  const flushText = () => {
    const cleaned = textBuf
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    textBuf = '';
    if (!cleaned) return;
    const prev = rawBlocks[rawBlocks.length - 1];
    if (prev && prev.type === 'text') {
      prev.text = `${prev.text}\n\n${cleaned}`;
    } else {
      rawBlocks.push({ type: 'text', text: cleaned });
    }
  };

  const pushImage = (url: string, alt?: string, el?: Element) => {
    if (!isLikelyContentImageUrl(url, el)) return;
    if (seenImages.has(url)) return;
    seenImages.add(url);
    imageUrls.push(url);
    flushText();
    rawBlocks.push({ type: 'image', url, alt: alt?.trim() || undefined });
  };

  const pushVideo = (url: string) => {
    const clean = (url || '').trim();
    if (!clean || !/^https?:\/\//i.test(clean)) return;
    if (seenVideos.has(clean)) return;
    seenVideos.add(clean);
    videoUrls.push(clean);
    flushText();
    rawBlocks.push({ type: 'video', url: clean });
  };

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      textBuf += node.textContent || '';
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as Element;
    const tag = el.tagName.toUpperCase();
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'SVG' || tag === 'BUTTON') {
      return;
    }

    if (tag === 'BR') {
      textBuf += '\n';
      return;
    }

    if (tag === 'IMG') {
      const src =
        el.getAttribute('data-original') ||
        el.getAttribute('data-src') ||
        el.getAttribute('src') ||
        '';
      pushImage(src, el.getAttribute('alt') || undefined, el);
      return;
    }

    if (tag === 'VIDEO') {
      const directSrc = el.getAttribute('src');
      const sourceSrc = el.querySelector('source')?.getAttribute('src');
      const videoSrc = directSrc || sourceSrc || '';
      const poster = el.getAttribute('poster') || '';
      if (videoSrc && /^https?:\/\//i.test(videoSrc)) {
        pushVideo(videoSrc);
      } else if (poster) {
        pushImage(poster, 'Video thumbnail', el);
      }
      return;
    }

    if (tag === 'IFRAME') {
      const src = el.getAttribute('src') || '';
      const target = parseEmbeddableVideo(src);
      if (target.kind === 'youtube' || target.kind === 'vimeo') {
        pushVideo(src);
      }
      return;
    }

    if (tag === 'A') {
      const href = (el.getAttribute('href') || '').trim();
      if (href && /^https?:\/\//i.test(href)) {
        if (/band\.us/i.test(href) && !bandUrl) {
          bandUrl = href;
        } else {
          const target = parseEmbeddableVideo(href);
          if (target.kind === 'youtube' || target.kind === 'vimeo' || target.kind === 'direct') {
            pushVideo(href);
          }
        }
      }
    }

    // Some BAND collage tiles render photos via CSS background-image on div/span/a
    const styleAttr = el.getAttribute('style') || '';
    const bgUrl = extractCssBgUrl(styleAttr);
    if (bgUrl) {
      pushImage(bgUrl, undefined, el);
    }

    const isBlock = BLOCK_TAGS.has(tag);
    if (isBlock && textBuf && !textBuf.endsWith('\n')) {
      textBuf += '\n';
    }

    Array.from(el.childNodes).forEach(walk);

    if (isBlock && textBuf && !textBuf.endsWith('\n')) {
      textBuf += '\n';
    }
  };

  walk(doc.body);
  flushText();

  // Derive title & clean body from the first text block (or plain fallback)
  let title = plainParsed.title;
  const finalBlocks: ClipboardRichBlock[] = [];
  let extractedTitleFromFirstText = false;

  for (const blk of rawBlocks) {
    if (blk.type === 'text') {
      // Remove raw duplicate bandUrl / videoUrl lines from text blocks
      const cleanedLines = blk.text
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => {
          if (!l) return true;
          if (bandUrl && l === bandUrl) return false;
          if (videoUrls.includes(l)) return false;
          return true;
        });

      const joined = cleanedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
      if (!joined) continue;

      if (!extractedTitleFromFirstText) {
        extractedTitleFromFirstText = true;
        const parsedHead = parseBandPasteText(joined);
        if (!title && parsedHead.title) title = parsedHead.title;
        if (parsedHead.bandUrl && !bandUrl) bandUrl = parsedHead.bandUrl;
        if (parsedHead.body) {
          finalBlocks.push({ type: 'text', text: parsedHead.body });
        }
      } else {
        finalBlocks.push({ type: 'text', text: joined });
      }
    } else {
      finalBlocks.push(blk);
    }
  }

  // Append any video URLs discovered only in plain text
  const blockVideoUrls = new Set(
    finalBlocks.filter((b): b is { type: 'video'; url: string } => b.type === 'video').map((b) => b.url),
  );
  for (const vu of videoUrls) {
    if (!blockVideoUrls.has(vu)) {
      finalBlocks.push({ type: 'video', url: vu });
    }
  }

  const combinedBody = finalBlocks
    .filter((b): b is { type: 'text'; text: string } => b.type === 'text')
    .map((b) => b.text)
    .join('\n\n')
    .trim();

  return {
    title,
    body: combinedBody || plainParsed.body,
    bandUrl,
    imageUrls,
    videoUrls,
    blocks: finalBlocks,
  };
}

/**
 * Converts an inline `data:image/...` URI (from pasted HTML) into a File object
 * so it gets uploaded to Supabase Storage CDN on publish.
 */
export function dataUrlToImageFile(dataUrl: string, index = 0): File | null {
  try {
    const [header, b64] = dataUrl.split(',');
    if (!header || !b64) return null;
    const mimeMatch = header.match(/data:(image\/[a-zA-Z0-9.+-]+);base64/);
    if (!mimeMatch) return null;
    const mime = mimeMatch[1];
    const ext = mime.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new File([bytes], `pasted-image-${Date.now()}-${index}.${ext}`, { type: mime });
  } catch {
    return null;
  }
}
