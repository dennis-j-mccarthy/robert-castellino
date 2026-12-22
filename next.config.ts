import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The gallery rows in the database ask for this picture with a hyphen its
  // file name doesn't have. The library uses the real name, so serve both.
  async rewrites() {
    return [
      {
        source: "/assets/collections/limited-edition-posters/lep-19road-less-traveled-24x36.jpg",
        destination: "/assets/collections/limited-edition-posters/lep-19road-less-traveled24x36.jpg",
      },
    ];
  },
};

export default nextConfig;
