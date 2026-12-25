
// The Developers page is retired: nothing on the site should link to it.
document.querySelectorAll('.nav-dev, a[href="/developers/"], a[href^="/developers/"]').forEach((a) => a.remove());
import { me, signOut } from "./account.js";

const tools = document.querySelector(".topbar-tools");
const email = await me();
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
}

if (tools && email) {
  const wrap = document.createElement("div");
  wrap.className = "acct";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "acct-btn";
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-haspopup", "true");
  button.setAttribute("aria-label", "Account menu for " + email);

  const dot = document.createElement("span");
  dot.className = "acct-dot";
  dot.textContent = email.slice(0, 1);

  const mail = document.createElement("span");
  mail.className = "acct-mail";
  mail.textContent = email;

  button.append(dot, mail);

  const menu = document.createElement("div");
  menu.className = "acct-menu";
  menu.hidden = true;

  const head = document.createElement("p");
  head.className = "acct-head";
  head.textContent = email;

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

  menu.append(head, files, boards, sep, out);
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
      ".acct-item-danger{color:#C2453F}";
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
    "This deletes your account, every playground file and board saved to it, and the studied marks kept with the account. It cannot be undone, and this email will not be able to sign in again.";

  const note = document.createElement("p");
  note.textContent = "The studied marks saved in this browser are cleared too.";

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
