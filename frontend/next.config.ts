import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    // On Vercel (or vercel dev), top-level vercel.json rewrites handle /api/*.
    // For standalone `npm run dev` on port 3000, proxy /api/* to the local backend on port 8000.
    if (!process.env.VERCEL && process.env.NODE_ENV === "development") {
      return [
        {
          source: "/api/:path*",
          destination: "http://127.0.0.1:8000/api/:path*",
        },
      ];
    }
    return [];
  },
};

export default nextConfig;
