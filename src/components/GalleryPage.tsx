import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Images,
  MessageCircle,
  Pencil,
  Plus,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import { api, type GalleryPhoto, type Member } from '../types/api';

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
        return;
      } catch {
        // fallback below
      }
    }
    window.open(src, '_blank', 'noopener,noreferrer');
  };

  const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (incoming.length === 0) return;
    setUploadErr('');
    const maxNew = Math.max(0, MAX_UPLOAD_FILES - keptImages.length);
    setSelectedFiles((prev) => {
      const merged = [...prev, ...incoming].slice(0, maxNew);
      if (prev.length + incoming.length > maxNew) {
        setUploadErr(
          lang === 'kr'
            ? `한 게시물당 최대 ${MAX_UPLOAD_FILES}장까지 등록할 수 있습니다.`
            : `Up to ${MAX_UPLOAD_FILES} photos per gallery post.`,
        );
      }
      return merged;
    });
  };

  const handleRemoveFile = (removeIdx: number) => {
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== removeIdx));
  };

  const handleLike = async (photo: GalleryPhoto) => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    await api.toggleGalleryLike(photo.id);
    await onRefresh();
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
    if (!activePhoto) return;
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
            <h1 className="font-editorial italic font-extrabold text-3xl sm:text-4xl text-[#0e2847]">
              {tr.gallery.title}
            </h1>
            <p className="text-sm text-[#39506a] mt-1 font-medium max-w-2xl">
              {tr.gallery.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => (currentUser ? openNewUploadModal() : onRequireLogin())}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#9b1c22] hover:bg-[#82151a] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{tr.gallery.uploadBtn}</span>
          </button>
        </div>
      )}

      {/* Album Filter Tabs + Embedded Upload Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap gap-2">
          {ALBUMS.map((alb) => (
            <button
              key={alb}
              type="button"
              onClick={() => setAlbum(alb)}
              className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                album === alb
                  ? 'bg-[#0e2847] text-white'
                  : 'bg-white border border-[#d6ccb9] text-[#28405c] hover:border-[#0e2847]'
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
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#9b1c22] hover:bg-[#82151a] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{lang === 'kr' ? '사진 여러 장 올리기' : 'Upload Photos'}</span>
          </button>
        )}
      </div>

      {/* Photo Grid */}
      {visiblePhotos.length === 0 ? (
        <div className="ocgb-card rounded-[11px] py-16 px-6 text-center">
          <Camera className="w-10 h-10 text-[#9aa8b8] mx-auto mb-3" />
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
                className="ocgb-card rounded-[11px] overflow-hidden flex flex-col group"
              >
                <button
                  type="button"
                  onClick={() => openPhoto(idx)}
                  className="relative aspect-[4/3] overflow-hidden bg-[#0d1929] cursor-pointer flex items-center justify-center w-full"
                >
                  <img
                    src={photo.imageUrl}
                    alt={lang === 'kr' ? photo.titleKr : photo.titleEn}
                    className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#0e2847]/85 text-white text-[10px] font-extrabold uppercase tracking-wider">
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
                    <h3 className="font-bold text-base text-[#0e2847] leading-snug">
                      {lang === 'kr' ? photo.titleKr : photo.titleEn}
                    </h3>
                    <p className="mt-1 text-xs text-[#4b6078] line-clamp-2 leading-relaxed">
                      {lang === 'kr' ? photo.captionKr : photo.captionEn}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#eae2d3] flex items-center justify-between text-xs">
                    <span className="text-[#5e7186] font-semibold">
                      {photo.eventDate} &middot; {photo.photographer}
                    </span>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleLike(photo)}
                        className={`inline-flex items-center gap-1 font-bold cursor-pointer ${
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
                            className="inline-flex items-center gap-1 font-bold text-[#0e2847]/75 hover:text-[#0e2847] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === photo.id}
                            onClick={() => handleDelete(photo)}
                            title={lang === 'kr' ? '내 사진 삭제' : 'Delete my photo'}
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
          className="fixed inset-0 z-50 bg-[#050e1a]/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl grid grid-cols-1 lg:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Image Stage + Thumbnail Strip */}
            <div className="lg:col-span-7 bg-[#081526] flex flex-col justify-between min-h-[320px]">
              <div className="relative flex-1 flex items-center justify-center min-h-[300px]">
                <img
                  src={currentSlideUrl}
                  alt={activePhoto.titleEn}
                  className="w-full h-full max-h-[72vh] object-contain"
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
                      className={`w-14 h-14 rounded-md overflow-hidden border-2 shrink-0 bg-[#0d1929] cursor-pointer transition-all ${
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
            <div className="lg:col-span-5 p-5 flex flex-col justify-between max-h-[82vh]">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#9b1c22]">
                      {activePhoto.eventDate} &bull; {tr.gallery.photographer}{' '}
                      {activePhoto.photographer}
                    </p>
                    <h3 className="font-editorial italic font-bold text-2xl text-[#0e2847] mt-1">
                      {lang === 'kr' ? activePhoto.titleKr : activePhoto.titleEn}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveIndex(null)}
                    className="w-8 h-8 rounded-full bg-[#0e2847]/10 hover:bg-[#0e2847]/20 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4 text-[#0e2847]" />
                  </button>
                </div>

                <p className="mt-2 text-sm text-[#354c66] leading-relaxed">
                  {lang === 'kr' ? activePhoto.captionKr : activePhoto.captionEn}
                </p>

                <div className="mt-4 py-3 border-y border-[#e4dccb] flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => handleLike(activePhoto)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                      activePhoto.likedByMe
                        ? 'bg-[#9b1c22] text-white border-[#9b1c22]'
                        : 'bg-white text-[#0e2847] border-[#d6ccb9] hover:border-[#9b1c22]'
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
                  {activePhoto.canDelete && (
                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditPhotoModal(activePhoto)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border border-[#0e2847]/30 bg-white text-[#0e2847] hover:bg-[#0e2847] hover:text-white transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{lang === 'kr' ? '수정' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === activePhoto.id}
                        onClick={() => handleDelete(activePhoto)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border border-[#9b1c22]/40 bg-red-50 text-[#9b1c22] hover:bg-[#9b1c22] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{lang === 'kr' ? '삭제' : 'Delete'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Comment List */}
                <div className="mt-3 space-y-2.5 max-h-52 overflow-y-auto pr-1">
                  {activePhoto.comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg bg-white border border-[#eae2d3] px-3 py-2 text-xs"
                    >
                      <div className="font-extrabold text-[#0e2847]">{c.authorName}</div>
                      <p className="text-[#354c66] mt-0.5">{c.content}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Add Comment */}
              <form
                onSubmit={handleComment}
                className="mt-4 pt-3 border-t border-[#e4dccb] flex gap-2"
              >
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={tr.gallery.addComment}
                  className="flex-1 min-h-[42px] px-3 py-2 rounded-lg bg-white border border-[#d6ccb9] text-xs text-[#0e2847] focus:outline-none focus:border-[#0e2847]"
                />
                <button
                  type="submit"
                  disabled={submittingComment}
                  className="min-h-[42px] px-3.5 rounded-lg bg-[#0e2847] hover:bg-[#193a63] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{tr.gallery.postComment}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Photo Upload Modal */}
      {uploadOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setUploadOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-[#0e2847] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Images className="w-5 h-5 text-[#e6c98a]" />
                <h3 className="font-condensed font-bold text-lg tracking-wider uppercase">
                  {editingPhoto
                    ? lang === 'kr'
                      ? '갤러리 게시물 수정'
                      : 'Edit Gallery Post'
                    : lang === 'kr'
                      ? '갤러리에 사진 올리기 (여러 장 선택 가능)'
                      : 'Upload Photos to OCGB Gallery'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="text-white/75 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpload} className="p-6 space-y-4">
              {uploadErr && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                  {uploadErr}
                </div>
              )}
              <div>
                <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
                  {tr.gallery.photoTitle}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    lang === 'kr' ? '예: 1월 Talega 개막전 라운드 사진' : 'e.g. Jan Talega Opener Photos'
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
                  {tr.gallery.albumLabel}
                </label>
                <select
                  value={uploadAlbum}
                  onChange={(e) => setUploadAlbum(e.target.value as 'tournament' | 'free')}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm font-semibold text-[#0e2847]"
                >
                  <option value="tournament">{tr.gallery.albums.tournament}</option>
                  <option value="free">{tr.gallery.albums.free}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#334b66] mb-1">
                  {tr.gallery.photoCaption}
                </label>
                <textarea
                  rows={2}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold uppercase text-[#334b66]">
                    {lang === 'kr'
                      ? `사진 선택 (최대 ${MAX_UPLOAD_FILES}장 · 여러 장 동시 선택 가능)`
                      : `Choose Photos (Up to ${MAX_UPLOAD_FILES} photos at once)`}
                  </label>
                  <span className="text-xs font-extrabold text-[#9b1c22]">
                    {keptImages.length + selectedFiles.length} / {MAX_UPLOAD_FILES}
                  </span>
                </div>

                <label className="w-full min-h-[46px] rounded-xl border-2 border-dashed border-[#0e2847]/35 bg-white hover:border-[#9b1c22] hover:bg-[#fffaf5] text-[#0e2847] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors px-4 py-2.5">
                  <Plus className="w-4 h-4 text-[#9b1c22]" />
                  <span>
                    {keptImages.length + selectedFiles.length === 0
                      ? lang === 'kr'
                        ? '사진 파일 선택하기 (여러 장 선택 가능)'
                        : 'Select Photos (Multiple Allowed)'
                      : lang === 'kr'
                        ? '사진 더 추가하기'
                        : 'Add More Photos'}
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
                  <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {keptImages.map((url, idx) => (
                      <div
                        key={`kept-${idx}`}
                        className="relative aspect-square rounded-lg overflow-hidden border border-[#d6ccb9] bg-[#0d1929]"
                      >
                        <img src={url} alt="" className="w-full h-full object-contain" />
                        <button
                          type="button"
                          onClick={() =>
                            setKeptImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 hover:bg-[#9b1c22] text-white flex items-center justify-center cursor-pointer"
                          aria-label="Remove existing photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px] font-bold">
                          {idx + 1}
                        </span>
                      </div>
                    ))}
                    {previewUrls.map((url, idx) => (
                      <div
                        key={url}
                        className="relative aspect-square rounded-lg overflow-hidden border-2 border-emerald-500/70 bg-[#0d1929]"
                      >
                        <img src={url} alt="" className="w-full h-full object-contain" />
                        <button
                          type="button"
                          onClick={() => handleRemoveFile(idx)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 hover:bg-[#9b1c22] text-white flex items-center justify-center cursor-pointer"
                          aria-label="Remove photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold">
                          NEW
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={uploading || keptImages.length + selectedFiles.length === 0}
                className="w-full min-h-[46px] rounded-lg bg-[#9b1c22] hover:bg-[#82151a] disabled:opacity-50 text-white text-sm font-bold cursor-pointer"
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
