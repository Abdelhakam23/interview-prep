# Interview Prep

A study site for a Middle React Developer interview: 153 theory questions with answers, 40 coding tasks with solutions, and a short guide to Redux, TanStack Query and Zustand. Everything is searchable, filterable by difficulty, and organised by topic.

![Questions, dark theme](docs/screenshots/home-dark.png)

<p>
  <img alt="HTML" src="https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white">
  <img alt="CSS" src="https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black">
  <img alt="No dependencies" src="https://img.shields.io/badge/dependencies-0-2f6f4f">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-9a6a12">
</p>

## Contents

- [What's inside](#whats-inside)
- [Features](#features)
- [Screenshots](#screenshots)
- [Stack](#stack)
- [Running locally](#running-locally)
- [Project structure](#project-structure)
- [Content](#content)
- [Deploying](#deploying)
- [License](#license)

## What's inside

| Section | Count | What it is |
| --- | --- | --- |
| Questions | 153 | Theory questions with an answer under each one, grouped into 13 topics |
| Coding | 40 | Tasks from a live round or a technical test, easy to hard, each with the solution and the follow-up they add |
| Guide | 1 | Redux, TanStack Query and Zustand: the mental model, the code for each, and the questions that come after |

Topics: JavaScript & TypeScript, Browser & Web, React, State & Data, Next.js, HTML & CSS, Testing, Accessibility, Performance, Architecture & Security, Craft & AI, Behavioural, Scenarios.

## Features

- **Search** across every question, answer, and solution. Press `/` to focus it, `Esc` to clear.
- **Difficulty filter** for the whole list, easy to hard.
- **Answers open under the question**, in place, with code blocks kept as code.
- **Copy buttons** on every question, every answer, and every code block.
- **Studied marks** on every question, with a counter of what is finished out of all questions, kept in `localStorage` across reloads.
- **A test mode**: one question at a time with the answer hidden, marked right or wrong, and the missed ones listed at the end.
- **A link for every question** (`#q25`), which opens the page with that question open and scrolled to it.
- **Loaded in batches** as you scroll, so a phone only renders what it needs.
- **Dark and light themes**, following the system on first visit and remembered after that.
- **Keyboard and screen-reader friendly**: real buttons, `aria-expanded`, `aria-checked`, visible focus, and no motion when the system asks for less.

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

- HTML, CSS, and ES modules. No framework, no build step, no dependencies.
- Content in `data/` as JSON, rendered in the browser.
- Fonts self-hosted in `assets/fonts`: Instrument Serif, Newsreader, Inter Tight, JetBrains Mono.
- Hosted on Cloudflare Pages as static files.

## Running locally

There is nothing to install. Serve the folder over HTTP so the JSON files can be fetched:

```bash
python3 -m http.server 8000
```

Open http://localhost:8000.

## Project structure

```
index.html            the shell: top bar, topic rail, footer
assets/style.css      design tokens, layout, components, themes
assets/app.js         routing, rendering, search, highlighting, progress
assets/fonts/         the four typefaces, woff2, latin subset
data/questions.json   153 questions with answers, topics, difficulty
data/coding.json      40 coding tasks with solutions and follow-ups
data/guide.json       the Redux, TanStack Query and Zustand guide
docs/screenshots/     the images in this README
```

`app.js` reads the hash for routing (`#/`, `#/c/react`, `#/coding`, `#/guide`), builds a small in-memory index for search, and renders the list from the JSON. There is no client-side router library and no state library; the studied set is the only state that outlives a page load.

## Content

The questions were written for a Middle React Developer role and cover the ground that role's interview actually covers: the language, React and its hooks, state and server data, Next.js, CSS, testing, accessibility, performance, architecture, and the behavioural round.

The coding section is ordered easy to hard: strings and arrays, bug fixes, hooks, components, debounce and cancellation, promises, data structures, TypeScript typing, and a Next.js server/client split.

## Deploying

Static files, no build step. On Cloudflare Pages:

- Build command: leave empty
- Build output directory: `/`
- Framework preset: None

## License

MIT
