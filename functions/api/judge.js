import { TASKS, MARK, buildProgram, readMarkers } from "./_judge-tasks.js";

const PAIZA = "https://api.paiza.io";
const ORIGIN = /^https:\/\/([a-z0-9-]+\.)?react-interview-prep\.pages\.dev$/;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const MAX_CODE = 20000;
const POLL_MS = 200;
const DEADLINE_MS = 20000;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function key(env) {
  return (env && env.PAIZA_KEY) || "guest";
}

async function call(url, body) {
  const response = await fetch(url, body ? { method: "POST", body: new URLSearchParams(body) } : {});
  if (!response.ok) throw new Error("runner answered " + response.status);
  return response.json();
}

// Turns the runner's stderr into one line a person can read.
function firstError(text) {
  const lines = String(text || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const error = lines.find((line) => /^[A-Za-z]*Error:/.test(line));
  const line = error || lines[0] || "";
  return line.replace(/\s+at .*$/, "").slice(0, 200);
}

// Only the error class is safe to echo: the runner's error text can carry the
// hidden tests, because the tests live in the same file as the user's code.
function errorName(text) {
  const match = String(text || "").match(/([A-Za-z]*Error)/);
  return match ? match[1] : "Error";
}

// A syntax error is the parser talking about the user's own code, so its message
// is safe and worth showing. Everything else could carry harness text.
function syntaxDetail(text) {
  const line = String(text || "")
    .split("\n")
    .map((part) => part.trim())
    .find((part) => /^SyntaxError:/.test(part));
  return line ? line.replace(/^SyntaxError:\s*/, "").slice(0, 140) : "";
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin") || "";
  if (!ORIGIN.test(origin) && !LOCAL.test(origin)) return json({ error: "Not allowed" }, 403);

  let body;
  try {
    body = await request.json();
  } catch (error) {
    return json({ error: "Bad request" }, 400);
  }

  const task = TASKS[body.task];
  if (!task) return json({ error: "Unknown task" }, 404);

  const code = typeof body.code === "string" ? body.code : "";
  if (!code.trim()) return json({ error: "Write some code first." }, 400);
  if (code.length > MAX_CODE) return json({ error: "That is too much code." }, 413);

  const language = body.lang === "ts" ? "typescript" : "javascript";
  const total = task.tests.length;
  const started = Date.now();
  const apiKey = key(env);

  let id;
  try {
    const created = await call(PAIZA + "/runners/create", {
      source_code: buildProgram(task, code),
      language,
      api_key: apiKey,
    });
    id = created.id;
    if (!id) throw new Error("no run id");
  } catch (error) {
    return json({ verdict: "unavailable", message: "The code runner is not answering. Try again in a moment." }, 502);
  }

  let status = "running";
  while (Date.now() - started < DEADLINE_MS) {
    await sleep(POLL_MS);
    try {
      const state = await call(PAIZA + "/runners/get_status?id=" + encodeURIComponent(id) + "&api_key=" + encodeURIComponent(apiKey));
      status = state.status;
    } catch (error) {
      return json({ verdict: "unavailable", message: "The code runner stopped answering. Try again in a moment." }, 502);
    }
    if (status === "completed") break;
  }

  if (status !== "completed") {
    return json({ verdict: "timeout", test: null, total, message: "The judge did not answer in time.", ms: Date.now() - started }, 504);
  }

  let details;
  try {
    details = await call(PAIZA + "/runners/get_details?id=" + encodeURIComponent(id) + "&api_key=" + encodeURIComponent(apiKey));
  } catch (error) {
    return json({ verdict: "unavailable", message: "The code runner stopped answering. Try again in a moment." }, 502);
  }

  const ms = Date.now() - started;
  const base = { test: null, total, ms, language };

  if (details.build_result === "failure") {
    return json({
      ...base,
      verdict: "compile",
      message: firstError(details.build_stdout || details.build_stderr) || "The code did not compile.",
    });
  }

  const { done, last } = readMarkers(details.stdout);

  if (details.result === "timeout") {
    return json({
      ...base,
      verdict: "tle",
      test: last === null ? null : last + 1,
      message: last === null ? "Time limit exceeded." : "Time limit exceeded on test " + (last + 1) + ".",
    });
  }

  if (details.result === "failure") {
    const text = details.stdout || "";
    const source = text.includes(MARK + " FATAL") ? text.slice(text.indexOf(MARK + " FATAL")) : details.stderr;
    const name = errorName(source);
    if (name === "SyntaxError" && syntaxDetail(source)) {
      return json({ ...base, verdict: "compile", test: null, message: "Syntax error: " + syntaxDetail(source) + "." });
    }
    return json({
      ...base,
      verdict: "error",
      test: last === null ? null : last + 1,
      message: "Runtime error (" + name + ").",
    });
  }

  if (!done) {
    return json({
      ...base,
      verdict: "error",
      message: "The program stopped before the tests finished.",
    });
  }

  const failed = done[done.length - 1];
  if (failed.ok) return json({ ...base, verdict: "accepted", test: total, message: "All " + total + " tests passed." });

  if (failed.error) {
    return json({
      ...base,
      verdict: "error",
      test: failed.i + 1,
      message: "Runtime error on test " + (failed.i + 1) + " (" + errorName(failed.error) + ").",
    });
  }

  return json({ ...base, verdict: "wrong", test: failed.i + 1, message: "Wrong answer on test " + (failed.i + 1) + "." });
}

export async function onRequestGet() {
  return json({ error: "Method not allowed" }, 405);
}
