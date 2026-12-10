"use client";

import type { ImageLoaderProps } from "next/image";

// Imaginile nu mai trec prin optimizarea Vercel (limitele lunare ale planului gratuit).
// Pozele din Sanity sunt redimensionate de CDN-ul Sanity, cele de pe blog (Zenblog nu le
// redimensionează) de wsrv.nl, un proxy gratuit de imagini; fișierele din `public/` sunt
// deja micșorate și se servesc așa cum sunt.
export default function imageLoader({ src, width, quality }: ImageLoaderProps) {
  const q = quality ?? 75;
  if (src.startsWith("https://cdn.sanity.io/")) {
    return `${src}?w=${width}&q=${q}&auto=format&fit=max`;
  }
  if (src.startsWith("https://images.zenblog.com/")) {
    return `https://wsrv.nl/?url=${encodeURIComponent(src)}&w=${width}&q=${q}&output=webp`;
  }
  return src;
}
