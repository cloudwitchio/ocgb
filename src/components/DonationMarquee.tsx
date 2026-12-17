import React, { useState } from 'react';
import { Heart, Plus, Sparkles, Trash2, X } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { api, type Donation, type Member } from '../types/api';

interface DonationMarqueeProps {
  lang: Lang;
  donations: Donation[];
  currentUser: Member | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const DonationMarquee: React.FC<DonationMarqueeProps> = ({
  lang,
  donations,
  currentUser,
  onRefresh,
  onNotify,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [donorName, setDonorName] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  if (donations.length === 0) return null;

  const isAdmin = currentUser?.role === 'admin';

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!donorName.trim()) return;
    setSaving(true);
    try {
      await api.addDonation({
        donorName: donorName.trim(),
        noteEn: note.trim() || '2027 Season Supporter',
        noteKr: note.trim() || '2027 시즌 후원 감사',
      });
      setDonorName('');
      setNote('');
      await onRefresh();
      onNotify(
        lang === 'kr'
          ? 'OCGB 후원자 명단에 등록되었습니다!'
          : 'Donor added to OCGB Honor Roll!',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (id: string) => {
    await api.deleteDonation(id);
    await onRefresh();
    onNotify(lang === 'kr' ? '후원자 항목이 삭제되었습니다.' : 'Donor removed.');
  };

  // Build rich repeated sequence for seamless infinite horizontal slide
  const trackItems = [...donations, ...donations];

  return (
    <>
      <div className="relative z-50 bg-gradient-to-r from-[#07182d] via-[#0c2340] to-[#07182d] text-white border-b border-[#c59b47]/40 h-[36px] flex items-center overflow-hidden">
        {/* Left Pinned Label */}
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="relative z-20 shrink-0 h-full pl-3 sm:pl-5 pr-4 bg-gradient-to-r from-[#8b171d] to-[#a21e25] hover:from-[#9d1b22] hover:to-[#b3232b] flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold tracking-[0.09em] uppercase text-white shadow-[4px_0_12px_rgba(0,0,0,0.35)] cursor-pointer transition-colors"
        >
          <Heart className="w-3.5 h-3.5 text-[#f4d793] fill-[#f4d793] shrink-0" />
          <span className="whitespace-nowrap">
            {lang === 'kr' ? 'OCGB 후원 감사' : 'OCGB DONORS'}
          </span>
        </button>

        {/* Continuous Marquee Track (pauses on hover for comfortable reading) */}
        <div
          onClick={() => setModalOpen(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setModalOpen(true);
          }}
          aria-label="View OCGB Donors Honor Roll"
          className="flex-1 overflow-hidden relative h-full flex items-center cursor-pointer group"
        >
          <div className="ocgb-marquee-track flex items-center whitespace-nowrap">
            {[0, 1].map((loopIdx) => (
              <div key={loopIdx} className="flex items-center shrink-0">
                <span className="inline-flex items-center gap-1.5 px-4 text-[11.5px] sm:text-xs font-semibold text-[#e8d29c]">
                  <Sparkles className="w-3.5 h-3.5 text-[#f0cf80]" />
                  <span>
                    {lang === 'kr'
                      ? '2027 시즌 OCGB를 후원해 주신 회원님들께 감사드립니다'
                      : 'Thank you to our generous 2027 OCGB Supporters'}
                  </span>
                </span>
                {trackItems.map((d, idx) => (
                  <span
                    key={`${loopIdx}-${d.id}-${idx}`}
                    className="inline-flex items-center gap-2 px-4 text-xs sm:text-[13px]"
                  >
                    <span className="text-[#c8a253] text-[10px]">◆</span>
                    <span className="font-extrabold text-white tracking-wide">
                      {d.donorName}
                    </span>
                    <span className="text-[11px] font-medium text-[#d7e2f0]/80">
                      {lang === 'kr' ? '님 감사합니다' : 'Thank You!'}
                    </span>
                  </span>
                ))}
              </div>
            ))}
          </div>

          {/* Subtle right fade */}
          <div
            className="pointer-events-none absolute right-0 inset-y-0 w-10 bg-gradient-to-l from-[#07182d] to-transparent"
            aria-hidden="true"
          />
        </div>

        {/* Right Quick Action */}
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="hidden sm:inline-flex shrink-0 h-full px-3.5 items-center gap-1 text-[11px] font-bold text-[#e6c98a] hover:text-white border-l border-white/10 transition-colors cursor-pointer"
        >
          <span>{isAdmin ? (lang === 'kr' ? '+ 후원자 관리' : '+ Manage') : (lang === 'kr' ? '명단 보기' : 'Honor Roll')}</span>
        </button>
      </div>

      {/* Donors Honor Roll & Admin Management Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#081629]/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl bg-[#fbf8f1] border border-[#d6ccb9] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#0c2340] to-[#14345c] text-white px-6 py-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#9b1c22] flex items-center justify-center shrink-0">
                  <Heart className="w-4 h-4 text-[#f4d793] fill-[#f4d793]" />
                </div>
                <div>
                  <h3 className="font-condensed font-extrabold text-xl tracking-wider uppercase">
                    {lang === 'kr' ? '2027 OCGB 후원 명예의 전당' : '2027 OCGB Donors Honor Roll'}
                  </h3>
                  <p className="text-[11px] text-white/75">
                    {lang === 'kr'
                      ? '리그 발전과 회원 친목을 위해 후원해 주신 분들께 깊이 감사드립니다.'
                      : 'With sincere gratitude to the members supporting our 2027 season.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-white/75 hover:text-white cursor-pointer"
                aria-label="Close donors modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-2.5">
                {donations.map((d, idx) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white border border-[#e3dac9] px-4 py-3 shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-[#0e2847] text-[#f1d9a4] text-xs font-extrabold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-extrabold text-[#0e2847] text-base">
                          {d.donorName}
                        </div>
                        <div className="text-xs text-[#55677d] font-medium">
                          {lang === 'kr' ? d.noteKr : d.noteEn} &middot; {d.donatedAt}
                        </div>
                      </div>
                    </div>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleRemove(d.id)}
                        className="p-1.5 rounded text-[#7f8fa3] hover:text-[#9b1c22] hover:bg-red-50 transition-colors cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {isAdmin && (
                <form
                  onSubmit={handleAdd}
                  className="pt-4 border-t border-[#e3dac9] space-y-3"
                >
                  <h4 className="font-condensed font-bold text-sm tracking-wider uppercase text-[#0e2847]">
                    {lang === 'kr' ? '새 후원자 추가 (관리자)' : 'Add New Donor (Admin)'}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      placeholder={lang === 'kr' ? '회원 이름 (예: John Park)' : 'Member Name'}
                      className="min-h-[42px] px-3 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                    />
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={lang === 'kr' ? '감사 문구 (선택)' : 'Note (optional)'}
                      className="min-h-[42px] px-3 rounded-lg bg-white border border-[#d6ccb9] text-sm text-[#0e2847]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#9b1c22] hover:bg-[#82151a] text-white text-sm font-bold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{saving ? '...' : lang === 'kr' ? '상단 슬라이드에 추가하기' : 'Add to Top Marquee'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
