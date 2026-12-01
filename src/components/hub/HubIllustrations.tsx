import React from 'react';

/**
 * Custom editorial vector studio illustrations strictly tailored to STALO HUB
 * (visual communication, prepress registration, color swatches, digital sheets)
 * in the brand palette (#DDF2FA, #BDE8F5, #8DD4EB, #9270E8, #A78BFA, #EAE1FF, navy & white).
 */

export const WelcomeStudioIllustration: React.FC<{ className?: string }> = ({
  className = '',
}) => {
  return (
    <svg
      viewBox="0 0 280 170"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle ground shadow */}
      <ellipse
        cx="145"
        cy="152"
        rx="116"
        ry="7"
        fill="#BDE8F5"
        className="dark:fill-[#0B152A]"
        opacity="0.7"
      />

      {/* Potted studio plant on left */}
      <path
        d="M36 118C30 105 24 102 22 92C30 94 36 102 38 115"
        fill="#8DD4EB"
      />
      <path
        d="M40 116C40 100 47 89 52 84C52 96 48 107 43 117"
        fill="#9270E8"
      />
      <path
        d="M39 118C34 104 33 93 36 84C42 93 43 105 42 118"
        fill="#A78BFA"
      />
      <path
        d="M29 116H51L47.5 149C47.2 150.7 45.8 152 44.1 152H35.9C34.2 152 32.8 150.7 32.5 149L29 116Z"
        fill="#EAE1FF"
        stroke="#9270E8"
        strokeWidth="1.8"
      />
      <rect x="27" y="113" width="26" height="6" rx="3" fill="#9270E8" />

      {/* Oversized Prepress Registration / Studio Dial */}
      <rect x="114" y="10" width="22" height="10" rx="3" fill="#8DD4EB" />
      <rect x="108" y="6" width="34" height="7" rx="3.5" fill="#9270E8" />
      <circle
        cx="125"
        cy="86"
        r="62"
        fill="#DDF2FA"
        className="dark:fill-[#203358]"
        stroke="#8DD4EB"
        strokeWidth="6"
      />
      <circle
        cx="125"
        cy="86"
        r="49"
        fill="#EAE1FF"
        className="dark:fill-[#2B2659]"
      />
      <circle
        cx="125"
        cy="86"
        r="39"
        fill="#FFFFFF"
        className="dark:fill-[#162441]"
        opacity="0.72"
      />

      {/* Color wheel & registration ticks inside dial */}
      <path
        d="M125 47A39 39 0 0 1 164 86H125V47Z"
        fill="#BDE8F5"
        className="dark:fill-[#2D4D7B]"
      />
      <path
        d="M125 86H164A39 39 0 0 1 125 125V86Z"
        fill="#A78BFA"
        opacity="0.35"
      />
      {/* Crosshairs & registration ticks */}
      <line x1="125" y1="42" x2="125" y2="52" stroke="#9270E8" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="125" y1="120" x2="125" y2="130" stroke="#9270E8" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="81" y1="86" x2="91" y2="86" stroke="#9270E8" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="159" y1="86" x2="169" y2="86" stroke="#9270E8" strokeWidth="2.5" strokeLinecap="round" />

      {/* Dial needle */}
      <path
        d="M125 86L104 67"
        stroke="#172554"
        className="dark:stroke-[#DDF2FA]"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M125 86L146 86"
        stroke="#9270E8"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="125" cy="86" r="5.5" fill="#9270E8" />
      <circle cx="125" cy="86" r="2.2" fill="#FFFFFF" />

      {/* Seated Designer Character at Laptop */}
      {/* Legs / trousers in baby-blue & deep navy */}
      <path
        d="M158 134C178 130 198 132 216 141L234 148L227 152H165C153 152 149 140 158 134Z"
        fill="#8DD4EB"
      />
      <path
        d="M229 144L244 152H223L229 144Z"
        fill="#172554"
        className="dark:fill-[#A78BFA]"
      />
      <path
        d="M180 144L198 152H177L180 144Z"
        fill="#172554"
        className="dark:fill-[#8DD4EB]"
      />

      {/* Torso in purple */}
      <path
        d="M156 101C156 91 166 86 175 91C182 95 186 112 184 129L157 135C151 124 152 110 156 101Z"
        fill="#9270E8"
      />

      {/* Head & friendly hair */}
      <circle cx="171" cy="74" r="9.5" fill="#F6D5C4" />
      <path
        d="M161 73C161 65 167 61 174 62C180 63 182 68 180 73C177 69 171 69 167 74C165 78 162 81 159 83C158 79 159 76 161 73Z"
        fill="#172554"
        className="dark:fill-[#091224]"
      />

      {/* Arm reaching to laptop */}
      <path
        d="M172 104C179 112 188 117 202 118"
        stroke="#A78BFA"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <circle cx="204" cy="118" r="3.5" fill="#F6D5C4" />

      {/* Laptop on knees */}
      <path
        d="M196 121H226L234 94H229L222 117H196V121Z"
        fill="#172554"
        className="dark:fill-[#DDF2FA]"
      />
      <rect x="195" y="119" width="28" height="3.5" rx="1.75" fill="#9270E8" />
    </svg>
  );
};

