const siteOrigin = "https://theoremos.huggingmath.com";
const pages = [
  "/", "/archive", "/initiative", "/feedback", "/privacy",
  "/en/", "/en/archive", "/en/initiative", "/en/feedback", "/en/privacy",
];

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...pages.map((path) => `<url><loc>${siteOrigin}${path}</loc></url>`),
  "</urlset>",
  "",
].join("\n");

const robots = [
  "User-agent: *",
  "Allow: /",
  "Disallow: /accepted/",
  "Disallow: /in-progress/",
  "Disallow: /submitted/",
  "",
  `Sitemap: ${siteOrigin}/sitemap.xml`,
  "",
].join("\n");

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === "theoremos.top" || url.hostname === "www.theoremos.top" ||
        url.hostname.endsWith(".workers.dev")) {
      return Response.redirect(siteOrigin + url.pathname + url.search, 308);
    }
    if (url.pathname === "/robots.txt") {
      return new Response(robots, {
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
      });
    }
    if (url.pathname === "/sitemap.xml") {
      return new Response(sitemap, {
        headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
      });
    }
    return env.ASSETS.fetch(request);
  },
};
