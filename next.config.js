/** @type {import('next').NextConfig} */
const path = require('path');
const runtimeCaching = require('next-pwa/cache');

const resolvePath = (...paths) => path.resolve(path.join(__dirname, ...paths));

const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const withPWA = require('next-pwa')({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,
  skipWaiting: true,
  runtimeCaching: [
    // Vercel BotID's challenge must always come fresh from the network; a cached copy would
    // make real visitors look like bots.
    { urlPattern: /\/149e9513-01fa-4fb0-aad4-566afd725d1b\//, handler: 'NetworkOnly' },
    ...runtimeCaching,
  ],
  buildExcludes: [/middleware-manifest.json$/],
});

const nextConfig = {
  // Allows building into a separate dir (e.g. NEXT_DIST_DIR=.next-build) so a
  // production build can run while `next dev` holds locks on .next
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: false,
  serverExternalPackages: ["mongoose"],
  experimental: {
    scrollRestoration: true,
  },
  async redirects() {
    return [
      { source: '/ai-legal-workspace', destination: '/legal-saas', permanent: true },
      { source: '/ai-legal', destination: '/legal-saas', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=65540 ; includeSubDomains',
          },
        ],
      },
    ];
  },
  images: {
      // Default list ends at 3840w, which full-width (sizes="100vw") images request on
      // 2x screens — an upscale of our ≤3k-wide photos that the optimizer is very slow
      // to produce, leaving the scene blank meanwhile. 2560w is plenty sharp.
      deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 2560],
      remotePatterns: [
          { hostname: 'res.cloudinary.com', protocol: 'https', port: '' }
      ]
  },
  // `next dev` uses Turbopack by default as of Next.js 16. This mirrors the
  // webpack `resolve.fallback` below so Node-only builtins still don't leak
  // into client bundles in dev. Production builds still run on webpack (see
  // the `build` script's `--webpack` flag) because next-pwa only hooks webpack.
  turbopack: {
    resolveAlias: {
      fs: { browser: './scripts/empty-module.js' },
      net: { browser: './scripts/empty-module.js' },
      tls: { browser: './scripts/empty-module.js' },
    },
  },
};

nextConfig.webpack = (config, { webpack }) => {
  config.resolve.fallback = { fs: false, net: false, tls: false };
  // config.externals.push('lokijs', 'encoding');

  return config;
};

module.exports = () => {
  const plugins = [withPWA, withBundleAnalyzer];
  return plugins.reduce((acc, next) => next(acc), nextConfig);
};
