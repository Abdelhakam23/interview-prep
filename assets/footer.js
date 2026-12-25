document.getElementById("site-footer").innerHTML = `
  <div class="foot-inner">
    <div class="foot-grid">
      <div class="foot-about">
        <a class="foot-wordmark" href="/">
          <span class="brand-mark" aria-hidden="true">ip</span>
          Interview Prep
        </a>
        <p>A study guide for React and frontend interviews.</p>
      </div>
      <nav class="foot-links" aria-label="Footer sections">
        <h2 class="foot-title">Sections</h2>
        <ul>
          <li><a href="/questions/">Questions</a></li>
          <li><a href="/questions/#/coding">Coding</a></li>
          <li><a href="/questions/#/guide">Guide</a></li>
          <li><a href="/questions/#/test">Test me</a></li>
          <li><a href="/playground/">Playground</a></li>
          <li><a href="/whiteboard/">Whiteboard</a></li>
          <li><a href="/developers/">Developers</a></li>
          <li><a href="/blog/">Blog</a></li>
        </ul>
      </nav>
      <nav class="foot-sources" aria-labelledby="foot-sources-title">
        <h2 class="foot-title" id="foot-sources-title">Sources</h2>
        <ul>
          <li><a href="https://developer.mozilla.org/en-US/" target="_blank" rel="noopener">MDN Web Docs</a></li>
          <li><a href="https://react.dev/learn" target="_blank" rel="noopener">React</a></li>
          <li><a href="https://www.typescriptlang.org/docs/" target="_blank" rel="noopener">TypeScript</a></li>
          <li><a href="https://nextjs.org/docs" target="_blank" rel="noopener">Next.js</a></li>
        </ul>
      </nav>
    </div>
    <div class="foot-team">
      <h2 class="foot-title foot-team-title">Built by</h2>
      <ul class="foot-team-list">
        <li>
          <a class="foot-name" href="/developers/">A'laa Magdy</a>
          <span class="foot-team-links">
            <a href="https://github.com/Aalaa-magdy" target="_blank" rel="noopener">GitHub</a>
            <a href="https://www.linkedin.com/in/aalaa-magdy-337a402b5/" target="_blank" rel="noopener">LinkedIn</a>
          </span>
        </li>
        <li>
          <a class="foot-name" href="/developers/">Mahmoud Abdelhakam</a>
          <span class="foot-team-links">
            <a href="https://github.com/Abdelhakam23" target="_blank" rel="noopener">GitHub</a>
            <a href="https://www.linkedin.com/in/abdelhakam21" target="_blank" rel="noopener">LinkedIn</a>
            <a href="https://mahmoudabdelhakam.dev/" target="_blank" rel="noopener">Portfolio</a>
          </span>
        </li>
      </ul>
    </div>
    <div class="foot-end">
      <p>© 2026 Interview Prep</p>
      <p>Interview practice notes. See the official docs for reference.</p>
    </div>
  </div>
`;


/* One theme switch for every page: applied before first paint, remembered
   between visits, and the header button toggles it. */
(function () {
  var KEY = "ip.theme";
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  var sys = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  root.dataset.theme = saved === "light" || saved === "dark" ? saved : sys;

  function sync(btn) {
    var dark = root.dataset.theme === "dark";
    var label = dark ? "Switch to light theme" : "Switch to dark theme";
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
    btn.setAttribute("aria-pressed", dark ? "true" : "false");
    var text = btn.querySelector(".theme-label");
    if (!text) {
      text = document.createElement("span");
      text.className = "theme-label";
      btn.appendChild(text);
    }
    text.textContent = dark ? "Light" : "Dark";
  }

  document.addEventListener("DOMContentLoaded", function () {
    var btn = document.getElementById("theme");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var next = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem(KEY, next); } catch (e) {}
      sync(btn);
    });
    sync(btn);
  });
})();
