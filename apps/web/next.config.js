/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@repo/types"],
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "@radix-ui/react-select",
      "framer-motion",
      "recharts",
    ],
  },
  async redirects() {
    // The transactions pages were removed; old bookmarks land on the dashboard.
    return [
      {
        source: "/transactions/:path*",
        destination: "/dashboard",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
