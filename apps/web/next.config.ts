import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  transpilePackages: ["@werkpilot/shared", "@werkpilot/ui-tokens"],
  // react-pdf ships its own font/layout engine and must run as a plain Node module.
  serverExternalPackages: ["@react-pdf/renderer"],
  // Asset images and floor plans are uploaded through server actions (max 20 MB, SPEC W5).
  experimental: { serverActions: { bodySizeLimit: "21mb" } },
};

export default withNextIntl(nextConfig);
