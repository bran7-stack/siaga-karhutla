import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Root workspace tetap di folder frontend meskipun ada package-lock lain
  // di root repo (mis. Supabase CLI).
  outputFileTracingRoot: path.resolve(__dirname),
};

export default nextConfig;
