import QRCode from "qrcode";

/** In-app SVG QR (no external API). */
export async function qrSvg(text: string, size = 196): Promise<string> {
  return QRCode.toString(text, {
    type: "svg",
    width: size,
    margin: 1,
    color: { dark: "#111820", light: "#ffffff" },
    errorCorrectionLevel: "M",
  });
}

export function stationPath(jobId: string, roomId: string): string {
  return `/station/${encodeURIComponent(jobId)}/${encodeURIComponent(roomId)}`;
}

export function travelerPath(jobId: string, roomId: string): string {
  return `/traveler/${encodeURIComponent(jobId)}/${encodeURIComponent(roomId)}`;
}

export function absoluteUrl(path: string): string {
  if (typeof window === "undefined") return path;
  return `${window.location.origin}${path}`;
}
