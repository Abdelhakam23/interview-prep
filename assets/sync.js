// Studied marks follow the account, and the later edit wins.
// localStorage stays what the page reads, so signing out (or never signing in)
// keeps everything as it was.
const KEY = "ip.studied";
const AT = "ip.studiedAt";
const LIMIT = 153;

function local() {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    const set = new Set();
    for (const item of Array.isArray(list) ? list : []) {
      const n = Number(item);
      if (Number.isInteger(n) && n > 0 && n <= LIMIT) set.add(n);
    }
    return set;
  } catch (error) {
    return new Set();
  }
}

function save(set) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...set].sort((a, b) => a - b)));
  } catch (error) {}
}

function localAt() {
  try {
    return Number(localStorage.getItem(AT)) || 0;
  } catch (error) {
    return 0;
  }
}

function saveAt(ms) {
  try {
    localStorage.setItem(AT, String(Number(ms) || 0));
  } catch (error) {}
}

// Called whenever this browser's marks change.
export function touched() {
  saveAt(Date.now());
}

let signedIn = false;
let timer = 0;
let sending = false;
let queued = null;

export function push(list) {
  if (!signedIn) return;
  queued = Array.isArray(list) ? list : [...local()];
  clearTimeout(timer);
  timer = setTimeout(flush, 1200);
}

async function flush() {
  if (!signedIn || !queued) return;
  if (sending) {
    timer = setTimeout(flush, 1200);
    return;
  }
  const body = JSON.stringify({ studied: queued });
  queued = null;
  sending = true;
  try {
    const response = await fetch("/api/progress", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    if (response.ok) {
      const data = await response.json().catch(() => ({}));
      if (data.updated_at) saveAt(data.updated_at);
    }
  } catch (error) {}
  sending = false;
}

function announce(set) {
  window.dispatchEvent(new CustomEvent("ip:studied", { detail: [...set] }));
}

// On sign-in the newer side wins, whole set against whole set. A browser that
// has marks but no timestamp (marks made before the account had any) merges
// once so nothing is lost, then the later-edit rule takes over.
export async function pull() {
  let data;
  try {
    const response = await fetch("/api/progress", { headers: { "cache-control": "no-store" } });
    if (!response.ok) return null;
    data = await response.json();
  } catch (error) {
    return null;
  }
  signedIn = true;

  const mine = local();
  const mineAt = localAt();
  const theirs = new Set();
  for (const item of Array.isArray(data.studied) ? data.studied : []) {
    const n = Number(item);
    if (Number.isInteger(n) && n > 0 && n <= LIMIT) theirs.add(n);
  }
  const theirsAt = Number(data.updated_at) || 0;

  if (!mineAt) {
    if (!theirs.size) {
      if (mine.size) push([...mine]);
      return [...mine];
    }
    const merged = new Set([...theirs, ...mine]);
    save(merged);
    saveAt(theirsAt);
    if (merged.size !== theirs.size) push([...merged]);
    if (merged.size !== mine.size) announce(merged);
    return [...merged];
  }

  if (mineAt > theirsAt) {
    push([...mine]);
    return [...mine];
  }

  const changed = mine.size !== theirs.size || [...theirs].some((n) => !mine.has(n));
  save(theirs);
  saveAt(theirsAt);
  if (changed) announce(theirs);
  return [...theirs];
}
