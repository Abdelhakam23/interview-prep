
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
