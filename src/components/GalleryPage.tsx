import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Images,
  Link2,
  MessageCircle,
  Pencil,
  Send,
  Share2,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import { api, type GalleryPhoto, type Member } from '../types/api';
import { copyShareText, openBandShare } from '../utils/bandShare';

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

  // Multi-photo upload / edit form
  const [editingPhoto, setEditingPhoto] = useState<GalleryPhoto | null>(null);
  const [keptImages, setKeptImages] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [uploadAlbum, setUploadAlbum] = useState<'tournament' | 'free'>('tournament');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [uploadErr, setUploadErr] = useState('');
  const [isDraggingDrop, setIsDraggingDrop] = useState(false);

  const openNewUploadModal = () => {
    setEditingPhoto(null);
    setKeptImages([]);
    setTitle('');
    setCaption('');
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
    setUploadAlbum(photo.album === 'tournament' ? 'tournament' : 'free');
    setSelectedFiles([]);
    setUploadErr('');
    setActiveIndex(null);
    setUploadOpen(true);
  };

  const requestCloseUpload = () => {
    if (uploading) return;
    const hasUnsaved = !editingPhoto && (selectedFiles.length > 0 || title.trim().length > 0);
    if (hasUnsaved) {
      const ok = window.confirm(
        lang === 'kr'
          ? '선택한 사진과 입력 중인 내용이 있습니다. 닫으시겠습니까?'
          : 'Discard selected photos and close?',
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

  // Keyboard navigation + body scroll lock for Lightbox & Upload modal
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
    const incoming = incomingRaw.filter(isImageFile);
    if (incoming.length === 0) {
      setUploadErr(
        lang === 'kr'
          ? '이미지 파일(JPG, PNG, WEBP, GIF 등)만 업로드할 수 있습니다.'
          : 'Only image files can be uploaded.',
      );
      return;
    }
    const maxNew = Math.max(0, MAX_UPLOAD_FILES - keptImages.length);
    if (selectedFiles.length + incoming.length > maxNew) {
      setUploadErr(
        lang === 'kr'
          ? `한 게시물당 최대 ${MAX_UPLOAD_FILES}장까지 등록할 수 있습니다.`
          : `Up to ${MAX_UPLOAD_FILES} photos per gallery post.`,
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
        ? `"${photo.titleKr}" 사진을 삭제하시겠습니까? 삭제 후 복구할 수 없습니다.`
        : `Delete "${photo.titleEn}" permanently? This cannot be undone.`,
    );
    if (!confirmed) return;
    setDeletingId(photo.id);
    try {
      await api.deleteGalleryPhoto(photo.id, photo.imageUrl);
      setActiveIndex(null);
      await onRefresh();
      onNotify(lang === 'kr' ? '사진이 삭제되었습니다.' : 'Photo deleted.');
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : lang === 'kr'
            ? '사진 삭제에 실패했습니다.'
            : 'Failed to delete photo.',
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
          ? '제목과 사진 파일(1장 이상)을 선택해 주세요.'
          : 'Please add a title and at least one photo.',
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
          },
          (done, total) => setUploadProgress({ done, total }),
        );
        setEditingPhoto(null);
        setKeptImages([]);
        setTitle('');
        setCaption('');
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
      for (const f of selectedFiles) {
        fd.append('images', f);
      }
      await api.uploadGalleryPhoto(fd, (done, total) => setUploadProgress({ done, total }));
      const uploadedCount = selectedFiles.length;
      setTitle('');
      setCaption('');
      setSelectedFiles([]);
      setUploadOpen(false);
      await onRefresh();
      onNotify(
        lang === 'kr'
          ? `갤러리에 사진 ${uploadedCount}장이 등록되었습니다!`
          : `${uploadedCount} photo${uploadedCount > 1 ? 's' : ''} uploaded to gallery!`,
      );
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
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

          <button
            type="button"
            onClick={() => (currentUser ? openNewUploadModal() : onRequireLogin())}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#9b1c22] hover:bg-[#82151a] text-white text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{tr.gallery.uploadBtn}</span>
          </button>
        </div>
      )}

      {/* Album Filter Tabs + Embedded Upload Button */}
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
          <button
            type="button"
            onClick={() => (currentUser ? openNewUploadModal() : onRequireLogin())}
            className="min-h-[40px] inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#9b1c22] hover:bg-[#82151a] text-white text-xs sm:text-sm font-extrabold shadow-xs transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{lang === 'kr' ? '사진 여러 장 올리기' : 'Upload Photos'}</span>
          </button>
        )}
      </div>

      {/* Photo Grid */}
      {visiblePhotos.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#e3dac7] py-16 px-6 text-center space-y-3">
          <Camera className="w-10 h-10 text-[#9aa8b8] mx-auto" />
          <p className="text-sm font-bold text-[#0e2847]">
            {lang === 'kr'
              ? '아직 등록된 사진이 없습니다. 첫 번째 사진을 올려보세요!'
              : 'No photos in this album yet. Be the first to share!'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visiblePhotos.map((photo, idx) => {
            const count = photo.images?.length ?? 1;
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
                  <img
                    src={photo.imageUrl}
                    alt={lang === 'kr' ? photo.titleKr : photo.titleEn}
                    loading="lazy"
                    className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#0e2847]/85 text-white text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-xs">
                    {tr.gallery.albums[photo.album as keyof typeof tr.gallery.albums] ?? photo.album}
                  </span>
                  {count > 1 && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 text-white text-[11px] font-extrabold backdrop-blur-xs">
                      <Images className="w-3.5 h-3.5 text-[#f5dda4]" />
                      <span>{count}</span>
                    </span>
                  )}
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
                            title={lang === 'kr' ? '내 사진 수정' : 'Edit my photo'}
                            aria-label={lang === 'kr' ? '내 사진 수정' : 'Edit my photo'}
                            className="inline-flex items-center gap-1 font-bold text-[#0e2847]/75 hover:text-[#0e2847] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === photo.id}
                            onClick={() => handleDelete(photo)}
                            title={lang === 'kr' ? '내 사진 삭제' : 'Delete my photo'}
                            aria-label={lang === 'kr' ? '내 사진 삭제' : 'Delete my photo'}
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

      {/* Multi-Photo Lightbox Modal */}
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
            {/* Image Stage + Thumbnail Strip */}
            <div className="lg:col-span-7 bg-[#081526] flex flex-col justify-between min-h-[300px]">
              <div className="relative flex-1 flex items-center justify-center min-h-[280px]">
                <img
                  src={currentSlideUrl}
                  alt={lang === 'kr' ? activePhoto.titleKr : activePhoto.titleEn}
                  className="w-full h-full max-h-[70vh] object-contain"
                />

                {activeImages.length > 1 && (
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-xs font-extrabold backdrop-blur-xs">
                    {safeSlideIndex + 1} / {activeImages.length}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => openOriginalInNewTab(currentSlideUrl)}
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 hover:bg-black/85 text-white text-[11px] font-bold backdrop-blur-xs transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{lang === 'kr' ? '원본 크게 보기' : 'View Original'}</span>
                </button>

                {(visiblePhotos.length > 1 || activeImages.length > 1) && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStepLightbox(-1)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Previous photo"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepLightbox(1)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Next photo"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              {activeImages.length > 1 && (
                <div className="px-3 py-2.5 bg-[#050d18] border-t border-white/10 flex items-center gap-2 overflow-x-auto">
                  {activeImages.map((imgUrl, sIdx) => (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => setActiveSlideIndex(sIdx)}
                      className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 bg-[#0d1929] cursor-pointer transition-all ${
                        sIdx === safeSlideIndex
                          ? 'border-[#e6c98a] opacity-100 scale-105'
                          : 'border-transparent opacity-60 hover:opacity-90'
                      }`}
                    >
                      <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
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

                <div className="mt-4 py-3 border-y border-[#efe8d8] flex flex-wrap items-center gap-3">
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
                              ? '사진 링크를 복사했습니다!'
                              : 'Copied photo link!'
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

      {/* Spacious Editorial Multi-Photo Upload / Edit Studio Modal */}
      {uploadOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingPhoto ? 'Edit Gallery Post' : 'Upload Photos to Gallery'}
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
                        ? '사진 갤러리 올리기'
                        : 'Upload Photos to Gallery'}
                  </h3>
                  <p className="text-[11px] font-medium text-[#6b7d91]">
                    {lang === 'kr'
                      ? `최대 ${MAX_UPLOAD_FILES}장 · 원본 해상도 그대로 저장`
                      : `Up to ${MAX_UPLOAD_FILES} photos · Original resolution preserved`}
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
                      ? '예: 4월 Talega 정기 토너먼트 단체 사진'
                      : 'e.g. April Talega Monthly Tournament Photos'
                  }
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#faf7f1] focus:bg-white border border-[#dfd5c1] focus:border-[#0e2847] focus:outline-none text-sm font-semibold text-[#0e2847] transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#4b6078] mb-1.5">
                  {tr.gallery.photoCaption}
                </label>
                <textarea
                  rows={3}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder={
                    lang === 'kr'
                      ? '사진에 대한 간단한 설명이나 라운드 메모를 남겨보세요 (선택)...'
                      : 'Add a short story or caption for these photos (optional)...'
                  }
                  className="w-full px-4 py-2.5 rounded-xl bg-[#faf7f1] focus:bg-white border border-[#dfd5c1] focus:border-[#0e2847] focus:outline-none text-sm text-[#0e2847] leading-relaxed transition-colors"
                />
              </div>

              {/* Drag-and-Drop Multi-Photo Picker + Reorderable Grid */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#4b6078]">
                    {lang === 'kr' ? '사진 첨부 (드래그 앤 드롭 지원)' : 'Photos (Drag & Drop Supported)'}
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
                  <span className="text-xs sm:text-sm font-extrabold text-[#0e2847]">
                    {keptImages.length + selectedFiles.length === 0
                      ? lang === 'kr'
                        ? '클릭하거나 사진을 여기로 끌어다 놓으세요 (여러 장 가능)'
                        : 'Click or drag & drop photos here (multiple allowed)'
                      : lang === 'kr'
                        ? '사진 더 추가하기 (클릭 또는 드래그)'
                        : 'Add more photos (click or drag)'}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleAddFiles}
                    className="hidden"
                  />
                </label>

                {(keptImages.length > 0 || previewUrls.length > 0) && (
                  <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {keptImages.map((url, idx) => (
                      <div
                        key={`kept-${idx}`}
                        className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#dfd5c1] bg-[#f3ede0]"
                      >
                        <img src={url} alt="" className="w-full h-full object-contain" />
                        <button
                          type="button"
                          onClick={() =>
                            setKeptImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/75 hover:bg-[#9b1c22] text-white flex items-center justify-center cursor-pointer"
                          aria-label="Remove existing photo"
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
                              aria-label="Move photo left"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === keptImages.length - 1}
                              onClick={() => moveKeptImage(idx, 1)}
                              className="w-6 h-6 rounded-full bg-black/65 hover:bg-black/90 disabled:opacity-30 text-white flex items-center justify-center cursor-pointer"
                              aria-label="Move photo right"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}

                    {previewUrls.map((url, idx) => (
                      <div
                        key={url}
                        className="relative aspect-[4/3] rounded-xl overflow-hidden border-2 border-emerald-500/70 bg-[#f3ede0]"
                      >
                        <img src={url} alt="" className="w-full h-full object-contain" />
                        <button
                          type="button"
                          onClick={() => handleRemoveFile(idx)}
                          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/75 hover:bg-[#9b1c22] text-white flex items-center justify-center cursor-pointer"
                          aria-label="Remove photo"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                          {keptImages.length === 0 && idx === 0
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
                              aria-label="Move new photo left"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === selectedFiles.length - 1}
                              onClick={() => moveSelectedFile(idx, 1)}
                              className="w-6 h-6 rounded-full bg-black/65 hover:bg-black/90 disabled:opacity-30 text-white flex items-center justify-center cursor-pointer"
                              aria-label="Move new photo right"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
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
                      ? `사진 업로드 중... (${uploadProgress.done}/${uploadProgress.total})`
                      : `Uploading photos... (${uploadProgress.done}/${uploadProgress.total})`
                    : lang === 'kr'
                      ? '저장 중...'
                      : 'Saving...'
                  : editingPhoto
                    ? lang === 'kr'
                      ? `수정 내용 저장 (${keptImages.length + selectedFiles.length}장)`
                      : `Save Changes (${keptImages.length + selectedFiles.length})`
                    : lang === 'kr'
                      ? `갤러리 등록 (${selectedFiles.length}장)`
                      : `Upload to Gallery (${selectedFiles.length})`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
