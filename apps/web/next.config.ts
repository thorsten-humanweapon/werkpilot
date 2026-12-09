import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  transpilePackages: ["@werkpilot/shared", "@werkpilot/ui-tokens"],
  // react-pdf ships its own font/layout engine and must run as a plain Node module.
  serverExternalPackages: ["@react-pdf/renderer"],
  // Uploads go through server actions and the public request route: max. 3 files × 20 MB (SPEC W5).
  // The middleware sees the same bodies, so its limit (default 10 MB) is raised as well.
  experimental: {
    serverActions: { bodySizeLimit: "61mb" },
    middlewareClientMaxBodySize: "61mb",
  },
};

export default withNextIntl(nextConfig);
