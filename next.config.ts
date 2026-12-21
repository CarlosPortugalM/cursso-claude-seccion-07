import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Permite abrir el servidor de desarrollo desde otra computadora de la red.
  // Sin esto, Next bloquea la conexión de desarrollo (/_next/hmr) y React no hidrata.
  allowedDevOrigins: ["100.71.141.35", "192.168.100.246"],
  experimental: {
    agentFeedback: true,
  },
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
