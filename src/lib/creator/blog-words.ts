import { studio } from "@/studio.config";

// What the studio calls one blog entry and several, in the owner's words.
// Defaults keep "blog post"; a site can say "blog" / "blogs" instead.
export const BLOG_ONE = studio.brand.blog.one ?? "blog post";
export const BLOG_MANY = studio.brand.blog.many ?? "blog posts";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const BlogOne = cap(BLOG_ONE);
export const BlogMany = cap(BLOG_MANY);
