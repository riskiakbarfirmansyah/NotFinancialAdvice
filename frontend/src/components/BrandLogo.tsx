import React from "react";

interface BrandMarkProps {
  className?: string;
}

/**
 * Refined vector ledger + rising bar chart + upward swoosh arrow mark
 * modeled after the Not Financial Advice brand logo reference.
 */
export function BrandMark({ className = "w-10 h-10" }: BrandMarkProps) {
  const uid = React.useId().replace(/:/g, "");
  const frameGrad = `nfa-frame-${uid}`;
  const barGrad = `nfa-bar-${uid}`;
  const arrowGrad = `nfa-arrow-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={frameGrad} x1="10" y1="6" x2="46" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1d7bf6" />
          <stop offset="100%" stopColor="#0a47b8" />
        </linearGradient>
        <linearGradient id={barGrad} x1="18" y1="24" x2="44" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2ea0ff" />
          <stop offset="55%" stopColor="#1d7bf6" />
          <stop offset="100%" stopColor="#0a45b0" />
        </linearGradient>
        <linearGradient id={arrowGrad} x1="6" y1="50" x2="58" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e88ff" />
          <stop offset="55%" stopColor="#1161db" />
          <stop offset="100%" stopColor="#08388f" />
        </linearGradient>
      </defs>

      {/* Rounded Ledger Frame */}
      <rect
        x="9"
        y="5"
        width="38"
        height="50"
        rx="9"
        className="fill-white dark:fill-[#0f172a]"
        stroke={`url(#${frameGrad})`}
        strokeWidth="4.5"
      />

      {/* Top 3 Ledger Lines */}
      <rect x="16" y="13" width="22" height="3.6" rx="1.8" fill="#6fb6ff" />
      <rect x="16" y="19.5" width="16" height="3.6" rx="1.8" fill="#6fb6ff" />
      <rect x="16" y="26" width="10" height="3.6" rx="1.8" fill="#6fb6ff" />

      {/* 3 Ascending Chart Bars */}
      <rect x="15" y="39" width="7" height="13" rx="2.2" fill="#2aa2ff" />
      <rect x="24.5" y="33" width="7" height="19" rx="2.2" fill={`url(#${barGrad})`} />
      <rect x="34" y="26" width="7.5" height="26" rx="2.2" fill={`url(#${barGrad})`} />

      {/* White gap so the swoosh reads in front of frame and bars */}
      <path
        d="M4 45C9 57 31 54 49.5 23"
        className="stroke-white dark:stroke-[#0f172a]"
        strokeWidth="9"
        strokeLinecap="round"
      />

      {/* Rising Swoosh */}
      <path
        d="M4 45C9 57 31 54 49.5 23"
        stroke={`url(#${arrowGrad})`}
        strokeWidth="5"
        strokeLinecap="round"
      />

      {/* Arrowhead */}
      <path
        d="M56.5 11.5L44 20L54.5 27.5Z"
        fill={`url(#${arrowGrad})`}
        stroke={`url(#${arrowGrad})`}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface BrandLogoProps {
  iconOnly?: boolean;
  size?: "sm" | "md" | "lg";
  forceLightText?: boolean;
  className?: string;
}

export default function BrandLogo({
  iconOnly = false,
  size = "md",
  forceLightText = false,
  className = "",
}: BrandLogoProps) {
  const sizeMap = {
    sm: {
      mark: "w-9 h-9",
      text: "text-[11px] leading-[0.96]",
      gap: "gap-2",
    },
    md: {
      mark: "w-10 h-10",
      text: "text-[12.5px] leading-[0.96]",
      gap: "gap-2.5",
    },
    lg: {
      mark: "w-11 h-11",
      text: "text-[14px] leading-[0.96]",
      gap: "gap-2.5",
    },
  }[size];

  const primaryInk = forceLightText
    ? "text-[#08255e]"
    : "text-[#08255e] dark:text-white";

  return (
    <span className={`inline-flex items-center ${sizeMap.gap} select-none ${className}`}>
      <BrandMark className={sizeMap.mark} />
      {!iconOnly && (
        <span className={`flex flex-col font-extrabold tracking-[-0.03em] ${sizeMap.text}`}>
          <span className={primaryInk}>Not</span>
          <span className="text-[#0f75f4] dark:text-[#3894ff]">Financial</span>
          <span className={primaryInk}>Advice</span>
        </span>
      )}
    </span>
  );
}
