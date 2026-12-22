import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  outputFileTracingIncludes: {
    "/*": [ "./src/templates/sms/**/*.txt", "./src/app/fonts/*.ttf", "./src/app/fonts/*.otf", "./public/assets/images/pdf-brand-logo.png" ],
  },
  deploymentId: process.env.DEPLOYMENT_VERSION,
  turbopack: {
    root: process.cwd(),
  },
  cacheComponents: true,
  allowedDevOrigins: ['100.104.165.110', 'localhost', '127.0.0.1', 'wittss-macbook-pro-2.tail0f543.ts.net', 'true-apes-follow.loca.lt', 'goldridr.local', 'goldridr.ngrok-free.app', 'f734-41-184-168-64.ngrok-free.app'],
  async headers() {
    return [
      {
        source: "/admin-sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};

export default nextConfig;
