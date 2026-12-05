import type { MetadataRoute } from "next";

/**
 * Crawler policy: the app pages are public, but nothing under /api, /oauth or /.well-known is for
 * indexing (those paths answer JSON, redirect, or carry keys in the query string, and a crawler that
 * indexes a ?key= URL publishes that key).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/oauth/", "/.well-known/", "/sign-in"] }],
  };
}
