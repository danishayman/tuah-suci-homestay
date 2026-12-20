import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the PDF library out of the server bundle; Node loads it from node_modules at run time.
  serverExternalPackages: ["@react-pdf/renderer"],
};

export default nextConfig;
