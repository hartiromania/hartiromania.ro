"use client";

import type { ImageLoaderProps } from "next/image";

// Imaginile nu mai trec prin optimizarea Vercel (limitele lunare ale planului gratuit).
// Pozele din Sanity sunt redimensionate și convertite de CDN-ul Sanity; restul (fișierele
// din `public/`, deja micșorate, și copertele de pe blog) se servesc așa cum sunt.
export default function imageLoader({ src, width, quality }: ImageLoaderProps) {
  if (src.startsWith("https://cdn.sanity.io/")) {
    return `${src}?w=${width}&q=${quality ?? 75}&auto=format&fit=max`;
  }
  return src;
}
