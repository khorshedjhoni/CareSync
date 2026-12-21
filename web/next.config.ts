import type { NextConfig } from "next";

function getApiOrigin(): string {
  return (process.env.API_URL ?? "http://localhost:4000").replace(/\/+$/, "");
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${getApiOrigin()}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
