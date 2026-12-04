import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api", "/book/preview", "/gift-series.html", "/punch-list.html"],
    },
    sitemap: "https://robertcastellino.com/sitemap.xml",
  };
}
