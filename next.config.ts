import type { NextConfig } from "next";
const config: NextConfig = {
  // Keep the synthetic integration server separate from normal dev/build output.
  distDir: process.env.LOCAL_PERMISSIONS_TEST === "true" ? ".next/permissions-test" : ".next",
  poweredByHeader: false,
  reactStrictMode: true,
  devIndicators: false,
  // The shared local preview uses 127.0.0.1 rather than Next's localhost origin.
  allowedDevOrigins: ["127.0.0.1", ...(process.env.LAN_PREVIEW_HOST ? [process.env.LAN_PREVIEW_HOST] : [])],
  async headers() {
    const noIndex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      ...[
        "/api/:path*",
        "/admin/:path*",
        "/account/:path*",
        "/partner/organizations",
        "/partner/programs",
        "/partner/team",
        "/partner/bookings/:path*",
        "/parent/basket",
        "/parent/bookings/:path*",
        "/parent/profile",
        "/parent/saved",
        "/login",
        "/signup",
        "/forgot-password",
        "/reset-password",
        "/access-denied",
        "/preview",
        "/track-booking",
      ].map((source) => ({ source, headers: noIndex })),
    ];
  },
};
export default config;
