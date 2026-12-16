import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ensure generated JSON index is traced into serverless functions on Vercel
  outputFileTracingIncludes: {
    "/**": ["./src/generated/**/*"],
  },
  // Exclude raw internal documents from public serverless bundle tracing when not needed
  outputFileTracingExcludes: {
    "/**": ["./knowledge-base/internal/**/*"],
  },
  serverExternalPackages: ["pdf-parse", "mammoth", "exceljs"],
};

export default nextConfig;
