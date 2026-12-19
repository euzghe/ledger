import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Geliştirme modundaki "N" göstergesini gizle (ekran görüntüleri için)
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
