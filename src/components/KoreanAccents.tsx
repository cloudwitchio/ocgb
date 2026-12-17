import React from 'react';
import { assetUrl } from '../utils/assetUrl';

/** Official crimson Korean stamp seal (OC골프방 낙관) next to OCGB */
export const KoreanSealStamp: React.FC<{ className?: string; size?: 'sm' | 'lg' }> = ({
  className = '',
  size = 'sm',
}) => {
  const dims = size === 'lg' ? 'h-12 w-auto' : 'h-7 w-auto';
  return (
    <img
      src={assetUrl('/assets/seal-ocgb.png')}
      alt="OC골프방 낙관"
      className={`${dims} object-contain shrink-0 ${className}`}
    />
  );
};

/** Subtle warm-beige cloud swirl on upper-left hero */
export const HeroCloudTopLeft: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 180 90"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M-10 58 C20 58, 36 52, 54 44 C64 39, 64 26, 78 24 C92 22, 102 32, 98 42 C95 49, 86 50, 82 44 C79 40, 82 34, 88 35 C106 38, 128 32, 146 22 C156 16, 166 20, 166 28 C166 36, 155 40, 146 36"
      stroke="#b9ae98"
      strokeWidth="4.5"
      strokeLinecap="round"
      fill="none"
      opacity="0.7"
    />
    <path
      d="M-8 72 C24 72, 58 66, 86 56 C106 48, 132 52, 148 44 C158 39, 156 29, 146 30"
      stroke="#c7bda8"
      strokeWidth="3.5"
      strokeLinecap="round"
      fill="none"
      opacity="0.55"
    />
  </svg>
);

/** Crisp Korean auspicious cloud swirl on upper-right hero */
export const HeroCloudTopRight: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 280 110"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Outer white cloud ribbon */}
    <path
      d="M20 48 C65 44, 96 52, 126 34 C146 22, 174 16, 198 22 C218 27, 224 44, 210 54 C198 62, 182 56, 182 44 C182 35, 192 31, 199 36"
      stroke="#ffffff"
      strokeWidth="12"
      strokeLinecap="round"
      opacity="0.95"
    />
    <path
      d="M92 64 C128 62, 156 76, 194 74 C228 72, 256 54, 266 34 C272 20, 258 10, 244 16 C232 21, 228 36, 238 44 C245 49, 254 45, 254 38"
      stroke="#ffffff"
      strokeWidth="10"
      strokeLinecap="round"
      opacity="0.92"
    />
    {/* Inner deep navy Korean linework */}
    <path
      d="M28 48 C68 45, 98 52, 128 34 C147 23, 174 17, 197 23 C214 27, 220 42, 208 51 C198 58, 185 53, 185 43 C185 37, 192 34, 197 37"
      stroke="#234873"
      strokeWidth="2.8"
      strokeLinecap="round"
      opacity="0.82"
    />
    <path
      d="M98 64 C132 63, 159 75, 195 73 C226 71, 254 54, 263 35 C268 23, 256 14, 245 19 C235 23, 232 35, 240 42"
      stroke="#234873"
      strokeWidth="2.6"
      strokeLinecap="round"
      opacity="0.8"
    />
  </svg>
);

/** Layered decorative Korean cloud corner on bottom-left of hero */
export const HeroCloudBottomLeft: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 280 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M-10 124 L-10 42 C18 22, 54 20, 74 40 C86 52, 86 68, 74 76 C64 82, 50 76, 50 65 C50 56, 60 52, 66 58 C88 48, 118 54, 134 72 C152 62, 184 70, 204 88 C222 84, 244 96, 260 124 Z"
      fill="#f8f4ea"
    />
    <path
      d="M-6 46 C20 26, 54 25, 72 44 C82 54, 82 68, 71 75 C61 81, 49 75, 49 65 C49 57, 58 53, 64 58"
      stroke="#4b5a68"
      strokeWidth="3"
      strokeLinecap="round"
      fill="none"
    />
    <path
      d="M12 108 C38 82, 82 72, 118 82 C136 87, 146 100, 136 108 C128 114, 116 108, 117 99"
      stroke="#6d7a84"
      strokeWidth="2.6"
      strokeLinecap="round"
      fill="none"
    />
    <path
      d="M124 78 C152 68, 184 75, 206 96 C224 92, 242 102, 254 118"
      stroke="#6d7a84"
      strokeWidth="2.6"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);

/** Subtle cloud watermark inside each of the Four Teams cards */
export const TeamCardCloudWatermark: React.FC<{ color: string; className?: string }> = ({
  color,
  className = '',
}) => (
  <svg
    viewBox="0 0 180 70"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M10 64 C28 42, 56 38, 76 48 C94 34, 126 32, 144 46 C158 38, 174 46, 182 64 Z"
      fill={color}
      opacity="0.35"
    />
    <path
      d="M28 54 C42 44, 62 44, 74 52 C84 58, 76 66, 68 62 M98 44 C114 36, 134 38, 144 48 C151 55, 142 62, 134 57"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      opacity="0.65"
    />
  </svg>
);

/** Stylized Korean navy wave hills along the very bottom edge (청산 파도 문양) */
export const FooterWaveBand: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 1440 110"
    preserveAspectRatio="none"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Back deep navy crest */}
    <path
      d="M0 110 L0 64 Q140 20 310 66 T680 60 T1060 56 T1440 42 L1440 110 Z"
      fill="#0d2644"
      opacity="0.88"
    />
    {/* Crisp cream contour line */}
    <path
      d="M0 64 Q140 20 310 66 T680 60 T1060 56 T1440 42"
      stroke="#e7dfd0"
      strokeWidth="2.2"
      opacity="0.7"
    />
    {/* Mid wave */}
    <path
      d="M0 110 L0 80 Q200 40 420 82 T880 76 T1240 62 T1440 68 L1440 110 Z"
      fill="#091d36"
    />
    <path
      d="M0 80 Q200 40 420 82 T880 76 T1240 62 T1440 68"
      stroke="#c8b99c"
      strokeWidth="1.6"
      opacity="0.55"
    />
    {/* Foreground deep wave */}
    <path
      d="M0 110 L0 94 Q280 62 560 96 T1120 90 T1440 84 L1440 110 Z"
      fill="#061529"
    />
    <path
      d="M0 94 Q280 62 560 96 T1120 90 T1440 84"
      stroke="#8da4bf"
      strokeWidth="1.2"
      opacity="0.4"
    />
  </svg>
);
