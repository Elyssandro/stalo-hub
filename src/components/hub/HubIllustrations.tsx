import React from 'react';
import { motion } from 'motion/react';

/**
 * Animated prepress & graphic design vector compositions for STALO Glass.
 * Replaces clock motifs with authentic print production elements:
 * - Imposition sheet grid & precision crop marks
 * - CMYK color swatches & registration crosshairs
 * - Vector bezier pen curve & artboard layers
 */

export const WelcomeStudioIllustration: React.FC<{ className?: string }> = ({
  className = '',
}) => {
  return (
    <svg
      viewBox="0 0 220 124"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="staloSheetGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#9270E8" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id="staloBezierGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#9270E8" />
          <stop offset="100%" stopColor="#C084FC" />
        </linearGradient>
      </defs>

      {/* Back tilted swatch fan (CMYK + STALO Violet) */}
      <motion.g
        animate={{ rotate: [0, -3.5, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        style={{ originX: '44px', originY: '98px' }}
      >
        <rect x="18" y="34" width="26" height="68" rx="7" transform="rotate(-18 18 34)" fill="#06B6D4" opacity="0.88" />
        <rect x="26" y="28" width="26" height="68" rx="7" transform="rotate(-8 26 28)" fill="#EC4899" opacity="0.82" />
        <rect x="35" y="24" width="26" height="68" rx="7" fill="#FACC15" opacity="0.88" />
        <circle cx="48" cy="82" r="3.2" fill="#FFFFFF" opacity="0.9" />
      </motion.g>

      {/* Main Print Artboard / Imposition Sheet */}
      <motion.g
        animate={{ y: [0, -3.5, 0] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
      >
        <rect
          x="58"
          y="16"
          width="116"
          height="90"
          rx="12"
          fill="#FFFFFF"
          className="dark:fill-[#162544]"
          stroke="#8DD4EB"
          strokeWidth="1.6"
        />
        <rect
          x="66"
          y="24"
          width="100"
          height="74"
          rx="6"
          fill="url(#staloSheetGrad)"
          stroke="#9270E8"
          strokeDasharray="3 3"
          strokeWidth="1.1"
        />

        {/* Precision Corner Crop Marks */}
        <path d="M53 24H60M66 11V18" stroke="#9270E8" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M179 24H172M166 11V18" stroke="#9270E8" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M53 98H60M66 111V104" stroke="#9270E8" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M179 98H172M166 111V104" stroke="#9270E8" strokeWidth="1.6" strokeLinecap="round" />

        {/* 2x2 Imposition Layout Poses inside sheet */}
        <rect x="74" y="32" width="38" height="26" rx="4" fill="#FFFFFF" className="dark:fill-[#1F345D]" opacity="0.92" />
        <rect x="120" y="32" width="38" height="26" rx="4" fill="#FFFFFF" className="dark:fill-[#1F345D]" opacity="0.92" />
        <rect x="74" y="64" width="38" height="26" rx="4" fill="#FFFFFF" className="dark:fill-[#1F345D]" opacity="0.92" />
        <rect x="120" y="64" width="38" height="26" rx="4" fill="#FFFFFF" className="dark:fill-[#1F345D]" opacity="0.92" />

        {/* Animated Vector Bezier Curve & Anchor Nodes */}
        <motion.path
          d="M78 82 C 94 34, 134 90, 154 40"
          stroke="url(#staloBezierGrad)"
          strokeWidth="2.8"
          strokeLinecap="round"
          fill="none"
          initial={{ pathLength: 0.7 }}
          animate={{ pathLength: [0.65, 1, 0.65] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        />
        <line x1="78" y1="82" x2="94" y2="52" stroke="#38BDF8" strokeWidth="1.2" opacity="0.8" />
        <line x1="154" y1="40" x2="136" y2="66" stroke="#A78BFA" strokeWidth="1.2" opacity="0.8" />
        <circle cx="94" cy="52" r="2.6" fill="#38BDF8" />
        <circle cx="136" cy="66" r="2.6" fill="#A78BFA" />
        <rect x="74.5" y="78.5" width="7" height="7" rx="1.8" fill="#FFFFFF" stroke="#9270E8" strokeWidth="1.8" />
        <rect x="150.5" y="36.5" width="7" height="7" rx="1.8" fill="#FFFFFF" stroke="#38BDF8" strokeWidth="1.8" />
      </motion.g>

      {/* Rotating Prepress Registration Target (Right) */}
      <motion.g
        animate={{ rotate: 360 }}
        transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
        style={{ originX: '192px', originY: '42px' }}
      >
        <circle cx="192" cy="42" r="14" stroke="#9270E8" strokeWidth="1.6" strokeDasharray="4 3" />
        <circle cx="192" cy="42" r="7" stroke="#38BDF8" strokeWidth="1.6" />
        <line x1="192" y1="22" x2="192" y2="62" stroke="#9270E8" strokeWidth="1.4" strokeLinecap="round" />
        <line x1="172" y1="42" x2="212" y2="42" stroke="#38BDF8" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="192" cy="42" r="2.6" fill="#9270E8" />
      </motion.g>

      {/* CMYK Ink Calibration Bar (Bottom Right) */}
      <g transform="translate(178 78)">
        <rect x="0" y="0" width="8" height="24" rx="3" fill="#06B6D4" />
        <rect x="10" y="4" width="8" height="20" rx="3" fill="#EC4899" />
        <rect x="20" y="8" width="8" height="16" rx="3" fill="#FACC15" />
        <rect x="30" y="2" width="8" height="22" rx="3" fill="#172554" className="dark:fill-[#CBD5E1]" />
      </g>
    </svg>
  );
};

export const SideStudioIllustration: React.FC<{ className?: string }> = ({
  className = '',
}) => {
  return (
    <svg
      viewBox="0 0 260 164"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="staloTrimBeam" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
          <stop offset="50%" stopColor="#9270E8" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="staloGlassSheet" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#9270E8" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.18" />
        </linearGradient>
      </defs>

      {/* Soft ambient shadow */}
      <ellipse
        cx="130"
        cy="148"
        rx="96"
        ry="7"
        fill="#8DD4EB"
        className="dark:fill-[#091226]"
        opacity="0.45"
      />

      {/* Background Layered Print Proof Sheet */}
      <motion.g
        animate={{ y: [0, -3, 0] }}
        transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
      >
        <rect
          x="30"
          y="22"
          width="148"
          height="112"
          rx="14"
          fill="#FFFFFF"
          className="dark:fill-[#1A2D50]"
          stroke="#8DD4EB"
          strokeWidth="1.6"
        />

        {/* Bleed frame (dashed) */}
        <rect
          x="42"
          y="34"
          width="124"
          height="88"
          rx="7"
          fill="url(#staloGlassSheet)"
          stroke="#9270E8"
          strokeWidth="1.2"
          strokeDasharray="4 3"
        />

        {/* Crop Marks at all 4 corners */}
        <path d="M24 34H35M42 16V27" stroke="#9270E8" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M184 34H173M166 16V27" stroke="#9270E8" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M24 122H35M42 140V129" stroke="#9270E8" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M184 122H173M166 140V129" stroke="#9270E8" strokeWidth="1.8" strokeLinecap="round" />

        {/* 4-Up Sheet Imposition Cards */}
        <rect x="50" y="42" width="50" height="33" rx="6" fill="#FFFFFF" className="dark:fill-[#223964]" stroke="#BDE8F5" strokeWidth="1" />
        <rect x="108" y="42" width="50" height="33" rx="6" fill="#FFFFFF" className="dark:fill-[#223964]" stroke="#BDE8F5" strokeWidth="1" />
        <rect x="50" y="81" width="50" height="33" rx="6" fill="#FFFFFF" className="dark:fill-[#223964]" stroke="#BDE8F5" strokeWidth="1" />
        <rect x="108" y="81" width="50" height="33" rx="6" fill="#FFFFFF" className="dark:fill-[#223964]" stroke="#BDE8F5" strokeWidth="1" />

        {/* Mini typography & graphic shapes on poses */}
        <rect x="57" y="50" width="20" height="4.5" rx="2.25" fill="#9270E8" />
        <rect x="57" y="58" width="32" height="3.5" rx="1.75" fill="#8DD4EB" />
        <circle cx="88" cy="64" r="6" fill="#A78BFA" opacity="0.55" />

        <rect x="115" y="50" width="22" height="4.5" rx="2.25" fill="#06B6D4" />
        <rect x="115" y="58" width="30" height="3.5" rx="1.75" fill="#9270E8" opacity="0.6" />
        <rect x="142" y="50" width="9" height="17" rx="3" fill="#EC4899" opacity="0.65" />

        <rect x="57" y="89" width="26" height="4.5" rx="2.25" fill="#38BDF8" />
        <rect x="57" y="97" width="36" height="3.5" rx="1.75" fill="#A78BFA" opacity="0.7" />
        <rect x="115" y="89" width="24" height="4.5" rx="2.25" fill="#9270E8" />
        <rect x="115" y="97" width="34" height="3.5" rx="1.75" fill="#8DD4EB" />

        {/* Animated Guillotine / Laser Trim Scanner Line */}
        <motion.line
          x1="40"
          x2="168"
          y1="78"
          y2="78"
          stroke="url(#staloTrimBeam)"
          strokeWidth="2.4"
          strokeLinecap="round"
          animate={{ y: [-30, 32, -30] }}
          transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut' }}
        />
      </motion.g>

      {/* Floating CMYK Swatch Card (Top Right) */}
      <motion.g
        animate={{ y: [0, 4, 0], rotate: [2, -1, 2] }}
        transition={{ duration: 5.6, repeat: Infinity, ease: 'easeInOut' }}
        style={{ originX: '216px', originY: '62px' }}
      >
        <rect
          x="190"
          y="24"
          width="52"
          height="74"
          rx="11"
          fill="#FFFFFF"
          className="dark:fill-[#1F345C]"
          stroke="#9270E8"
          strokeWidth="1.5"
        />
        <rect x="197" y="32" width="38" height="11" rx="3.5" fill="#06B6D4" />
        <rect x="197" y="46" width="38" height="11" rx="3.5" fill="#EC4899" />
        <rect x="197" y="60" width="38" height="11" rx="3.5" fill="#FACC15" />
        <rect x="197" y="74" width="38" height="11" rx="3.5" fill="#9270E8" />
        <text x="200" y="93" className="fill-[#5B6D85] dark:fill-[#9FB4CF] text-[6.5px] font-mono font-bold">
          CMYK · 300 DPI
        </text>
      </motion.g>

      {/* Rotating Registration Mark Badge (Bottom Right) */}
      <motion.g
        animate={{ rotate: 360 }}
        transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
        style={{ originX: '216px', originY: '124px' }}
      >
        <circle cx="216" cy="124" r="15" fill="#EAE1FF" className="dark:fill-[#262254]" stroke="#9270E8" strokeWidth="1.6" />
        <circle cx="216" cy="124" r="7.5" stroke="#38BDF8" strokeWidth="1.6" />
        <line x1="216" y1="104" x2="216" y2="144" stroke="#9270E8" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="196" y1="124" x2="236" y2="124" stroke="#38BDF8" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="216" cy="124" r="2.6" fill="#172554" className="dark:fill-white" />
      </motion.g>
    </svg>
  );
};
