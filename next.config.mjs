// Antetele de securitate ale site-ului public. Adminul are propriile antete, mai stricte,
// în proxy.ts.
const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      missing: [{ type: "host", value: "admin\\..*" }],
      headers: Object.entries(SECURITY_HEADERS).map(([key, value]) => ({ key, value })),
    },
  ],
  // Lint-ul rulează separat (`pnpm lint`, și în CI). Erorile TypeScript opresc
  // build-ul, ca să nu ajungă cod stricat în producție.
  images: {
    // Fără optimizarea Vercel: pozele Sanity sunt redimensionate de CDN-ul Sanity,
    // restul se servesc direct (vezi lib/image-loader.ts).
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",
    qualities: [75, 80, 85, 90, 95],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
};

export default nextConfig;
