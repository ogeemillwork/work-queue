"use client";

import { CSSProperties, ReactNode } from "react";

// Adapted from React Bits Fade Content (plain fade, mount trigger) by David Haz.
// https://github.com/DavidHDev/react-bits — MIT + Commons Clause.
// Shop version is CSS-only: short fade and 6px rise, no GSAP.

export default function FadeIn({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const style = { "--fade-delay": `${delay}ms` } as CSSProperties;
  return (
    <div className={`fade-in ${className}`} style={style}>
      {children}
    </div>
  );
}
