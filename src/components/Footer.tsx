import React from 'react';
import { ExternalLink } from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations';
import type { NavTab } from '../types/api';
import { OCGB_BAND_URL, OCGB_SCGA_URL } from '../utils/bandShare';
import { FooterWaveBand, KoreanSealStamp } from './KoreanAccents';
import { assetUrl } from '../utils/assetUrl';

interface FooterProps {
  lang: Lang;
  onNavigate: (tab: NavTab) => void;
}

const FOOTER_TABS: NavTab[] = [
  'home',
  'history',
  'players',
  'teams',
  'leaderboard',
  'schedule',
  'results',
  'board',
];

export const Footer: React.FC<FooterProps> = ({ lang, onNavigate }) => {
  const tr = TRANSLATIONS[lang];
  const handleGo = (tab: NavTab) => {
    onNavigate(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative bg-[#061529] text-white/85 -mt-12 pb-16 md:pb-0">
      <div className="relative -mt-16 pointer-events-none">
        <FooterWaveBand className="w-full h-[68px] sm:h-[90px] block" />
      </div>

      <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border-b border-white/10 pb-6">
          <div className="flex items-center gap-3">
            <img
              src={assetUrl('/assets/emblem-ocgb.png')}
              alt="OCGB"
              className="w-10 h-10 object-contain bg-white/95 rounded-full p-1"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-condensed font-extrabold text-[22px] tracking-wider text-white leading-none">
                  OCGB
                </span>
                <KoreanSealStamp
                  size="sm"
                  className="!h-8 w-auto bg-[#fbf7ee] rounded-[3px] px-[2px] py-[1px] shadow-xs"
                />
                <span className="text-[11px] font-semibold tracking-[0.2em] text-[#e2c685] uppercase ml-1">
                  {tr.brandSub}
                </span>
              </div>
              <p className="text-xs text-white/60 mt-1">
                {lang === 'kr'
                  ? '하나의 리그, 사신수 4개 팀 · 캘리포니아 오렌지카운티'
                  : 'One League. Four Teams. Orange County, California.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-white/75">
            {FOOTER_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => handleGo(tab)}
                className="hover:text-[#e2c685] transition-colors cursor-pointer"
              >
                {tr.nav[tab]}
              </button>
            ))}
            <a
              href={OCGB_SCGA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e2c685]/15 border border-[#e2c685]/45 text-[#e2c685] hover:bg-[#e2c685] hover:text-[#061529] transition-colors font-extrabold"
            >
              <span>{lang === 'kr' ? 'SCGA 가입' : 'Join SCGA'}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={OCGB_BAND_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#03c75a]/20 border border-[#03c75a]/50 text-[#5ee699] hover:bg-[#03c75a] hover:text-white transition-colors font-extrabold"
            >
              <span>OCGB BAND</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        <div className="mt-4 flex flex-col lg:flex-row items-center justify-between gap-2.5 text-[11px] text-white/55">
          <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2.5 text-center sm:text-left">
            <p>&copy; 2027 OCGB Korean Golf League — Orange County, CA. All rights reserved.</p>
            <span className="hidden sm:inline text-white/25">|</span>
            <p className="text-white/75 font-semibold">
              {lang === 'kr' ? (
                <>
                  개발 및 운영 관리:{' '}
                  <span className="text-[#e2c685] font-extrabold tracking-wide">Cloudwitch</span>
                </>
              ) : (
                <>
                  Developed &amp; Managed by{' '}
                  <span className="text-[#e2c685] font-extrabold tracking-wide">Cloudwitch</span>
                </>
              )}
            </p>
          </div>
          <p className="text-white/50 text-center lg:text-right">
            White Tigers (백호) &bull; Blue Dragons (청룡) &bull; Red Phoenix (주작) &bull; Black Tortoises (현무)
          </p>
        </div>
      </div>
    </footer>
  );
};
