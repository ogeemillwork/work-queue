"use client";

import { useEffect, useState } from "react";
import { qrSvg } from "@/lib/qr";

export default function QrCode({ value, size = 196 }: { value: string; size?: number }) {
  const [svg, setSvg] = useState("");

  useEffect(() => {
    let cancelled = false;
    qrSvg(value, size)
      .then((markup) => {
        if (!cancelled) setSvg(markup);
      })
      .catch(() => {
        if (!cancelled) setSvg("");
      });
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!svg) {
    return (
      <div
        className="flex items-center justify-center rounded-lg bg-white text-[12px] text-[#333]"
        style={{ width: size, height: size }}
      >
        QR
      </div>
    );
  }
  return <div className="overflow-hidden rounded-lg bg-white p-1" dangerouslySetInnerHTML={{ __html: svg }} />;
}
