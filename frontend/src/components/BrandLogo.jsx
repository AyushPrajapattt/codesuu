import { useId } from "react";

const BRAND_TONES = {
  light: {
    wordmark: "#f6fbff",
    tagline: "rgba(205, 224, 238, 0.72)",
  },
  dark: {
    wordmark: "#17385d",
    tagline: "rgba(23, 56, 93, 0.62)",
  },
};

export function LogoMark({ size = 36, className = "", title = "codesuu logo" }) {
  const ids = useId().replace(/:/g, "");
  const shellGradient = `${ids}-shell`;
  const ribbonGradient = `${ids}-ribbon`;
  const codeGradient = `${ids}-code`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={shellGradient} x1="28" y1="50" x2="218" y2="214" gradientUnits="userSpaceOnUse">
          <stop stopColor="#193e74" />
          <stop offset="0.45" stopColor="#1f6d85" />
          <stop offset="1" stopColor="#44c49f" />
        </linearGradient>
        <linearGradient id={ribbonGradient} x1="111" y1="214" x2="250" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#20437a" />
          <stop offset="0.38" stopColor="#2aa08c" />
          <stop offset="1" stopColor="#58cb8a" />
        </linearGradient>
        <linearGradient id={codeGradient} x1="72" y1="92" x2="186" y2="152" gradientUnits="userSpaceOnUse">
          <stop stopColor="#48c39f" />
          <stop offset="1" stopColor="#203f76" />
        </linearGradient>
      </defs>

      <path
        d="M104 40C72 40 43 58 29 89C15 120 19 157 39 183C59 208 91 220 124 214C135 212 145 208 155 202"
        stroke={`url(#${shellGradient})`}
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M40 183C69 165 99 166 124 184C137 193 148 204 162 214"
        stroke={`url(#${shellGradient})`}
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.94"
      />
      <path
        d="M165 40C194 40 219 57 228 84C237 111 230 139 210 159C193 176 171 185 147 184"
        stroke={`url(#${shellGradient})`}
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.96"
      />
      <path
        d="M118 214L146 112C154 79 173 54 202 45C223 39 241 43 252 53C262 62 262 76 251 88"
        stroke={`url(#${ribbonGradient})`}
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M230 83L252 84L252 62" fill={`url(#${ribbonGradient})`} />
      <path
        d="M96 96L70 123L96 150"
        stroke={`url(#${codeGradient})`}
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M160 96L186 123L160 150"
        stroke={`url(#${codeGradient})`}
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandLogo({
  size = 36,
  tone = "light",
  showTagline = true,
  className = "",
  taglineClassName = "",
}) {
  const colors = BRAND_TONES[tone] || BRAND_TONES.light;
  const wordmarkSize = Math.max(16, Math.round(size * 0.52));
  const taglineSize = Math.max(7, Math.round(size * 0.2));
  const gap = Math.max(10, Math.round(size * 0.26));

  return (
    <div className={className} style={{ display: "flex", alignItems: "center", gap, minWidth: 0 }}>
      <LogoMark size={size} />
      <div style={{ display: "flex", flexDirection: "column", lineHeight: 1, minWidth: 0 }}>
        <span
          style={{
            color: colors.wordmark,
            fontSize: `${wordmarkSize}px`,
            fontWeight: 800,
            letterSpacing: "-0.07em",
            fontFamily: "var(--font-sans)",
            whiteSpace: "nowrap",
          }}
        >
          codesuu
        </span>
        {showTagline && (
          <span
            className={taglineClassName}
            style={{
              color: colors.tagline,
              fontSize: `${taglineSize}px`,
              fontWeight: 700,
              letterSpacing: "0.24em",
              marginTop: Math.max(2, Math.round(size * 0.08)),
              fontFamily: "var(--font-sans)",
              whiteSpace: "nowrap",
            }}
          >
            REAL-TIME CODE COLLABORATION
          </span>
        )}
      </div>
    </div>
  );
}

export default BrandLogo;