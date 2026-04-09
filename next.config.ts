import path from "node:path"
import { fileURLToPath } from "node:url"
import type { NextConfig } from "next"

/** App directory (this file lives here). Fixes monorepo lockfile picking parent root so `images` config applies in dev. */
const appDir = path.dirname(fileURLToPath(import.meta.url))

const nextConfig: NextConfig = {
  turbopack: {
    root: appDir,
  },
  serverExternalPackages: ["ws"],
  poweredByHeader: false,
  compress: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos", pathname: "/**" },
      { protocol: "https", hostname: "res.cloudinary.com", pathname: "/**" },
      { protocol: "https", hostname: "imagedelivery.net", pathname: "/**" },
      { protocol: "https", hostname: "firebasestorage.googleapis.com", pathname: "/**" },
      { protocol: "https", hostname: "lh3.googleusercontent.com", pathname: "/**" },
    ],
  },
  reactStrictMode: true,
  async redirects() {
    return [
      {
        source: "/watch/:id",
        destination: "/video/:id",
        permanent: false,
      },
      { source: "/battle", destination: "/coming-soon", permanent: false },
      { source: "/battle/:path*", destination: "/coming-soon", permanent: false },
      { source: "/battles", destination: "/coming-soon", permanent: false },
      { source: "/competitions", destination: "/coming-soon", permanent: false },
      { source: "/arena", destination: "/coming-soon", permanent: false },
      { source: "/arena/:path*", destination: "/coming-soon", permanent: false },
      { source: "/teams/competitions", destination: "/coming-soon", permanent: false },
      { source: "/teams/competitions/:path*", destination: "/coming-soon", permanent: false },
      { source: "/teams", destination: "/", permanent: false },
      { source: "/teams/:path*", destination: "/", permanent: false },
      { source: "/team/:path*", destination: "/", permanent: false },
    ]
  },
  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-XSS-Protection", value: "1; mode=block" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(self), microphone=(self), geolocation=()",
      },
      {
        key: "Content-Security-Policy",
        value: [
          "default-src 'self'",
          "base-uri 'self'",
          "frame-ancestors 'none'",
          "img-src 'self' data: blob: https:",
          "media-src 'self' blob: https:",
          "connect-src 'self' ws: wss: https:",
          "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
          "style-src 'self' 'unsafe-inline'",
          "font-src 'self' data:",
        ].join("; "),
      },
    ] as const

    const hsts = {
      key: "Strict-Transport-Security",
      value: "max-age=31536000; includeSubDomains; preload",
    } as const

    return [
      {
        source: "/:path*",
        headers:
          process.env.NODE_ENV === "production"
            ? [...securityHeaders, hsts]
            : [...securityHeaders],
      },
    ]
  },
}

export default nextConfig
