/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  // Render <title> and <meta> tags in the document head for every visitor (not streamed into the body).
  htmlLimitedBots: /.*/,
};

export default nextConfig;
