import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  ExternalLink,
  Film,
  Heart,
  Images,
  Link2,
  MessageCircle,
  Pencil,
  PlayCircle,
  Plus,
  Send,
  Share2,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import {
  api,
  isDirectVideoFile,
  isVideoMediaUrl,
  type GalleryPhoto,
  type Member,
} from '../types/api';
import {
  copyShareText,
  dataUrlToImageFile,
  openBandShare,
  parseBandPasteText,
  parseEmbeddableVideo,
  parseRichClipboardHtml,
} from '../utils/bandShare';

interface GalleryPageProps {
  lang: Lang;
  photos: GalleryPhoto[];
  currentUser: Member | null;
  embedded?: boolean;
  initialPhotoId?: string | null;
  onClearInitialPhoto?: () => void;
  onRefresh: () => Promise<void>;
  onRequireLogin: () => void;
  onNotify: (msg: string) => void;
}

const ALBUMS = ['all', 'tournament', 'free'] as const;
const MAX_UPLOAD_FILES = 10;
const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i;
const isImageFile = (f: File) => f.type.startsWith('image/') || IMAGE_EXT_RE.test(f.name);
const isSupportedMediaFile = (f: File) => isImageFile(f) || isDirectVideoFile(f);

export const GalleryPage: React.FC<GalleryPageProps> = ({
  lang,
  photos,
  currentUser,
  embedded = false,
  initialPhotoId,
  onClearInitialPhoto,
  onRefresh,
  onRequireLogin,
  onNotify,
}) => {
  const tr = TRANSLATIONS[lang];
  const [album, setAlbum] = useState<(typeof ALBUMS)[number]>('all');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [likingId, setLikingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Multi-photo & video upload / edit form + Easy BAND Import helper
  const [editingPhoto, setEditingPhoto] = useState<GalleryPhoto | null>(null);
  const [keptImages, setKeptImages] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [bandUrl, setBandUrl] = useState('');
  const [showBandPaste, setShowBandPaste] = useState(false);
  const [bandPasteRaw, setBandPasteRaw] = useState('');
  const [bandPastedImages, setBandPastedImages] = useState<string[]>([]);
  const [bandPastedVideos, setBandPastedVideos] = useState<string[]>([]);
  const [videoUrlDraft, setVideoUrlDraft] = useState('');
  const [uploadAlbum, setUploadAlbum] = useState<'tournament' | 'free'>('tournament');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [uploadErr, setUploadErr] = useState('');
  const [isDraggingDrop, setIsDraggingDrop] = useState(false);

  const openNewUploadModal = (withBandImport = false) => {
    setEditingPhoto(null);
    setKeptImages([]);
    setTitle('');
    setCaption('');
    setBandUrl('');
    setShowBandPaste(withBandImport);
    setBandPasteRaw('');
    setBandPastedImages([]);
    setBandPastedVideos([]);
    setVideoUrlDraft('');
    setUploadAlbum('tournament');
    setSelectedFiles([]);
    setUploadErr('');
    setUploadOpen(true);
  };

  const openEditPhotoModal = (photo: GalleryPhoto) => {
    setEditingPhoto(photo);
    const existingImgs =
      Array.isArray(photo.images) && photo.images.length > 0 ? photo.images : [photo.imageUrl];
    setKeptImages(existingImgs);
    setTitle(lang === 'kr' ? photo.titleKr : photo.titleEn);
    setCaption(lang === 'kr' ? photo.captionKr : photo.captionEn);
    setBandUrl(photo.bandUrl ?? '');
    setShowBandPaste(false);
    setBandPasteRaw('');
    setBandPastedImages([]);
    setBandPastedVideos([]);
    setVideoUrlDraft('');
    setUploadAlbum(photo.album === 'tournament' ? 'tournament' : 'free');
    setSelectedFiles([]);
    setUploadErr('');
    setActiveIndex(null);
    setUploadOpen(true);
  };

  const requestCloseUpload = () => {
    if (uploading) return;
    const hasUnsaved = !editingPhoto && (selectedFiles.length > 0 || keptImages.length > 0 || title.trim().length > 0);
    if (hasUnsaved) {
      const ok = window.confirm(
        lang === 'kr'
          ? '선택한 미디어와 입력 중인 내용이 있습니다. 닫으시겠습니까?'
          : 'Discard selected media and close?',
      );
      if (!ok) return;
    }
    setUploadOpen(false);
  };

  const visiblePhotos = useMemo(() => {
    if (album === 'all') return photos;
    return photos.filter((p) => p.album === album);
  }, [photos, album]);

  useEffect(() => {
    if (!initialPhotoId) return;
    setAlbum('all');
    const idx = photos.findIndex((p) => p.id === initialPhotoId);
    if (idx !== -1) {
      setActiveIndex(idx);
      setActiveSlideIndex(0);
    }
    onClearInitialPhoto?.();
  }, [initialPhotoId, photos, onClearInitialPhoto]);

  useEffect(() => {
    const urls = selectedFiles.map((f) => URL.createObjectURL(f));
    setPreviewUrls(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [selectedFiles]);

  useEffect(() => {
    setCommentText('');
  }, [activeIndex]);

  const activePhoto = activeIndex !== null ? visiblePhotos[activeIndex] ?? null : null;
  const activeImages = useMemo(() => {
    if (!activePhoto) return [];
    if (Array.isArray(activePhoto.images) && activePhoto.images.length > 0) {
      return activePhoto.images;
    }
    return [activePhoto.imageUrl];
  }, [activePhoto]);

  const safeSlideIndex = Math.min(activeSlideIndex, Math.max(0, activeImages.length - 1));
  const currentSlideUrl = activeImages[safeSlideIndex] ?? activePhoto?.imageUrl ?? '';

  const openPhoto = (idx: number) => {
    setActiveIndex(idx);
    setActiveSlideIndex(0);
  };

  const handleStepLightbox = (dir: -1 | 1) => {
    if (!activePhoto || activeIndex === null) return;
    const nextSlide = safeSlideIndex + dir;
    if (nextSlide >= 0 && nextSlide < activeImages.length) {
      setActiveSlideIndex(nextSlide);
      return;
    }
    if (visiblePhotos.length > 1) {
      const nextPhotoIdx = (activeIndex + dir + visiblePhotos.length) % visiblePhotos.length;
      const nextPhoto = visiblePhotos[nextPhotoIdx];
      const nextImgs = nextPhoto?.images?.length ? nextPhoto.images : [nextPhoto.imageUrl];
      setActiveIndex(nextPhotoIdx);
      setActiveSlideIndex(dir === -1 ? nextImgs.length - 1 : 0);
    } else if (activeImages.length > 1) {
      setActiveSlideIndex((nextSlide + activeImages.length) % activeImages.length);
    }
  };

  const stepRef = useRef(handleStepLightbox);
  stepRef.current = handleStepLightbox;
  const closeUploadRef = useRef(requestCloseUpload);
  closeUploadRef.current = requestCloseUpload;

  useEffect(() => {
    if (!activePhoto && !uploadOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (uploadOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeUploadRef.current();
        }
        return;
      }
      if (activePhoto) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';
        if (e.key === 'Escape') {
          e.preventDefault();
          setActiveIndex(null);
        } else if (!isTyping && e.key === 'ArrowLeft') {
          e.preventDefault();
          stepRef.current(-1);
        } else if (!isTyping && e.key === 'ArrowRight') {
          e.preventDefault();
          stepRef.current(1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activePhoto, uploadOpen]);

  const openOriginalInNewTab = (src: string) => {
    if (!src) return;
    if (src.startsWith('data:')) {
      try {
        const [header, b64] = src.split(',');
        const mimeMatch = header.match(/data:([^;]+)/);
        const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
        return;
      } catch {
        // fallback below
      }
    }
    window.open(src, '_blank', 'noopener,noreferrer');
  };

  const addIncomingFiles = (incomingRaw: File[]) => {
    const incoming = incomingRaw.filter(isSupportedMediaFile);
    if (incoming.length === 0) {
      setUploadErr(
        lang === 'kr'
          ? '이미지(JPG, PNG, WEBP) 또는 동영상(MP4, MOV, WEBM) 파일만 업로드할 수 있습니다.'
          : 'Only image or video (MP4, MOV, WEBM) files can be uploaded.',
      );
      return;
    }
    const oversizedVideo = incoming.find(
      (f) => isDirectVideoFile(f) && f.size > 50 * 1024 * 1024,
    );
    if (oversizedVideo) {
      setUploadErr(
        lang === 'kr'
          ? `"${oversizedVideo.name}" 동영상 용량이 50MB를 초과합니다. 50MB 이하 파일로 올리거나 동영상 링크를 추가해 주세요.`
          : `"${oversizedVideo.name}" exceeds the 50MB limit. Use a smaller video or paste a video link.`,
      );
      return;
    }
    const maxNew = Math.max(0, MAX_UPLOAD_FILES - keptImages.length);
    if (selectedFiles.length + incoming.length > maxNew) {
      setUploadErr(
        lang === 'kr'
          ? `한 게시물당 최대 ${MAX_UPLOAD_FILES}개(사진+동영상)까지 등록할 수 있습니다.`
          : `Up to ${MAX_UPLOAD_FILES} media items per gallery post.`,
      );
    } else {
      setUploadErr('');
    }
    setSelectedFiles((prev) => [...prev, ...incoming].slice(0, maxNew));
  };

  const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (incoming.length === 0) return;
    addIncomingFiles(incoming);
  };

  const handleAddVideoUrl = () => {
    const raw = videoUrlDraft.trim();
    if (!raw) return;
    if (keptImages.length + selectedFiles.length >= MAX_UPLOAD_FILES) {
      setUploadErr(
        lang === 'kr'
          ? `최대 ${MAX_UPLOAD_FILES}개까지만 등록할 수 있습니다.`
          : `Maximum ${MAX_UPLOAD_FILES} items allowed.`,
      );
      return;
    }
    const norm = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    setKeptImages((prev) => [...prev, norm]);
    setVideoUrlDraft('');
    setUploadErr('');
  };

  const handleGalleryBandPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const pastedFiles = items
      .filter(
        (item) =>
          item.kind === 'file' &&
          (item.type.startsWith('image/') || item.type.startsWith('video/')),
      )
      .map((item) => item.getAsFile())
      .filter((f): f is File => Boolean(f));
    if (pastedFiles.length > 0) {
      addIncomingFiles(pastedFiles);
    }

    const html = e.clipboardData?.getData('text/html') ?? '';
    const plain = e.clipboardData?.getData('text/plain') ?? '';
    if (html && /(?:<img\b|<video\b|<iframe\b|background-image\s*:)/i.test(html)) {
      const parsed = parseRichClipboardHtml(html, plain);
      if (parsed.imageUrls.length > 0) {
        setBandPastedImages((prev) => {
          const next = bandPasteRaw.trim() ? [...prev] : [];
          parsed.imageUrls.forEach((u) => {
            if (!next.includes(u)) next.push(u);
          });
          return next;
        });
      }
      if (parsed.videoUrls.length > 0) {
        setBandPastedVideos((prev) => {
          const next = bandPasteRaw.trim() ? [...prev] : [];
          parsed.videoUrls.forEach((u) => {
            if (!next.includes(u)) next.push(u);
          });
          return next;
        });
      }
      if (parsed.bandUrl && !bandUrl.trim()) {
        setBandUrl(parsed.bandUrl);
      }
    }
  };

  const handleApplyBandPaste = () => {
    const parsed = parseBandPasteText(bandPasteRaw);
    const mergedVideos = [...new Set([...parsed.videoUrls, ...bandPastedVideos])];
    if (
      !parsed.title &&
      !parsed.body &&
      !parsed.bandUrl &&
      mergedVideos.length === 0 &&
      bandPastedImages.length === 0
    ) {
      setUploadErr(
        lang === 'kr'
          ? 'BAND에서 복사한 글이나 사진, 링크를 붙여넣어 주세요.'
          : 'Please paste copied BAND post text, photos, or link first.',
      );
      return;
    }
    if (parsed.title) setTitle(parsed.title);
    if (parsed.body) setCaption(parsed.body);
    if (parsed.bandUrl) setBandUrl(parsed.bandUrl);

    const dataFiles: File[] = [];
    const remoteMediaUrls: string[] = [];
    bandPastedImages.forEach((imgUrl, idx) => {
      if (imgUrl.startsWith('data:image/')) {
        const f = dataUrlToImageFile(imgUrl, idx);
        if (f) dataFiles.push(f);
      } else {
        remoteMediaUrls.push(imgUrl);
      }
    });
    mergedVideos.forEach((vu) => remoteMediaUrls.push(vu));

    if (remoteMediaUrls.length > 0) {
      setKeptImages((prev) => {
        const merged = [...prev];
        for (const u of remoteMediaUrls) {
          if (!merged.includes(u) && merged.length + selectedFiles.length < MAX_UPLOAD_FILES) {
            merged.push(u);
          }
        }
        return merged;
      });
    }
    if (dataFiles.length > 0) {
      addIncomingFiles(dataFiles);
    }

    setShowBandPaste(false);
    setBandPasteRaw('');
    setBandPastedImages([]);
    setBandPastedVideos([]);
    setUploadErr('');
  };

  const handleRemoveFile = (removeIdx: number) => {
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== removeIdx));
  };

  const moveKeptImage = (idx: number, dir: -1 | 1) => {
    setKeptImages((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const moveSelectedFile = (idx: number, dir: -1 | 1) => {
    setSelectedFiles((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleLike = async (photo: GalleryPhoto) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (likingId === photo.id) return;
    setLikingId(photo.id);
    try {
      await api.toggleGalleryLike(photo.id);
      await onRefresh();
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : lang === 'kr'
            ? '좋아요 처리 중 오류가 발생했습니다.'
            : 'Failed to update like.',
      );
    } finally {
      setLikingId(null);
    }
  };

  const handleDelete = async (photo: GalleryPhoto) => {
    if (!currentUser || !photo.canDelete) return;
    const confirmed = window.confirm(
      lang === 'kr'
        ? `"${photo.titleKr}" 게시물을 삭제하시겠습니까? 삭제 후 복구할 수 없습니다.`
        : `Delete "${photo.titleEn}" permanently? This cannot be undone.`,
    );
    if (!confirmed) return;
    setDeletingId(photo.id);
    try {
      await api.deleteGalleryPhoto(photo.id, photo.imageUrl);
      setActiveIndex(null);
      await onRefresh();
      onNotify(lang === 'kr' ? '갤러리 게시물이 삭제되었습니다.' : 'Gallery post deleted.');
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : lang === 'kr'
            ? '삭제에 실패했습니다.'
            : 'Failed to delete.',
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePhoto || submittingComment) return;
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (!commentText.trim()) return;
    setSubmittingComment(true);
    try {
      await api.addGalleryComment(activePhoto.id, commentText.trim());
      setCommentText('');
      await onRefresh();
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : lang === 'kr'
            ? '댓글 등록에 실패했습니다.'
            : 'Failed to post comment.',
      );
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    const totalCount = keptImages.length + selectedFiles.length;
    if (totalCount === 0 || !title.trim()) {
      setUploadErr(
        lang === 'kr'
          ? '제목과 사진 또는 동영상(1개 이상)을 선택해 주세요.'
          : 'Please add a title and at least one photo or video.',
      );
      return;
    }
    setUploading(true);
    setUploadProgress(
      selectedFiles.length > 0 ? { done: 0, total: selectedFiles.length } : null,
    );
    setUploadErr('');
    try {
      if (editingPhoto) {
        await api.updateGalleryPhoto(
          editingPhoto.id,
          {
            title: title.trim(),
            caption: caption.trim(),
            album: uploadAlbum,
            eventDate: editingPhoto.eventDate,
            keptImages,
            newFiles: selectedFiles,
            bandUrl: bandUrl.trim() || undefined,
          },
          (done, total) => setUploadProgress({ done, total }),
        );
        setEditingPhoto(null);
        setKeptImages([]);
        setTitle('');
        setCaption('');
        setBandUrl('');
        setSelectedFiles([]);
        setUploadOpen(false);
        await onRefresh();
        onNotify(lang === 'kr' ? '갤러리 게시물이 수정되었습니다!' : 'Gallery post updated!');
        return;
      }

      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('caption', caption.trim());
      fd.append('album', uploadAlbum);
      if (bandUrl.trim()) {
        const normBand = /^https?:\/\//i.test(bandUrl.trim())
          ? bandUrl.trim()
          : `https://${bandUrl.trim()}`;
        fd.append('bandUrl', normBand);
      }
      for (const f of selectedFiles) {
        fd.append('images', f);
      }
      for (const urlItem of keptImages) {
        fd.append('mediaUrls', urlItem);
      }
      await api.uploadGalleryPhoto(fd, (done, total) => setUploadProgress({ done, total }));
      const uploadedCount = keptImages.length + selectedFiles.length;
      setTitle('');
      setCaption('');
      setBandUrl('');
      setKeptImages([]);
      setSelectedFiles([]);
      setUploadOpen(false);
      await onRefresh();
      onNotify(
        lang === 'kr'
          ? `갤러리에 미디어 ${uploadedCount}개가 등록되었습니다!`
          : `${uploadedCount} media item${uploadedCount > 1 ? 's' : ''} uploaded to gallery!`,
      );
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const renderSlideStage = (url: string, altTitle: string) => {
    const parsed = parseEmbeddableVideo(url);
    if (parsed.kind === 'youtube' || parsed.kind === 'vimeo') {
      return (
        <div className="w-full aspect-video max-h-[70vh]">
          <iframe
            src={parsed.embedUrl}
            title={altTitle}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }
    if (parsed.kind === 'direct') {
      return (
        <video
          key={url}
          src={parsed.embedUrl}
          controls
          playsInline
          preload="metadata"
          className="w-full h-full max-h-[70vh] bg-black"
        />
      );
    }
    if (parsed.kind === 'band') {
      return (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center justify-center gap-3 text-white p-10 text-center"
        >
          <PlayCircle className="w-16 h-16 text-[#03c75a]" />
          <span className="text-base font-extrabold">
            {lang === 'kr' ? '네이버 BAND에서 동영상 보기 ↗' : 'Watch Video on Naver BAND ↗'}
          </span>
        </a>
      );
    }
    return (
      <img
        src={url}
        alt={altTitle}
        referrerPolicy="no-referrer"
        className="w-full h-full max-h-[70vh] object-contain"
      />
    );
  };

  return (
    <div className={embedded ? '' : 'max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28'}>
      {!embedded && (
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <span className="block w-9 h-[3px] bg-[#9b1c22] rounded-full mb-2" />
            <h1
              className={`${
                lang === 'en' ? 'font-editorial italic' : 'font-kr'
              } font-extrabold text-3xl sm:text-4xl text-[#0e2847]`}
            >
              {tr.gallery.title}
            </h1>
            <p className="text-sm text-[#39506a] mt-1 font-medium max-w-2xl">
              {tr.gallery.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => (currentUser ? openNewUploadModal(true) : onRequireLogin())}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#eefaf3] hover:bg-[#03c75a] text-[#0c6b37] hover:text-white border border-[#b7e4c7] text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
            >
              <ClipboardPaste className="w-4 h-4" />
              <span>{lang === 'kr' ? 'BAND 가져오기' : 'Import BAND'}</span>
            </button>
            <button
              type="button"
              onClick={() => (currentUser ? openNewUploadModal(false) : onRequireLogin())}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#9b1c22] hover:bg-[#82151a] text-white text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{lang === 'kr' ? '사진·동영상 올리기' : 'Upload Media'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Album Filter Tabs + Embedded Upload & BAND Import Buttons */}
      <div className="rounded-2xl bg-white/90 border border-[#e3dac7] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap gap-2">
          {ALBUMS.map((alb) => (
            <button
              key={alb}
              type="button"
              onClick={() => setAlbum(alb)}
              className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                album === alb
                  ? 'bg-[#0e2847] text-white shadow-xs'
                  : 'bg-[#faf7f1] border border-[#e2d9c6] text-[#354c66] hover:border-[#0e2847]'
              }`}
            >
              {tr.gallery.albums[alb]}
            </button>
          ))}
        </div>

        {embedded && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => (currentUser ? openNewUploadModal(true) : onRequireLogin())}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#eefaf3] hover:bg-[#03c75a] text-[#0c6b37] hover:text-white border border-[#b7e4c7] text-xs font-extrabold transition-colors cursor-pointer"
            >
              <ClipboardPaste className="w-4 h-4" />
              <span>{lang === 'kr' ? 'BAND 사진·영상 가져오기' : 'Import from BAND'}</span>
            </button>
            <button
              type="button"
              onClick={() => (currentUser ? openNewUploadModal(false) : onRequireLogin())}
              className="min-h-[40px] inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#9b1c22] hover:bg-[#82151a] text-white text-xs sm:text-sm font-extrabold shadow-xs transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{lang === 'kr' ? '사진 · 동영상 올리기' : 'Upload Photos / Videos'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Media Grid */}
      {visiblePhotos.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#e3dac7] py-16 px-6 text-center space-y-3">
          <Camera className="w-10 h-10 text-[#9aa8b8] mx-auto" />
          <p className="text-sm font-bold text-[#0e2847]">
            {lang === 'kr'
              ? '아직 등록된 사진·동영상이 없습니다. 첫 번째 추억을 올려보세요!'
              : 'No photos or videos in this album yet. Be the first to share!'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visiblePhotos.map((photo, idx) => {
            const mediaList = photo.images?.length ? photo.images : [photo.imageUrl];
            const count = mediaList.length;
            const hasVideo = mediaList.some((u) => isVideoMediaUrl(u));
            const coverIsVideo = isVideoMediaUrl(photo.imageUrl);
            const parsedCover = coverIsVideo ? parseEmbeddableVideo(photo.imageUrl) : null;

            return (
              <div
                key={photo.id}
                className="rounded-2xl bg-white border border-[#e5decb] shadow-2xs hover:shadow-[0_10px_28px_rgba(14,40,71,0.09)] hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col group"
              >
                <button
                  type="button"
                  onClick={() => openPhoto(idx)}
                  className="relative aspect-[4/3] overflow-hidden bg-[#f3ede0] cursor-pointer flex items-center justify-center w-full border-b border-[#efe8d8]"
                >
                  {coverIsVideo ? (
                    parsedCover?.kind === 'direct' ? (
                      <>
                        <video
                          src={parsedCover.embedUrl}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-contain bg-black"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/35 transition-colors">
                          <PlayCircle className="w-12 h-12 text-white drop-shadow-md" />
                        </span>
                      </>
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#0c2340] to-[#1a3e6b] flex flex-col items-center justify-center gap-2 text-white">
                        <PlayCircle className="w-12 h-12 text-[#f5dda4]" />
                        <span className="text-xs font-extrabold tracking-wide uppercase">
                          {lang === 'kr' ? '동영상 재생' : 'Play Video'}
                        </span>
                      </div>
                    )
                  ) : (
                    <img
                      src={photo.imageUrl}
                      alt={lang === 'kr' ? photo.titleKr : photo.titleEn}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  )}

                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#0e2847]/85 text-white text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-xs">
                    {tr.gallery.albums[photo.album as keyof typeof tr.gallery.albums] ?? photo.album}
                  </span>

                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    {hasVideo && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#9b1c22]/90 text-white text-[10px] font-extrabold backdrop-blur-xs">
                        <Film className="w-3 h-3" />
                        <span>VIDEO</span>
                      </span>
                    )}
                    {count > 1 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 text-white text-[11px] font-extrabold backdrop-blur-xs">
                        <Images className="w-3.5 h-3.5 text-[#f5dda4]" />
                        <span>{count}</span>
                      </span>
                    )}
                  </div>
                </button>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-extrabold text-base text-[#0e2847] leading-snug">
                      {lang === 'kr' ? photo.titleKr : photo.titleEn}
                    </h3>
                    <p className="mt-1 text-xs text-[#4b6078] line-clamp-2 leading-relaxed">
                      {lang === 'kr' ? photo.captionKr : photo.captionEn}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#f0e9da] flex items-center justify-between text-xs">
                    <span className="text-[#5e7186] font-semibold">
                      {photo.eventDate} &middot; {photo.photographer}
                    </span>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={likingId === photo.id}
                        onClick={() => handleLike(photo)}
                        className={`inline-flex items-center gap-1 font-bold cursor-pointer disabled:opacity-50 ${
                          photo.likedByMe ? 'text-[#9b1c22]' : 'text-[#485f78] hover:text-[#9b1c22]'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${photo.likedByMe ? 'fill-current' : ''}`} />
                        <span>{photo.likesCount}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openPhoto(idx)}
                        className="inline-flex items-center gap-1 font-bold text-[#485f78] hover:text-[#0e2847] cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>{photo.comments.length}</span>
                      </button>
                      {photo.canDelete && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditPhotoModal(photo)}
                            title={lang === 'kr' ? '내 게시물 수정' : 'Edit my post'}
                            aria-label={lang === 'kr' ? '내 게시물 수정' : 'Edit my post'}
                            className="inline-flex items-center gap-1 font-bold text-[#0e2847]/75 hover:text-[#0e2847] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === photo.id}
                            onClick={() => handleDelete(photo)}
                            title={lang === 'kr' ? '내 게시물 삭제' : 'Delete my post'}
                            aria-label={lang === 'kr' ? '내 게시물 삭제' : 'Delete my post'}
                            className="inline-flex items-center gap-1 font-bold text-[#9b1c22]/80 hover:text-[#9b1c22] disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Multi-Photo & Video Lightbox Modal */}
      {activePhoto && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'kr' ? activePhoto.titleKr : activePhoto.titleEn}
          className="fixed inset-0 z-50 bg-[#050e1a]/85 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6"
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="w-full max-w-5xl max-h-[94vh] overflow-y-auto rounded-3xl bg-white border border-[#e3dac7] shadow-2xl grid grid-cols-1 lg:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Media Stage + Thumbnail Strip */}
            <div className="lg:col-span-7 bg-[#081526] flex flex-col justify-between min-h-[300px]">
              <div className="relative flex-1 flex items-center justify-center min-h-[280px]">
                {renderSlideStage(
                  currentSlideUrl,
                  lang === 'kr' ? activePhoto.titleKr : activePhoto.titleEn,
                )}

                {activeImages.length > 1 && (
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-xs font-extrabold backdrop-blur-xs">
                    {safeSlideIndex + 1} / {activeImages.length}
                  </span>
                )}

                {!isVideoMediaUrl(currentSlideUrl) && (
                  <button
                    type="button"
                    onClick={() => openOriginalInNewTab(currentSlideUrl)}
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 hover:bg-black/85 text-white text-[11px] font-bold backdrop-blur-xs transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{lang === 'kr' ? '원본 크게 보기' : 'View Original'}</span>
                  </button>
                )}

                {(visiblePhotos.length > 1 || activeImages.length > 1) && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStepLightbox(-1)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Previous media"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepLightbox(1)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Next media"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              {activeImages.length > 1 && (
                <div className="px-3 py-2.5 bg-[#050d18] border-t border-white/10 flex items-center gap-2 overflow-x-auto">
                  {activeImages.map((mediaUrl, sIdx) => {
                    const slideIsVideo = isVideoMediaUrl(mediaUrl);
                    return (
                      <button
                        key={sIdx}
                        type="button"
                        onClick={() => setActiveSlideIndex(sIdx)}
                        className={`relative w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 bg-[#0d1929] cursor-pointer transition-all flex items-center justify-center ${
                          sIdx === safeSlideIndex
                            ? 'border-[#e6c98a] opacity-100 scale-105'
                            : 'border-transparent opacity-60 hover:opacity-90'
                        }`}
                      >
                        {slideIsVideo ? (
                          <PlayCircle className="w-6 h-6 text-[#f5dda4]" />
                        ) : (
                          <img
                            src={mediaUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sidebar Details & Comments */}
            <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between lg:max-h-[88vh]">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#9b1c22]">
                      {activePhoto.eventDate} &bull; {tr.gallery.photographer}{' '}
                      {activePhoto.photographer}
                    </p>
                    <h3
                      className={`${
                        lang === 'en' ? 'font-editorial italic' : 'font-kr'
                      } font-extrabold text-2xl text-[#0e2847] mt-1 leading-snug`}
                    >
                      {lang === 'kr' ? activePhoto.titleKr : activePhoto.titleEn}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveIndex(null)}
                    aria-label="Close lightbox"
                    className="w-9 h-9 rounded-full bg-[#f4efe3] hover:bg-[#e7decb] flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4 text-[#0e2847]" />
                  </button>
                </div>

                {Boolean(lang === 'kr' ? activePhoto.captionKr : activePhoto.captionEn) && (
                  <p className="mt-2.5 text-sm text-[#354c66] leading-relaxed whitespace-pre-line">
                    {lang === 'kr' ? activePhoto.captionKr : activePhoto.captionEn}
                  </p>
                )}

                {activePhoto.bandUrl && (
                  <a
                    href={activePhoto.bandUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#eefaf3] hover:bg-[#dff4e7] border border-[#b7e4c7] text-xs font-extrabold text-[#0c6b37] transition-colors"
                  >
                    <span className="px-1.5 py-0.5 rounded bg-[#03c75a] text-white text-[9.5px]">
                      BAND
                    </span>
                    <span>{lang === 'kr' ? 'BAND 원문 보기' : 'Original BAND Post'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}

                <div className="mt-4 py-3 border-y border-[#efe8d8] flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={likingId === activePhoto.id}
                    onClick={() => handleLike(activePhoto)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold border cursor-pointer disabled:opacity-50 transition-colors ${
                      activePhoto.likedByMe
                        ? 'bg-[#9b1c22] text-white border-[#9b1c22]'
                        : 'bg-[#faf7f1] text-[#0e2847] border-[#dfd5c1] hover:border-[#9b1c22]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${activePhoto.likedByMe ? 'fill-current' : ''}`} />
                    <span>
                      {tr.gallery.likes} ({activePhoto.likesCount})
                    </span>
                  </button>
                  <span className="text-xs font-bold text-[#50647c]">
                    {tr.gallery.comments} ({activePhoto.comments.length})
                  </span>
                  <div className="ml-auto flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const photoTitle = lang === 'kr' ? activePhoto.titleKr : activePhoto.titleEn;
                        const photoCaption = lang === 'kr' ? activePhoto.captionKr : activePhoto.captionEn;
                        openBandShare({
                          title: photoTitle,
                          summary: photoCaption,
                          params: { photo: activePhoto.id },
                        });
                        onNotify(
                          lang === 'kr'
                            ? 'BAND 공유 창을 열었습니다.'
                            : 'Opened Naver BAND share window.',
                        );
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-extrabold bg-[#03c75a] hover:bg-[#02b150] text-white transition-colors cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{lang === 'kr' ? 'BAND 공유' : 'BAND'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyShareText({
                          title: lang === 'kr' ? activePhoto.titleKr : activePhoto.titleEn,
                          params: { photo: activePhoto.id },
                        });
                        onNotify(
                          ok
                            ? lang === 'kr'
                              ? '갤러리 링크를 복사했습니다!'
                              : 'Copied gallery link!'
                            : lang === 'kr'
                              ? '복사에 실패했습니다.'
                              : 'Copy failed.',
                        );
                      }}
                      title={lang === 'kr' ? '링크 복사' : 'Copy Link'}
                      aria-label={lang === 'kr' ? '링크 복사' : 'Copy Link'}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-[#d6ccb9] bg-[#faf7f1] text-[#0e2847] hover:bg-[#0e2847] hover:text-white transition-colors cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                    </button>
                    {activePhoto.canDelete && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditPhotoModal(activePhoto)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border border-[#d6ccb9] bg-[#faf7f1] text-[#0e2847] hover:bg-[#0e2847] hover:text-white transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>{lang === 'kr' ? '수정' : 'Edit'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === activePhoto.id}
                          onClick={() => handleDelete(activePhoto)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border border-[#9b1c22]/35 bg-red-50 text-[#9b1c22] hover:bg-[#9b1c22] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{lang === 'kr' ? '삭제' : 'Delete'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Comment List */}
                <div className="mt-3 space-y-2.5 lg:max-h-56 lg:overflow-y-auto pr-1">
                  {activePhoto.comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl bg-[#faf7f1] border border-[#ece4d3] px-3.5 py-2.5 text-xs"
                    >
                      <div className="font-extrabold text-[#0e2847]">{c.authorName}</div>
                      <p className="text-[#354c66] mt-0.5 leading-relaxed break-words">{c.content}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Add Comment */}
              <form
                onSubmit={handleComment}
                className="mt-4 pt-3 border-t border-[#efe8d8] flex gap-2"
              >
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={tr.gallery.addComment}
                  className="flex-1 min-h-[42px] px-4 py-2 rounded-full bg-[#faf7f1] border border-[#dfd5c1] text-xs text-[#0e2847] focus:bg-white focus:outline-none focus:border-[#0e2847]"
                />
                <button
                  type="submit"
                  disabled={submittingComment || !commentText.trim()}
                  className="min-h-[42px] px-4 rounded-full bg-[#0e2847] hover:bg-[#193a63] disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{tr.gallery.postComment}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Spacious Editorial Multi-Photo & Video Upload / Edit Studio Modal */}
      {uploadOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingPhoto ? 'Edit Gallery Post' : 'Upload Photos & Videos to Gallery'}
          className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
          onClick={requestCloseUpload}
        >
          <div
            className="w-full max-w-2xl max-h-[94vh] overflow-y-auto rounded-3xl bg-white border border-[#e3dac7] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Clean Editorial Modal Header */}
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-[#ece4d3] px-6 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#9b1c22]/10 text-[#9b1c22] flex items-center justify-center">
                  <Images className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-extrabold text-base sm:text-lg text-[#0e2847] leading-tight">
                    {editingPhoto
                      ? lang === 'kr'
                        ? '갤러리 게시물 수정'
                        : 'Edit Gallery Post'
                      : lang === 'kr'
                        ? '사진 · 동영상 갤러리 올리기'
                        : 'Upload Photos & Videos to Gallery'}
                  </h3>
                  <p className="text-[11px] font-medium text-[#6b7d91]">
                    {lang === 'kr'
                      ? `최대 ${MAX_UPLOAD_FILES}개 · 사진 원본 + MP4/MOV 동영상(50MB 이하) · YouTube 링크 지원`
                      : `Up to ${MAX_UPLOAD_FILES} items · Original photos + MP4/MOV videos (50MB) + YouTube links`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={requestCloseUpload}
                aria-label="Close upload dialog"
                className="w-9 h-9 rounded-full bg-[#f4efe3] hover:bg-[#e7decb] disabled:opacity-40 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5 text-[#0e2847]" />
              </button>
            </div>

            <form onSubmit={handleUpload} className="p-6 sm:p-7 space-y-5">
              {uploadErr && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                  {uploadErr}
                </div>
              )}

              {/* Easy BAND Paste Helper Box */}
              {!editingPhoto && (
                <div className="rounded-2xl border border-[#b7e4c7] bg-[#eefaf3]/75 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#0c6b37]">
                      <ClipboardPaste className="w-4 h-4 text-[#03c75a]" />
                      <span>
                        {lang === 'kr'
                          ? 'BAND 글·링크 붙여넣기로 자동 채우기'
                          : 'Auto-fill from Copied BAND Post'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowBandPaste((v) => !v)}
                      className="text-xs font-extrabold text-[#0c6b37] hover:underline cursor-pointer"
                    >
                      {showBandPaste
                        ? lang === 'kr'
                          ? '접기'
                          : 'Hide'
                        : lang === 'kr'
                          ? '열기'
                          : 'Expand'}
                    </button>
                  </div>

                  {showBandPaste && (
                    <div className="space-y-2.5 pt-1">
                      <textarea
                        rows={3}
                        value={bandPasteRaw}
                        onPaste={handleGalleryBandPaste}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBandPasteRaw(val);
                          if (!val.trim()) {
                            setBandPastedImages([]);
                            setBandPastedVideos([]);
                          }
                        }}
                        placeholder={
                          lang === 'kr'
                            ? 'BAND 웹에서 글과 사진을 드래그해서 Ctrl+C → 여기에 Ctrl+V 하세요! 사진·제목·설명·BAND 링크·영상 링크가 한 번에 추출됩니다.'
                            : 'Drag-copy a BAND post (text + photos) and paste here to auto-extract photos, title, caption & links...'
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#b7e4c7] text-xs text-[#0e2847] focus:outline-none focus:border-[#03c75a]"
                      />
                      {bandPastedImages.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-extrabold text-[#0c6b37]">
                            {lang === 'kr'
                              ? `사진 ${bandPastedImages.length}장 자동 추출됨 (X로 제외 가능)`
                              : `${bandPastedImages.length} photo(s) auto-extracted`}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {bandPastedImages.map((imgUrl, idx) => (
                              <div
                                key={`${imgUrl}-${idx}`}
                                className="relative w-14 h-14 rounded-lg overflow-hidden border border-[#9fd8b5] bg-white shrink-0"
                              >
                                <img
                                  src={imgUrl}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBandPastedImages((prev) =>
                                      prev.filter((_, i) => i !== idx),
                                    )
                                  }
                                  aria-label="Remove extracted photo"
                                  className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 hover:bg-[#9b1c22] text-white flex items-center justify-center cursor-pointer"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleApplyBandPaste}
                          className="px-4 py-1.5 rounded-lg bg-[#03c75a] hover:bg-[#02b150] text-white text-xs font-extrabold cursor-pointer"
                        >
                          {bandPastedImages.length > 0
                            ? lang === 'kr'
                              ? `사진 ${bandPastedImages.length}장 + 내용 자동 채우기`
                              : `Import ${bandPastedImages.length} Photo(s) & Fields`
                            : lang === 'kr'
                              ? '제목 · 설명 자동 채우기'
                              : 'Auto-Fill Fields'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Pill Album Selector */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#4b6078] mb-2">
                  {tr.gallery.albumLabel}
                </label>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'tournament', emoji: '🏆', label: tr.gallery.albums.tournament },
                      { id: 'free', emoji: '📷', label: tr.gallery.albums.free },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setUploadAlbum(opt.id)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${
                        uploadAlbum === opt.id
                          ? 'bg-[#0e2847] text-white border-[#0e2847] shadow-xs'
                          : 'bg-[#faf7f1] border-[#e2d9c6] text-[#354c66] hover:border-[#0e2847]'
                      }`}
                    >
                      <span>{opt.emoji}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#4b6078] mb-1.5">
                  {tr.gallery.photoTitle}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    lang === 'kr'
                      ? '예: 1월 Talega 개막전 단체 사진 & 드라이버 스윙 영상'
                      : 'e.g. Jan Talega Opener Photos & Swing Videos'
                  }
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#faf7f1] focus:bg-white border border-[#dfd5c1] focus:border-[#0e2847] focus:outline-none text-sm font-semibold text-[#0e2847] transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#4b6078] mb-1.5">
                  {tr.gallery.photoCaption}
                </label>
                <textarea
                  rows={2}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder={
                    lang === 'kr'
                      ? '사진·동영상 설명이나 라운드 메모를 남겨보세요 (선택)...'
                      : 'Add a short story or caption (optional)...'
                  }
                  className="w-full px-4 py-2.5 rounded-xl bg-[#faf7f1] focus:bg-white border border-[#dfd5c1] focus:border-[#0e2847] focus:outline-none text-sm text-[#0e2847] leading-relaxed transition-colors"
                />
              </div>

              {/* Optional BAND Original Post Link */}
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#4b6078] mb-1.5">
                  {lang === 'kr' ? 'BAND 원문 링크 (선택)' : 'Original BAND Post URL (Optional)'}
                </label>
                <input
                  type="text"
                  value={bandUrl}
                  onChange={(e) => setBandUrl(e.target.value)}
                  placeholder="https://www.band.us/band/63463772/post/..."
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#faf7f1] focus:bg-white border border-[#dfd5c1] focus:border-[#03c75a] focus:outline-none text-xs text-[#0e2847]"
                />
              </div>

              {/* Drag-and-Drop Multi-Photo & Video Picker + Video URL Input */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#4b6078]">
                    {lang === 'kr'
                      ? '사진 · 동영상 첨부 (드래그 앤 드롭 지원)'
                      : 'Photos & Videos (Drag & Drop Supported)'}
                  </label>
                  <span className="text-xs font-extrabold text-[#9b1c22]">
                    {keptImages.length + selectedFiles.length} / {MAX_UPLOAD_FILES}
                  </span>
                </div>

                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingDrop(true);
                  }}
                  onDragLeave={() => setIsDraggingDrop(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingDrop(false);
                    const dropped = Array.from(e.dataTransfer.files ?? []);
                    if (dropped.length > 0) addIncomingFiles(dropped);
                  }}
                  className={`w-full rounded-2xl border-2 border-dashed px-4 py-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                    isDraggingDrop
                      ? 'border-[#9b1c22] bg-[#fff5f5] scale-[1.01]'
                      : 'border-[#d6ccb9] bg-[#faf7f1] hover:border-[#9b1c22] hover:bg-[#fffaf5]'
                  }`}
                >
                  <UploadCloud className="w-7 h-7 text-[#9b1c22]" />
                  <span className="text-xs sm:text-sm font-extrabold text-[#0e2847] text-center">
                    {keptImages.length + selectedFiles.length === 0
                      ? lang === 'kr'
                        ? '클릭하거나 사진(JPG/PNG) · 동영상(MP4/MOV)을 끌어다 놓으세요'
                        : 'Click or drag & drop photos (JPG/PNG) or videos (MP4/MOV)'
                      : lang === 'kr'
                        ? '사진 · 동영상 더 추가하기 (클릭 또는 드래그)'
                        : 'Add more photos or videos (click or drag)'}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    onChange={handleAddFiles}
                    className="hidden"
                  />
                </label>

                {/* Add YouTube / Vimeo / BAND Video Link */}
                <div className="mt-2.5 flex gap-2">
                  <input
                    type="text"
                    value={videoUrlDraft}
                    onChange={(e) => setVideoUrlDraft(e.target.value)}
                    placeholder={
                      lang === 'kr'
                        ? 'YouTube / Shorts / Vimeo 동영상 링크 추가 (선택)...'
                        : 'Or paste a YouTube / Vimeo video link...'
                    }
                    className="flex-1 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#faf7f1] focus:bg-white border border-[#dfd5c1] focus:border-[#0e2847] focus:outline-none text-xs text-[#0e2847]"
                  />
                  <button
                    type="button"
                    onClick={handleAddVideoUrl}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0e2847] hover:bg-[#193d68] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'kr' ? '영상 링크' : 'Add Link'}</span>
                  </button>
                </div>

                {(keptImages.length > 0 || previewUrls.length > 0) && (
                  <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {keptImages.map((url, idx) => {
                      const itemIsVideo = isVideoMediaUrl(url);
                      const parsed = itemIsVideo ? parseEmbeddableVideo(url) : null;
                      return (
                        <div
                          key={`kept-${idx}`}
                          className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#dfd5c1] bg-[#f3ede0] flex items-center justify-center"
                        >
                          {itemIsVideo ? (
                            parsed?.kind === 'direct' ? (
                              <video
                                src={parsed.embedUrl}
                                muted
                                playsInline
                                preload="metadata"
                                className="w-full h-full object-contain bg-black"
                              />
                            ) : (
                              <div className="w-full h-full bg-[#0e2847] flex flex-col items-center justify-center gap-1 text-[#f5dda4] p-2">
                                <PlayCircle className="w-7 h-7" />
                                <span className="text-[10px] font-bold">VIDEO LINK</span>
                              </div>
                            )
                          ) : (
                            <img
                              src={url}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setKeptImages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/75 hover:bg-[#9b1c22] text-white flex items-center justify-center cursor-pointer"
                            aria-label="Remove item"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-[#0e2847]/85 text-white text-[10px] font-extrabold">
                            {idx === 0 ? (lang === 'kr' ? '대표' : 'Cover') : `#${idx + 1}`}
                          </span>
                          {keptImages.length > 1 && (
                            <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveKeptImage(idx, -1)}
                                className="w-6 h-6 rounded-full bg-black/65 hover:bg-black/90 disabled:opacity-30 text-white flex items-center justify-center cursor-pointer"
                                aria-label="Move left"
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === keptImages.length - 1}
                                onClick={() => moveKeptImage(idx, 1)}
                                className="w-6 h-6 rounded-full bg-black/65 hover:bg-black/90 disabled:opacity-30 text-white flex items-center justify-center cursor-pointer"
                                aria-label="Move right"
                              >
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {previewUrls.map((url, idx) => {
                      const file = selectedFiles[idx];
                      const itemIsVideo = file ? isDirectVideoFile(file) : false;
                      return (
                        <div
                          key={url}
                          className="relative aspect-[4/3] rounded-xl overflow-hidden border-2 border-emerald-500/70 bg-[#f3ede0] flex items-center justify-center"
                        >
                          {itemIsVideo ? (
                            <video
                              src={url}
                              muted
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-contain bg-black"
                            />
                          ) : (
                            <img
                              src={url}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveFile(idx)}
                            className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/75 hover:bg-[#9b1c22] text-white flex items-center justify-center cursor-pointer"
                            aria-label="Remove item"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                            {itemIsVideo
                              ? 'VIDEO'
                              : keptImages.length === 0 && idx === 0
                                ? lang === 'kr'
                                  ? '대표 · NEW'
                                  : 'Cover · NEW'
                                : 'NEW'}
                          </span>
                          {selectedFiles.length > 1 && (
                            <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveSelectedFile(idx, -1)}
                                className="w-6 h-6 rounded-full bg-black/65 hover:bg-black/90 disabled:opacity-30 text-white flex items-center justify-center cursor-pointer"
                                aria-label="Move new left"
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === selectedFiles.length - 1}
                                onClick={() => moveSelectedFile(idx, 1)}
                                className="w-6 h-6 rounded-full bg-black/65 hover:bg-black/90 disabled:opacity-30 text-white flex items-center justify-center cursor-pointer"
                                aria-label="Move new right"
                              >
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={uploading || keptImages.length + selectedFiles.length === 0}
                className="w-full min-h-[48px] rounded-xl bg-[#9b1c22] hover:bg-[#82151a] disabled:opacity-50 text-white text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
              >
                {uploading
                  ? uploadProgress
                    ? lang === 'kr'
                      ? `미디어 업로드 중... (${uploadProgress.done}/${uploadProgress.total})`
                      : `Uploading media... (${uploadProgress.done}/${uploadProgress.total})`
                    : lang === 'kr'
                      ? '저장 중...'
                      : 'Saving...'
                  : editingPhoto
                    ? lang === 'kr'
                      ? `수정 내용 저장 (${keptImages.length + selectedFiles.length}개)`
                      : `Save Changes (${keptImages.length + selectedFiles.length})`
                    : lang === 'kr'
                      ? `갤러리 등록 (${keptImages.length + selectedFiles.length}개)`
                      : `Upload to Gallery (${keptImages.length + selectedFiles.length})`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
