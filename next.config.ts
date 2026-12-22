import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    // Keep the free book's PDF out of search, so people find the signup page instead.
    return [{ source: "/free-book/:file*.pdf", headers: [{ key: "X-Robots-Tag", value: "noindex" }] }];
  },
};

export default nextConfig;
