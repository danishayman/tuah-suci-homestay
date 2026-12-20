import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the PDF library out of the server bundle; Node loads it from node_modules at run time.
  serverExternalPackages: ["@react-pdf/renderer"],
  async headers() {
    return ["/booking/status", "/booking/receipt", "/api/booking-status", "/api/receipt-pdf"].map((source) => ({
      source,
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "private, no-store" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    }));
  },
};

export default nextConfig;
