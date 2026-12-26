// Writes sitemap.xml: the standing pages plus one URL per question and
// one per coding task, using the same slugs the Pages Functions resolve.
//   node scripts/sitemap.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { slug } from "../functions/_lib/page.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const SITE = "https://react-interview-prep.pages.dev";
const LASTMOD = "2026-12-24";

const questions = JSON.parse(readFileSync(root + "data/questions.json", "utf8")).questions;
const coding = JSON.parse(readFileSync(root + "data/coding.json", "utf8")).items;

const pages = [
  { loc: "/", priority: "1.0", changefreq: "weekly" },
  { loc: "/questions/", priority: "0.9", changefreq: "weekly" },
  { loc: "/blog/", priority: "0.7", changefreq: "weekly" },
  { loc: "/blog/debounce/", priority: "0.7", changefreq: "monthly" },
  { loc: "/blog/throttle/", priority: "0.7", changefreq: "monthly" },
  { loc: "/playground/", priority: "0.5", changefreq: "monthly" },
  { loc: "/whiteboard/", priority: "0.5", changefreq: "monthly" },
];

const entries = [
  ...pages,
  ...questions.map((q) => ({ loc: `/q/${q.n}-${slug(q.q)}/`, priority: "0.6", changefreq: "monthly" })),
  ...coding.map((c) => ({ loc: `/task/${c.n}-${slug(c.title)}/`, priority: "0.6", changefreq: "monthly" })),
];

const xml =
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  entries
    .map(
      (e) =>
        `  <url>\n    <loc>${SITE}${e.loc}</loc>\n    <lastmod>${LASTMOD}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
    )
    .join("\n") +
  "\n</urlset>\n";

writeFileSync(root + "sitemap.xml", xml);
console.log(JSON.stringify({ urls: entries.length, questions: questions.length, coding: coding.length, bytes: xml.length }, null, 2));
