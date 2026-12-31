"use client";

import { useEffect, useRef, useState } from "react";

// Adapted from React Bits CountUp (count mode) by David Haz.
// https://github.com/DavidHDev/react-bits — MIT + Commons Clause.
// Shop version uses requestAnimationFrame only, with no extra animation library.

function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export default function CountUp({
  to,
  duration = 0.7,
  className = "",
}: {
  to: number;
  duration?: number;
  className?: string;
}) {
  const [value, setValue] = useState(to);
  const fromRef = useRef(0);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || duration <= 0) {
      setValue(to);
      fromRef.current = to;
      return;
    }
    const from = fromRef.current;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / (duration * 1000));
      setValue(Math.round(from + (to - from) * easeOut(t)));
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else fromRef.current = to;
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, [to, duration]);

  return (
    <span className={`tabular-nums ${className}`} aria-label={String(to)}>
      {value}
    </span>
  );
}
