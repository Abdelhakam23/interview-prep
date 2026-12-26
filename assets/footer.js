const roll = (href, label, attrs = "") =>
  `<li><a href="${href}"${attrs}><span class="rl"><span class="rl-t"><span class="rl-l">${label}</span><span class="rl-l" aria-hidden="true">${label}</span></span></span></a></li>`;

const footer = document.getElementById("site-footer");
if (footer) footer.innerHTML = `
  <div class="foot-inner">
    <div class="foot-top">
      <div class="foot-brand">
        <a class="foot-wordmark" href="/">
          <span class="brand-mark" aria-hidden="true">ip</span>
          Interview&nbsp;Prep
        </a>
        <p class="foot-line">A study guide for React and frontend interviews: 153 questions, 40 coding tasks and one guide to where each kind of state belongs.</p>
        <a class="foot-cta" href="/questions/">Open the questions <span aria-hidden="true">→</span></a>
      </div>
      <nav class="foot-col" aria-label="Sections">
        <h2>Sections</h2>
        <ul>
          ${roll("/questions/", "Questions")}
          ${roll("/questions/#/coding", "Coding")}
          ${roll("/questions/#/guide", "Guide")}
          ${roll("/questions/#/test", "Test me")}
        </ul>
      </nav>
      <nav class="foot-col" aria-label="Practice">
        <h2>Practice</h2>
        <ul>
          ${roll("/playground/", "Playground")}
          ${roll("/whiteboard/", "Whiteboard")}
          ${roll("/blog/", "Blog")}
        </ul>
      </nav>
      <nav class="foot-col" aria-label="Sources">
        <h2>Sources</h2>
        <ul>
          ${roll("https://developer.mozilla.org/en-US/", "MDN Web Docs", ' target="_blank" rel="noopener"')}
          ${roll("https://react.dev/learn", "React", ' target="_blank" rel="noopener"')}
          ${roll("https://www.typescriptlang.org/docs/", "TypeScript", ' target="_blank" rel="noopener"')}
          ${roll("https://nextjs.org/docs", "Next.js", ' target="_blank" rel="noopener"')}
        </ul>
      </nav>
    </div>
    <div class="foot-end">
      <p>© 2026 Interview Prep</p>
      <p>Interview practice notes. See the official docs for reference.</p>
    </div>
  </div>
`;
