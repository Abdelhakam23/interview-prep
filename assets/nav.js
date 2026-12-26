
// The Developers page is retired: nothing on the site should link to it.
document.querySelectorAll('.nav-dev, a[href="/developers/"], a[href^="/developers/"]').forEach((a) => a.remove());
import { profile as accountInfo, saveName, signOut } from "./account.js";
import { pull as pullStudied } from "./sync.js";

const tools = document.querySelector(".topbar-tools");
const topbar = document.querySelector(".topbar");
const nav = document.querySelector(".topnav");

if (tools && nav && topbar) {
  nav.id = "site-nav";
  const menu = document.createElement("button");
  menu.type = "button";
  menu.className = "nav-toggle";
  menu.setAttribute("aria-controls", "site-nav");
  menu.setAttribute("aria-expanded", "false");
  menu.setAttribute("aria-label", "Menu");
  menu.innerHTML = "<span></span><span></span><span></span>";

  const setOpen = (open) => {
    topbar.dataset.open = open ? "true" : "false";
    menu.setAttribute("aria-expanded", open ? "true" : "false");
  };

  menu.addEventListener("click", () => setOpen(topbar.dataset.open !== "true"));
  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && topbar.dataset.open === "true") {
      setOpen(false);
      menu.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (topbar.dataset.open !== "true") return;
    if (!topbar.contains(event.target)) setOpen(false);
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 720) setOpen(false);
  });

  tools.appendChild(menu);
}

const account = await accountInfo();
const email = account ? account.email : null;
if (email) pullStudied();
const onAuthPage = /^\/(login|signup)\b/.test(location.pathname);

if (tools && !email && !onAuthPage) {
  const wrap = document.createElement("div");
  wrap.className = "acct-guest";

  const login = document.createElement("a");
  login.className = "acct-login";
  login.href = "/login/";
  login.textContent = "Log in";

  const join = document.createElement("a");
  join.className = "acct-join";
  join.href = "/signup/";
  join.textContent = "Sign up";

  wrap.append(login, join);
  tools.insertBefore(wrap, tools.firstChild);

  // On a phone the bar keeps only the menu button and the sign-up pill, so
  // both ways in also sit at the foot of the menu.
  for (const link of [login, join]) {
    const item = document.createElement("a");
    item.className = "nav-auth";
    item.href = link.href;
    item.textContent = link.textContent;
    nav.append(item);
  }
}

