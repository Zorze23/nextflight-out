import type { NextConfig } from "next";

// GitHub Pages has no server, so that build is plain files under /nextflight-out.
const pages = process.env.NEXT_PUBLIC_NO_SERVER === "1";

const nextConfig: NextConfig = {
  ...(pages ? { output: "export", basePath: "/nextflight-out" } : {
    async headers() {
      return [{
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      }];
    },
  }),
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
