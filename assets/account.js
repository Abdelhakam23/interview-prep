export async function me() {
  const response = await fetch("/api/auth");
  if (!response.ok) return null;
  const data = await response.json().catch(() => ({}));
  return data.email || null;
}

export async function profile() {
  const response = await fetch("/api/auth", { headers: { "cache-control": "no-store" } });
  if (!response.ok) return null;
  const data = await response.json().catch(() => ({}));
  if (!data.email) return null;
  return { email: data.email, name: data.name || "", verified: !!data.verified, since: data.since || null };
}

export async function saveName(name) {
  const response = await fetch("/api/profile", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: name })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Could not save the name.");
  return data.name || name;
}

export async function authenticate(action, email, password, token, name) {
  const response = await fetch("/api/auth", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: action, email: email, password: password, token: token || "", name: name || "" })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

export async function resendVerification(email) {
  const response = await fetch("/api/auth", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "resend", email: email })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return { ok: false, sent: false, error: data.error || "Something went wrong." };
  return { ok: true, sent: data.sent !== false };
}

export async function signOut() {
  try {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "logout" })
    });
  } catch (error) {}
}

export function setupAuth(onSignedIn) {
  const dialog = document.getElementById("auth");
  const form = document.getElementById("auth-form");
  const title = document.getElementById("auth-title");
  const submit = document.getElementById("auth-submit");
  const swap = document.getElementById("auth-switch");
  const close = document.getElementById("auth-close");
  const error = document.getElementById("auth-error");
  const email = document.getElementById("email");
  const password = document.getElementById("password");
  let mode = "login";

  function paint() {
    title.textContent = mode === "login" ? "Sign in to save" : "Create an account";
    submit.textContent = mode === "login" ? "Sign in" : "Create account";
    swap.textContent = mode === "login" ? "Create account" : "Sign in instead";
    password.autocomplete = mode === "login" ? "current-password" : "new-password";
    error.textContent = "";
    if (pageLink) pageLink.dataset.page = mode === "login" ? "/login/" : "/signup/";
  }

  swap.addEventListener("click", () => {
    mode = mode === "login" ? "signup" : "login";
    paint();
  });

  close.addEventListener("click", () => dialog.close());

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    error.textContent = "";
    try {
      const signed = await authenticate(mode, email.value, password.value);
      dialog.close();
      password.value = "";
      await onSignedIn(signed.email);
    } catch (problem) {
      error.textContent = problem.message;
    } finally {
      submit.disabled = false;
    }
  });

  const pageLink = dialog.querySelector("a[data-page]");

  return {
    ask() {
      mode = "login";
      paint();
      if (pageLink) {
        pageLink.href = pageLink.dataset.page + "?next=" + encodeURIComponent(location.pathname + location.hash);
      }
      if (!dialog.open) dialog.showModal();
      email.focus();
    }
  };
}
