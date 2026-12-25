/* The site's one theme switch.

   It sits at the top of <head> on every page and runs synchronously, so the
   theme is on <html> before the first paint: a dark page never flashes white.
   The choice is kept in localStorage under "ip.theme" as JSON (the format the
   whiteboard bundle and the older pages also read) and every page shares it.
   A first visit is light: the default is written down on arrival, so no page
   can fall back to the operating system's preference. */
(function () {
  var KEY = "ip.theme";
  var root = document.documentElement;

  function read() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (problem) { return null; }
    if (raw === null || raw === "") return null;
    var value = raw;
    if (raw.charAt(0) === '"') {
      try { value = JSON.parse(raw); } catch (problem) { value = null; }
    }
    return value === "dark" || value === "light" ? value : null;
  }

  function paint(theme) {
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = theme;
  }

  function label(button, theme) {
    var dark = theme === "dark";
    var text = dark ? "Switch to light theme" : "Switch to dark theme";
    button.setAttribute("aria-label", text);
    button.setAttribute("title", text);
    button.setAttribute("aria-pressed", dark ? "true" : "false");
    var span = button.querySelector(".theme-label");
    if (!span) {
      span = document.createElement("span");
      span.className = "theme-label";
      button.appendChild(span);
    }
    span.textContent = dark ? "Light" : "Dark";
  }

  var theme = read() || "light";
  paint(theme);
  // Write the default down on the first visit, so any older script on the page
  // reads the same answer instead of guessing from the operating system.
  try { localStorage.setItem(KEY, JSON.stringify(theme)); } catch (problem) {}

  window.ipTheme = {
    get: function () { return theme; },
    set: function (next) {
      theme = next === "dark" ? "dark" : "light";
      paint(theme);
      try { localStorage.setItem(KEY, JSON.stringify(theme)); } catch (problem) {}
      var button = document.getElementById("theme");
      if (button) label(button, theme);
      return theme;
    },
    toggle: function () { return window.ipTheme.set(theme === "dark" ? "light" : "dark"); }
  };

  function sync() {
    var button = document.getElementById("theme");
    if (button) label(button, theme);
  }

  // One click handler for the whole site, taken in the capture phase so a
  // page that still carries its own copy of the old handler cannot toggle the
  // theme a second time and cancel this one out.
  window.addEventListener("click", function (event) {
    var target = event.target;
    while (target && target !== document) {
      if (target.id === "theme") {
        event.preventDefault();
        event.stopPropagation();
        window.ipTheme.toggle();
        return;
      }
      target = target.parentNode;
    }
  }, true);

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sync);
  else sync();
  window.addEventListener("pageshow", sync);
})();
