import type { NextConfig } from "next";

// Sent with every page and file. Pages that need something stricter add it below or in proxy.ts.
const securityHeaders = [
  // Other websites cannot show these pages inside their own.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Keep the PDF library out of the server bundle; Node loads it from node_modules at run time.
  serverExternalPackages: ["@react-pdf/renderer"],
  async headers() {
    const privatePages = ["/booking/status", "/booking/receipt", "/api/booking-status", "/api/receipt-pdf"].map((source) => ({
      source,
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "private, no-store" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    }));
    // When two entries set the same header, the later one wins, so the private pages come last.
    return [{ source: "/(.*)", headers: securityHeaders }, ...privatePages];
  },
};

export default nextConfig;
