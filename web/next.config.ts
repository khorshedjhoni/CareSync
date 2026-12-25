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
  async redirects() {
    return [
      {
        source: "/doctors",
        destination: "/find-specialists",
        permanent: false,
      },
      {
        source: "/how-it-works",
        destination: "/#how-it-works",
        permanent: false,
      },
      {
        source: "/departments",
        destination: "/clinics",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
