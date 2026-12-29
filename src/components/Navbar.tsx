import React, { useState } from 'react';
import {
  ExternalLink,
  Globe,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Shield,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import type { Member, NavTab } from '../types/api';
import { OCGB_BAND_URL, OCGB_SCGA_URL } from '../utils/bandShare';
import { KoreanSealStamp } from './KoreanAccents';
import { assetUrl } from '../utils/assetUrl';

interface NavbarProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  onOpenLogin: () => void;
  currentUser: Member | null;
  onLogout: () => void;
  onOpenMyWitb: () => void;
  lang: Lang;
  onToggleLang: () => void;
  largeText: boolean;
  onToggleLargeText: () => void;
}

const ALL_TABS: NavTab[] = [
  'home',
  'history',
  'players',
  'teams',
  'leaderboard',
  'schedule',
  'results',
  'board',
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onNavigate,
  onOpenLogin,
  currentUser,
  onLogout,
  onOpenMyWitb,
  lang,
  onToggleLang,
  largeText,
  onToggleLargeText,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = TRANSLATIONS[lang];

  const handleSelect = (tab: NavTab) => {
    onNavigate(tab);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#f9f5ec]/95 backdrop-blur-md border-b border-[#dfd6c5] shadow-[0_1px_10px_rgba(14,40,71,0.06)]">
        <div className="max-w-[1320px] mx-auto px-3 sm:px-6 h-[68px] flex items-center justify-between gap-2">
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={() => handleSelect('home')}
            className="flex items-center gap-1.5 sm:gap-2 group text-left cursor-pointer focus:outline-none shrink-0"
          >
            <img
              src={assetUrl('/assets/emblem-ocgb.png')}
              alt="OCGB Emblem"
              className="h-8 w-auto sm:h-10 object-contain transition-transform duration-200 group-hover:scale-105"
            />
            <div className="flex items-center gap-1.5">
              <span className="font-condensed font-extrabold text-[23px] sm:text-[30px] leading-none tracking-[0.02em] text-[#0e2847]">
                OCGB
              </span>
              <KoreanSealStamp size="sm" className="hidden sm:block" />
            </div>
            <span className="hidden 2xl:inline-block h-6 w-px bg-[#cfc6b4] mx-1" />
            <span className="hidden 2xl:inline-block font-condensed font-semibold text-[12.5px] tracking-[0.2em] text-[#1a3454] uppercase">
              {t.brandSub}
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav
            className="hidden xl:flex items-center gap-3 2xl:gap-4"
            aria-label="Primary Navigation"
          >
            {ALL_TABS.map((tabId) => {
              const isActive = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => handleSelect(tabId)}
                  className={`relative py-2 text-[12.5px] 2xl:text-[13.5px] font-bold tracking-tight transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'text-[#9b1c22]'
                      : 'text-[#142c4a] hover:text-[#9b1c22]'
                  }`}
                >
                  {t.nav[tabId]}
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-[2px] h-[3px] rounded-full bg-[#9b1c22]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Utility Controls: BAND, EN/한, A/A+ (Senior Friendly), Member Auth */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Official SCGA & OCGB Naver BAND Shortcuts */}
            <a
              href={OCGB_SCGA_URL}
              target="_blank"
              rel="noopener noreferrer"
              title={lang === 'kr' ? 'SCGA / GHIN 공식 멤버십 가입' : 'Join SCGA / GHIN Membership'}
              className="hidden sm:inline-flex h-9 px-2.5 rounded-md bg-[#0e2847] hover:bg-[#193b66] text-[#f3d896] text-xs font-extrabold items-center gap-1 shadow-2xs transition-colors whitespace-nowrap"
            >
              <span>SCGA</span>
              <ExternalLink className="w-3 h-3 opacity-90" />
            </a>
            <a
              href={OCGB_BAND_URL}
              target="_blank"
              rel="noopener noreferrer"
              title={lang === 'kr' ? 'OCGB 공식 네이버 밴드 열기' : 'Open Official OCGB Naver BAND'}
              className="hidden sm:inline-flex h-9 px-2.5 rounded-md bg-[#03c75a] hover:bg-[#02b150] text-white text-xs font-extrabold items-center gap-1 shadow-2xs transition-colors whitespace-nowrap"
            >
              <span>BAND</span>
              <ExternalLink className="w-3 h-3 opacity-90" />
            </a>

            {/* Senior-Friendly Large Text Toggle */}
            <button
              type="button"
              onClick={onToggleLargeText}
              title={t.controls.largeTextOn}
              aria-pressed={largeText}
              className={`h-9 px-2.5 rounded-md border text-xs font-extrabold transition-colors cursor-pointer ${
                largeText
                  ? 'bg-[#0e2847] text-white border-[#0e2847]'
                  : 'bg-white text-[#0e2847] border-[#d4cab7] hover:border-[#0e2847]'
              }`}
            >
              {largeText ? t.controls.largeTextShort : t.controls.normalTextShort}
            </button>

            {/* EN / KR Language Toggle */}
            <button
              type="button"
              onClick={onToggleLang}
              className="h-9 px-2.5 rounded-md border border-[#d4cab7] bg-white hover:border-[#0e2847] text-[#0e2847] text-xs font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer"
              aria-label="Switch Language"
            >
              <Globe className="w-3.5 h-3.5 text-[#9b1c22]" />
              <span>{lang === 'en' ? '한국어' : 'EN'}</span>
            </button>

            {/* Auth Control */}
            {currentUser ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenMyWitb}
                  className="h-9 pl-1.5 pr-2.5 sm:pr-3 rounded-md bg-white border border-[#d4cab7] hover:border-[#0e2847] flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer"
                >
                  <img
                    src={currentUser.profilePhoto}
                    alt={currentUser.name}
                    className="w-6 h-6 rounded-full object-cover border border-[#0e2847]/20"
                  />
                  <span className="text-xs font-bold text-[#0e2847] max-w-[70px] sm:max-w-[95px] truncate">
                    {currentUser.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  title={t.controls.signOut}
                  className="hidden sm:flex h-9 w-9 rounded-md border border-[#d4cab7] bg-white text-[#0e2847] hover:bg-[#9b1c22] hover:text-white hover:border-[#9b1c22] items-center justify-center transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 rounded-[5px] bg-gradient-to-b from-[#9c2026] to-[#7c1318] hover:from-[#ad252c] hover:to-[#8b161c] text-white text-xs sm:text-[13px] font-bold tracking-wide shadow-[0_2px_6px_rgba(124,19,24,0.28)] transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <User className="w-3.5 h-3.5 fill-current shrink-0" />
                <span className="hidden sm:inline">{t.controls.memberLogin}</span>
                <span className="sm:hidden">{lang === 'kr' ? '로그인' : 'Login'}</span>
              </button>
            )}

            {/* Tablet Full Drawer Button (Mobile uses sticky bottom Menu button) */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="hidden md:flex xl:hidden h-9 w-9 rounded-md border border-[#d4cab7] bg-white text-[#0e2847] hover:bg-[#0e2847]/5 items-center justify-center cursor-pointer"
              aria-label="Open menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Full Responsive Drawer (Tablet & Mobile) */}
        {mobileOpen && (
          <div className="xl:hidden border-t border-[#dfd6c5] bg-[#faf6ee] px-4 py-4 shadow-xl max-h-[80vh] overflow-y-auto">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ALL_TABS.map((tabId) => {
                const isActive = activeTab === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => handleSelect(tabId)}
                    className={`min-h-[46px] px-3.5 py-2.5 rounded-lg text-sm font-bold text-left transition-colors cursor-pointer border ${
                      isActive
                        ? 'bg-[#9b1c22] text-white border-[#9b1c22]'
                        : 'bg-white text-[#0e2847] border-[#e2d9c8] hover:border-[#0e2847]'
                    }`}
                  >
                    {t.nav[tabId]}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={OCGB_SCGA_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-lg bg-[#0e2847] hover:bg-[#193b66] text-[#f3d896] text-sm font-extrabold flex items-center justify-center gap-2 shadow-xs transition-colors"
              >
                <span>{lang === 'kr' ? 'SCGA / GHIN 가입' : 'Join SCGA (GHIN)'}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
              <a
                href={OCGB_BAND_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-lg bg-[#03c75a] hover:bg-[#02b150] text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-xs transition-colors"
              >
                <span>{lang === 'kr' ? 'OCGB 네이버 BAND' : 'OCGB Naver BAND'}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>

            {currentUser && (
              <div className="mt-4 pt-3 border-t border-[#dfd6c5] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenMyWitb();
                  }}
                  className="flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <img
                    src={currentUser.profilePhoto}
                    alt={currentUser.name}
                    className="w-9 h-9 rounded-full object-cover border border-[#0e2847]/20"
                  />
                  <div>
                    <div className="text-sm font-extrabold text-[#0e2847]">
                      {currentUser.name}
                    </div>
                    <div className="text-xs font-semibold text-[#9b1c22]">
                      {t.controls.myProfile} &rarr;
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onLogout();
                  }}
                  className="px-3.5 py-2 rounded-md border border-[#9b1c22]/40 text-xs font-bold text-[#9b1c22] cursor-pointer"
                >
                  {t.controls.signOut}
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Mobile-App Style Sticky Bottom Tab Bar (Senior & Smartphone Friendly) */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#f9f5ec]/98 backdrop-blur-md border-t border-[#d8cebc] shadow-[0_-4px_16px_rgba(14,40,71,0.08)]"
      >
        <div className="grid grid-cols-6 h-[62px]">
          {[
            { id: 'home' as NavTab, icon: Home, label: t.mobileNav.home },
            { id: 'leaderboard' as NavTab, icon: Trophy, label: t.mobileNav.leaderboard },
            { id: 'players' as NavTab, icon: Users, label: t.mobileNav.players },
            { id: 'teams' as NavTab, icon: Shield, label: lang === 'kr' ? '4개 팀' : 'Teams' },
            { id: 'board' as NavTab, icon: MessageSquare, label: t.mobileNav.board },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer transition-colors ${
                  isActive ? 'text-[#9b1c22]' : 'text-[#354c67]'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[2]'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-[#354c67] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
            <span>{t.mobileNav.more}</span>
          </button>
        </div>
      </nav>
    </>
  );
};
