import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    serverActions: {
      // La foto llega ya reducida por el navegador (≤ 3 MB). Vercel corta
      // cualquier petición por encima de 4.5 MB.
      bodySizeLimit: "4mb",
    },
  },
};

export default nextConfig;