export const SideStudioIllustration: React.FC<{ className?: string }> = ({
  className = '',
}) => {
  return (
    <svg
      viewBox="0 0 280 205"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Floating prepress guide cards in background */}
      <rect
        x="12"
        y="46"
        width="54"
        height="72"
        rx="10"
        transform="rotate(-8 12 46)"
        fill="#FFFFFF"
        className="dark:fill-[#1F335A]"
        opacity="0.92"
      />
      <rect
        x="22"
        y="58"
        width="34"
        height="6"
        rx="3"
        transform="rotate(-8 22 58)"
        fill="#9270E8"
      />
      <rect
        x="24"
        y="71"
        width="24"
        height="4"
        rx="2"
        transform="rotate(-8 24 71)"
        fill="#8DD4EB"
      />
      <rect
        x="26"
        y="80"
        width="30"
        height="22"
        rx="5"
        transform="rotate(-8 26 80)"
        fill="#EAE1FF"
        className="dark:fill-[#2D285E]"
      />

      {/* Oversized Circular Gauge / Press Wheel */}
      <rect x="86" y="42" width="18" height="10" rx="3" fill="#9270E8" />
      <rect x="80" y="37" width="30" height="7" rx="3.5" fill="#172554" className="dark:fill-[#8DD4EB]" />
      <circle
        cx="95"
        cy="121"
        r="68"
        fill="#FFFFFF"
        className="dark:fill-[#1D2F52]"
        stroke="#8DD4EB"
        strokeWidth="7"
      />
      <circle
        cx="95"
        cy="121"
        r="54"
        fill="#EAE1FF"
        className="dark:fill-[#282658]"
      />
      <path
        d="M95 67A54 54 0 0 1 149 121H95V67Z"
        fill="#DDF2FA"
        className="dark:fill-[#24436D]"
      />
      <path
        d="M95 121L75 103"
        stroke="#9270E8"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M95 121L120 121"
        stroke="#172554"
        className="dark:stroke-[#FFFFFF]"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="95" cy="121" r="6" fill="#9270E8" />

      {/* Ground base */}
      <ellipse
        cx="148"
        cy="191"
        rx="110"
        ry="7"
        fill="#8DD4EB"
        className="dark:fill-[#0B152A]"
        opacity="0.45"
      />

      {/* Active Studio Creator beside the dial */}
      {/* Back leg */}
      <path
        d="M174 125L204 146L194 176L186 173L192 149L165 134Z"
        fill="#FFFFFF"
        className="dark:fill-[#DDF2FA]"
      />
      {/* Front leg */}
      <path
        d="M161 124L153 162L141 186L133 182L143 156L149 121Z"
        fill="#FFFFFF"
        className="dark:fill-[#BDE8F5]"
      />
      {/* Shoes */}
      <ellipse cx="136" cy="187" rx="8" ry="4" fill="#9270E8" />
      <ellipse cx="192" cy="178" rx="8" ry="4" fill="#172554" className="dark:fill-[#A78BFA]" />

      {/* Torso jacket in vibrant purple */}
      <path
        d="M148 75C148 64 166 61 174 71L183 116C184 123 176 128 167 128H154C147 128 144 120 146 112L148 75Z"
        fill="#9270E8"
      />
      {/* Inner collar */}
      <path d="M158 67L166 75L169 65Z" fill="#EAE1FF" />

      {/* Left arm gesturing */}
      <path
        d="M148 76L122 86L114 78"
        stroke="#A78BFA"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right arm holding layout sheet */}
      <path
        d="M174 78L201 94L215 84"
        stroke="#A78BFA"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Layout Sheet held */}
      <rect
        x="212"
        y="62"
        width="32"
        height="40"
        rx="6"
        transform="rotate(14 212 62)"
        fill="#FFFFFF"
        className="dark:fill-[#1F335A]"
        stroke="#9270E8"
        strokeWidth="2"
      />
      <line x1="216" y1="74" x2="233" y2="78" stroke="#8DD4EB" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="214" y1="82" x2="229" y2="86" stroke="#9270E8" strokeWidth="2.5" strokeLinecap="round" />

      {/* Head & Hair */}
      <circle cx="158" cy="52" r="10.5" fill="#F6D5C4" />
      <path
        d="M149 48C149 41 156 37 163 40C169 42 170 49 167 53C163 49 156 49 149 52Z"
        fill="#172554"
        className="dark:fill-[#081022]"
      />

      {/* Accent small plant on bottom-right */}
      <path d="M242 176C239 165 242 155 246 150C248 160 247 168 245 176Z" fill="#9270E8" />
      <path d="M246 176C250 165 256 158 261 155C259 166 254 172 248 176Z" fill="#8DD4EB" />
      <rect x="236" y="174" width="18" height="15" rx="4" fill="#FFFFFF" className="dark:fill-[#1F335A]" stroke="#9270E8" strokeWidth="1.6" />

      {/* Geometric subtle studio marks */}
      <circle cx="58" cy="30" r="4" fill="#9270E8" opacity="0.6" />
      <circle cx="212" cy="34" r="5" fill="#FFFFFF" className="dark:fill-[#8DD4EB]" opacity="0.7" />
    </svg>
  );
};
