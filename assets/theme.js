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