if (tools && email) {
  const fullName = (account.name || "").trim().replace(/\s+/g, " ");
  const parts = fullName ? fullName.split(" ") : [];
  const shown = fullName ? (parts.length > 1 || fullName.length > 12 ? parts[0] : fullName) : email.split("@")[0];
  const initial = (fullName || email).trim().slice(0, 1).toUpperCase();

  const wrap = document.createElement("div");
  wrap.className = "acct";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "acct-btn";
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-haspopup", "true");
  button.setAttribute("aria-label", "Account menu for " + (fullName || email));

  const dot = document.createElement("span");
  dot.className = "acct-dot";
  dot.textContent = initial;

  const mail = document.createElement("span");
  mail.className = "acct-mail";
  mail.textContent = shown;

  button.append(dot, mail);

  const menu = document.createElement("div");
  menu.className = "acct-menu";
  menu.hidden = true;

  const head = document.createElement("p");
  head.className = "acct-head";
  head.textContent = fullName ? fullName + " \u00b7 " + email : email;

  const mine = document.createElement("a");
  mine.className = "acct-item";
  mine.href = "/profile/";
  mine.textContent = "Your profile";

  const files = document.createElement("a");
  files.className = "acct-item";
  files.href = "/playground/";
  files.textContent = "Saved files";

  const boards = document.createElement("a");
  boards.className = "acct-item";
  boards.href = "/whiteboard/";
  boards.textContent = "Saved boards";

  const sep = document.createElement("div");
  sep.className = "acct-sep";

  const out = document.createElement("button");
  out.type = "button";
  out.className = "acct-item";
  out.textContent = "Sign out";
  out.addEventListener("click", async () => {
    await signOut();
    location.reload();
  });

  menu.append(head, mine, files, boards, sep, out);
  if (!document.getElementById("acct-delete-style")) {
    const style = document.createElement("style");
    style.id = "acct-delete-style";
    style.textContent =
      "dialog.acct-delete{max-width:min(440px,92vw);border:1px solid var(--rule);border-radius:16px;background:var(--surface);color:var(--ink);padding:26px 24px}" +
      "dialog.acct-delete::backdrop{background:rgba(6,8,18,.55)}" +
      ".acct-delete h2{font-family:var(--display);font-weight:500;font-size:22px;margin:0 0 10px}" +
      ".acct-delete p{margin:0 0 12px;font-size:14px;line-height:1.6;color:var(--ink-2)}" +
      ".acct-delete-row{display:flex;gap:10px;justify-content:flex-end;margin-top:18px}" +
      ".acct-delete button{font:inherit;font-size:13.5px;padding:9px 14px;border-radius:9px;border:1px solid var(--rule);background:transparent;color:var(--ink);cursor:pointer}" +
      ".acct-delete .acct-confirm{background:#B4232A;border-color:#B4232A;color:#fff}" +
      ".acct-delete .acct-confirm:disabled{opacity:.6}" +
      ".acct-delete-error{color:#C2453F!important;margin:8px 0 0!important;min-height:0}" +
      ".acct-item-danger{color:#C2453F}" +
      ".acct-primary{background:var(--accent)!important;border-color:var(--accent)!important;color:#fff!important}" +
      ".acct-primary:disabled{opacity:.6}";
    document.head.append(style);
  }

  const danger = document.createElement("button");
  danger.type = "button";
  danger.className = "acct-item acct-item-danger";
  danger.textContent = "Delete account";
  menu.append(danger);

  const dialog = document.createElement("dialog");
  dialog.className = "acct-delete";
  dialog.setAttribute("aria-labelledby", "acct-delete-title");

  const heading = document.createElement("h2");
  heading.id = "acct-delete-title";
  heading.textContent = "Delete your account?";

  const body = document.createElement("p");
  body.textContent =
    "This deletes your account and every playground file and board saved to it. It cannot be undone, and this email will not be able to sign in again.";

  const note = document.createElement("p");
  note.textContent = "The studied marks saved in this browser are cleared as well.";

  const row = document.createElement("div");
  row.className = "acct-delete-row";

  const keep = document.createElement("button");
  keep.type = "button";
  keep.textContent = "Keep my account";

  const go = document.createElement("button");
  go.type = "button";
  go.className = "acct-confirm";
  go.textContent = "Delete my account";

  const problem = document.createElement("p");
  problem.className = "acct-delete-error";
  problem.setAttribute("role", "alert");

  row.append(keep, go);
  dialog.append(heading, body, note, row, problem);
  document.body.append(dialog);

  danger.addEventListener("click", () => {
    close();
    problem.textContent = "";
    dialog.showModal();
  });
  keep.addEventListener("click", () => dialog.close());

  go.addEventListener("click", async () => {
    go.disabled = true;
    try {
      const response = await fetch("/api/account", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: "delete" }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        problem.textContent = data.error || "Could not delete the account. Try again.";
        go.disabled = false;
        return;
      }
      try {
        localStorage.removeItem("ip.studied");
      } catch (error) {}
      dialog.replaceChildren();
      const done = document.createElement("h2");
      done.textContent = "Your account is deleted.";
      const after = document.createElement("p");
      after.textContent = "Nothing is left on the server, and you are signed out.";
      dialog.append(done, after);
      setTimeout(() => {
        location.href = "/";
      }, 2200);
    } catch (error) {
      problem.textContent = "Could not reach the server. Try again.";
      go.disabled = false;
    }
  });

  wrap.append(button, menu);
  tools.insertBefore(wrap, tools.firstChild);

  function applyName(next) {
    const clean = String(next || "").trim().replace(/\s+/g, " ");
    if (!clean) return;
    const bits = clean.split(" ");
    const label = bits.length > 1 || clean.length > 12 ? bits[0] : clean;
    mail.textContent = label;
    dot.textContent = clean.slice(0, 1).toUpperCase();
    head.textContent = clean + " \u00b7 " + email;
    button.setAttribute("aria-label", "Account menu for " + clean);
  }

  if (!fullName) {
    let asked = false;
    try {
      asked = sessionStorage.getItem("ip.nameAsked") === "1";
    } catch (error) {}
    if (!asked) {
      const ask = document.createElement("dialog");
      ask.className = "acct-delete acct-name";
      const title = document.createElement("h2");
      title.textContent = "What should the site call you?";
      const lede = document.createElement("p");
      lede.textContent =
        "Your account was made before there was a name field. Add one and it shows in the header and on your profile. You can skip this and add it later from your profile page.";
      const field = document.createElement("input");
      field.type = "text";
      field.maxLength = 60;
      field.autocomplete = "name";
      field.placeholder = "Your name";
      field.setAttribute("aria-label", "Your name");
      field.style.cssText =
        "display:block;width:100%;height:42px;margin:4px 0 0;padding:0 12px;border:1px solid var(--rule);border-radius:10px;background:var(--bg);color:var(--ink);font:inherit;font-size:14px";
      const row = document.createElement("div");
      row.className = "acct-delete-row";
      const skip = document.createElement("button");
      skip.type = "button";
      skip.textContent = "Not now";
      const keep = document.createElement("button");
      keep.type = "button";
      keep.className = "acct-confirm acct-primary";
      keep.textContent = "Save name";
      const problem = document.createElement("p");
      problem.className = "acct-delete-error";
      problem.setAttribute("role", "alert");
      row.append(skip, keep);
      ask.append(title, lede, field, row, problem);
      document.body.append(ask);

      const remember = () => {
        try {
          sessionStorage.setItem("ip.nameAsked", "1");
        } catch (error) {}
      };
      skip.addEventListener("click", () => {
        remember();
        ask.close();
      });
      keep.addEventListener("click", async () => {
        const value = field.value.trim();
        if (value.length < 2) {
          problem.textContent = "Two characters or more, or skip for now.";
          return;
        }
        keep.disabled = true;
        try {
          const saved = await saveName(value);
          applyName(saved);
          remember();
          ask.close();
        } catch (error) {
          problem.textContent = error.message || "Could not save the name.";
          keep.disabled = false;
        }
      });
      ask.addEventListener("cancel", remember);
      setTimeout(() => ask.showModal(), 400);
    }
  }

  function close() {
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
  }

  button.addEventListener("click", (event) => {
    event.stopPropagation();
    menu.hidden = !menu.hidden;
    button.setAttribute("aria-expanded", String(!menu.hidden));
  });

  document.addEventListener("click", (event) => {
    if (!wrap.contains(event.target)) close();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
}
