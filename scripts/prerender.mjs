// Generates the static HTML for /questions/ so the 153 questions and the 40
// coding tasks exist in the served HTML, not only after app.js runs.
//
//   node scripts/prerender.mjs http://127.0.0.1:8123
//
// It loads the real page in headless Chrome, expands every batch, and writes
// the rendered markup back into questions/index.html between the
// <!--prerender:...--> markers. app.js still re-renders on top at runtime.
import puppeteer from "puppeteer-core";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const base = process.argv[2] || "http://127.0.0.1:8123";
const file = fileURLToPath(new URL("../questions/index.html", import.meta.url));
const BATCH = 18; // app.js renders this many rows before "Show more"
const ANSWER_LIMIT = 300; // chars of each answer kept in the FAQ schema

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000 });
await page.evaluateOnNewDocument(() => {
  try {
    localStorage.clear();
  } catch {}
});

const count = () => page.$$eval("#main .item", (els) => els.length);

async function expand() {
  for (let i = 0; i < 80; i += 1) {
    const before = await count();
    const clicked = await page.evaluate(() => {
      const more = document.getElementById("more");
      if (!more) return false;
      more.click();
      return true;
    });
    if (!clicked) return before;
    await new Promise((r) => setTimeout(r, 150));
    if ((await count()) === before) return before;
  }
  return count();
}

// Questions view
await page.goto(base + "/questions/", { waitUntil: "networkidle2" });
await page.waitForSelector("#main .item", { timeout: 30000 });
const expandedQuestions = await expand();

// FAQ text has to be read while every answer is still in the DOM.
const faq = await page.$$eval("#main .item", (els) =>
  els.map((el) => ({
    q: (el.querySelector(".item-q")?.innerText || "").replace(/\s+/g, " ").trim(),
    a: (el.querySelector(".prose")?.innerText || "").replace(/\s+/g, " ").trim(),
  }))
);

// Keep the first client batch complete (that is what a reader sees); past it,
// keep the question text and drop the answer body so the page stays light.
await page.evaluate((batch) => {
  document.querySelectorAll("#main .item").forEach((el, i) => {
    if (i >= batch) el.querySelector(".answer")?.remove();
  });
}, BATCH);
const main = await page.$eval("#main", (el) => el.innerHTML);
const rail = await page.$eval("#rail", (el) => el.innerHTML);

// Coding view
await page.goto(base + "/questions/#/coding", { waitUntil: "networkidle2" });
await page.waitForSelector("#main .item", { timeout: 30000 });
const expandedCoding = await expand();
const codingTitle = await page.$eval("#main h1", (el) => el.innerText.trim()).catch(() => "Coding tasks");
await page.evaluate(() => {
  document.querySelectorAll("#main .item .answer").forEach((el) => el.remove());
});
const codingList = await page.$eval("#main .list", (el) => el.innerHTML);

await browser.close();

// Rows past the first client batch stay in the HTML but are hidden as soon as
// JS is available (html.js), so nothing flashes before app.js re-renders.
const mainMarked = main
  .split('<article class="item"')
  .map((chunk, i) => (i === 0 ? chunk : (i > BATCH ? '<article class="item" data-static-extra' : '<article class="item"') + chunk))
  .join("");

const codingBlock = `<h2>${codingTitle}</h2>
<p class="static-lede">${expandedCoding} tasks, ordered easy to hard, each with a solution and the follow-up an interviewer usually adds.</p>
<div class="list">${codingList}</div>`;

const cut = (text) => (text.length <= ANSWER_LIMIT ? text : text.slice(0, ANSWER_LIMIT).replace(/\s+\S*$/, "") + " …");

const jsonld = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq
    .filter((f) => f.q && f.a)
    .map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: cut(f.a) },
    })),
};
const jsonldTag = `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>`;

function fill(source, name, html) {
  const re = new RegExp(`(<!--prerender:${name}-->)([\\s\\S]*?)(<!--/prerender:${name}-->)`);
  if (!re.test(source)) throw new Error("marker not found: " + name);
  return source.replace(re, (_m, open, _old, close) => open + "\n" + html + "\n" + close);
}

let html = readFileSync(file, "utf8");
html = fill(html, "rail", rail);
html = fill(html, "main", mainMarked);
html = fill(html, "coding", codingBlock);
html = fill(html, "jsonld", jsonldTag);
writeFileSync(file, html);

console.log(
  JSON.stringify(
    {
      faqQuestions: jsonld.mainEntity.length,
      expandedQuestions,
      expandedCoding,
      jsonldBytes: jsonldTag.length,
      answerChars: faq.reduce((n, f) => n + f.a.length, 0),
      fileBytes: Buffer.byteLength(html),
    },
    null,
    2
  )
);
