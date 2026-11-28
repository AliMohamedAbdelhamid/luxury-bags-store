import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  images: {
    // Media delivery and transformations are handled by ImageKit rather than paid Cloudflare Images.
    unoptimized: true,
  },
};

export default nextConfig;
