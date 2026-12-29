# Interview Prep

A study site for a Middle React Developer interview: 153 theory questions with answers, 40 coding tasks with solutions, a Nix test section with the answers that were graded correct, a short guide to Redux, TanStack Query and Zustand, a playground that runs your code, a whiteboard for system design, and two written posts. Everything is searchable, filterable by difficulty, and organised by topic.

![Questions, dark theme](docs/screenshots/home-dark.png)

<p>
  <img alt="HTML" src="https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white">
  <img alt="CSS" src="https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black">
  <img alt="Cloudflare Pages" src="https://img.shields.io/badge/Cloudflare-Pages-F38020?logo=cloudflare&logoColor=white">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-9a6a12">
</p>

## Contents

- [What's inside](#whats-inside)
- [Features](#features)
- [Screenshots](#screenshots)
- [Stack](#stack)
- [Running locally](#running-locally)
- [Project structure](#project-structure)
- [Accounts and storage](#accounts-and-storage)
- [Content](#content)
- [Scripts](#scripts)
- [Deploying](#deploying)
- [License](#license)

## What's inside

| Section | Count | What it is |
| --- | --- | --- |
| Questions | 153 | Theory questions with an answer under each one, grouped into 13 topics |
| Coding | 40 | Tasks from a live round or a technical test, easy to hard, each with the solution and the follow-up they add |
| Guide | 1 | Redux, TanStack Query and Zustand: the mental model, the code for each, and the questions that come after |
| Nix test | 60 | The questions from a Nix "iOS Mobile testing Javascript" test, with the answer that was graded correct under each one |
| Blog | 2 | Debounce and throttle written out in full, with the code you can copy |
| Playground | 1 | A JavaScript and TypeScript editor that runs the file in the page and keeps what you save |
| Whiteboard | 1 | A drawing board for system design, opened on a click so the page itself stays light |

Topics: JavaScript & TypeScript, Browser & Web, React, State & Data, Next.js, HTML & CSS, Testing, Accessibility, Performance, Architecture & Security, Craft & AI, Behavioural, Scenarios.

## Features

- **Search** across every question, answer, and solution. Press `/` to focus it, `Esc` to clear.
- **Difficulty filter** for the whole list, easy to hard.
- **Answers open under the question**, in place, with code blocks kept as code.
- **Copy buttons** on every question, every answer, and every code block.
- **Studied marks** on every question, with a counter of what is finished out of all questions, kept in `localStorage` and synced to the account when there is one.
- **A test mode**: one question at a time with the answer hidden, marked right or wrong, and the missed ones listed at the end.
- **A link for every question**: each question and task also has its own page at `/q/<number>-<slug>/` and `/task/<number>-<slug>/`, with its own title, description and structured data.
- **Loaded in batches** as you scroll, so a phone only renders what it needs.
- **Dark and light themes**, remembered across pages and set before the first paint.
- **A menu button on a phone**, so the header stays one row instead of wrapping the seven links.
- **Keyboard and screen-reader friendly**: real buttons, `aria-expanded`, `aria-checked`, visible focus, a skip link, and no motion when the system asks for less.

## Screenshots

| Question and answer | Coding task |
| --- | --- |
| ![Answer](docs/screenshots/answer-dark.png) | ![Coding](docs/screenshots/coding-dark.png) |

| Guide | Light theme |
| --- | --- |
| ![Guide](docs/screenshots/guide-dark.png) | ![Light](docs/screenshots/home-light.png) |

<p align="center">
  <img src="docs/screenshots/mobile-dark.png" alt="Mobile" width="320">
</p>

## Stack

- Static HTML, CSS, and ES modules. No framework and no client build step.
- Content in `data/` as JSON, rendered in the browser and pre-rendered into `questions/index.html` for crawlers.
- Cloudflare Pages Functions under `functions/` for the per-question pages, the per-task pages and the API.
- Cloudflare D1 for accounts, sessions, saved files and studied marks; Cloudflare KV for shared playground links.
- Resend for the confirmation and password-reset mail, Cloudflare Turnstile on signup, reset and the study assistant.
- The whiteboard is a prebuilt Excalidraw bundle in `whiteboard/`.
- Fonts self-hosted in `assets/fonts5` and `assets/fonts2`: IBM Plex Sans and Geist Mono.

## Running locally

Serve the folder over HTTP so the JSON files can be fetched:

```bash
python3 -m http.server 8000
```

Open http://localhost:8000. The pages under `/q/` and `/task/` and everything under `/api/` are Functions and need `npx wrangler pages dev .` instead; without them the static pages still work and accounts, saving and the assistant report themselves as not set up.

## Project structure

```
index.html            the landing page
questions/            the app: list, topics, coding, guide, test mode
blog/                 the index and the two posts
playground/           the editor, its runner, and the shared-snippet page
whiteboard/           the Excalidraw board and its build
login/ signup/ reset/ profile/ welcome/   the account pages
q/ task/              Function routes for one question and one task
functions/            Pages Functions: pages, auth, account, items, progress, profile, share, verify, chat
data/                 questions.json, coding.json, guide.json
assets/               CSS, modules, fonts, icons, the social card
scripts/              prerender.mjs, sitemap.mjs
_headers _redirects   security headers, cache rules, redirects
```

`assets/app.js` reads the hash for routing (`#/`, `#/c/react`, `#/coding`, `#/guide`, `#/test`), builds an in-memory index for search, and renders the list from the JSON.

## Accounts and storage

Studying needs no account. An account keeps the studied marks, playground files and whiteboards on the server so they open on another device.

| Table | Holds |
| --- | --- |
| `users` | email, name, salted PBKDF2 hash, verified flag |
| `sessions` | one row per signed-in browser, 30 days, HttpOnly cookie |
| `tokens` | email-confirmation and password-reset links |
| `items` | playground files and whiteboards, up to 60 of each per account |
| `progress` | the studied question numbers |

Shared playground links live in KV for 30 days with a delete token, and are rate limited per IP.

## Content

The questions were written for a Middle React Developer role and cover the ground that role's interview actually covers: the language, React and its hooks, state and server data, Next.js, CSS, testing, accessibility, performance, architecture, and the behavioural round.

The coding section is ordered easy to hard: strings and arrays, bug fixes, hooks, components, debounce and cancellation, promises, data structures, TypeScript typing, and a Next.js server/client split.

## Scripts

```bash
node scripts/sitemap.mjs                      # rewrite sitemap.xml from the data
python3 -m http.server 8123 &                 # a server for the prerenderer to read
node scripts/prerender.mjs http://127.0.0.1:8123   # rewrite the served HTML of /questions/
cd whiteboard && npm install && node build.mjs     # rebuild the board bundle
```

`prerender.mjs` needs `puppeteer-core` and a local Chrome (`CHROME=/path/to/chrome` if it is not at `/usr/bin/google-chrome`). It only rewrites what sits between the `<!--prerender:...-->` markers, so the rest of `questions/index.html` is hand-written.

## Deploying

Cloudflare Pages, connected to this repository, deployed from `main`.

- Build command: leave empty
- Build output directory: `/`
- Framework preset: None

Bindings and variables the site needs:

| Name | Type | Used by |
| --- | --- | --- |
| `DB` | D1 database | accounts, sessions, tokens, saved items, progress |
| `SHARES` | KV namespace | shared playground links |
| `RESEND_API_KEY` | secret | confirmation and reset mail |
| `MAIL_FROM` | variable | the From address, defaults to `Interview Prep <noreply@send.cartawy.me>` |
| `TURNSTILE_SECRET` | secret | signup, reset and the study assistant |
| `GEMINI_API_KEY` | secret | the study assistant |

The tables are created on first use, so a fresh database needs no manual migration. Without `DB` the site still serves every page and reports accounts as not set up; without `RESEND_API_KEY` signup succeeds but no mail goes out; without `TURNSTILE_SECRET` the Turnstile check is skipped and the widget is not shown.

## License

MIT
