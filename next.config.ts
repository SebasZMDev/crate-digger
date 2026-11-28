import type { NextConfig } from "next";

// Las pruebas e2e levantan su propio `next dev` (puerto 3101) junto al del usuario (3001).
// Next no permite dos `next dev` con la misma carpeta de compilación, así que el de pruebas usa otra.
const nextConfig: NextConfig = { distDir: process.env.LISTAS_DIST_DIR || ".next" };

export default nextConfig;
