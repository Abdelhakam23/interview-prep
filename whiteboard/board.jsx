import React from "react";
import { createRoot } from "react-dom/client";
import { Excalidraw, MainMenu, exportToBlob } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import { loadBoard, saveBoard, sceneOf } from "./storage.js";
import { getTheme, setTheme } from "./theme.js";
import { me, setupAuth, signOut } from "../assets/account.js";

const SHARE = document.body.dataset.mode === "share";
const status = document.getElementById("board-status");
const exportButton = document.getElementById("export-png");
const shareBoardButton = document.getElementById("share-board");
const mount = document.getElementById("board");
const boardsEl = document.getElementById("boards");
const nameInput = document.getElementById("board-name");
const newButton = document.getElementById("board-new");
const saveButton = document.getElementById("board-save");
const deleteButton = document.getElementById("board-delete");
const accountEl = document.getElementById("account");
const userEl = document.getElementById("user");
const signoutButton = document.getElementById("signout");
const options = { canvasActions: { toggleTheme: false } };
const OPEN_KEY = "ip.wb.open";

let theme = getTheme();
let api, hasElements = false, exporting = false;
let account = null, boards = [], current = null, scene = null, saved = "", savedName = "", timer = 0, localTimer = 0;
let ready;
const mounted = new Promise((resolve) => { ready = resolve; });

document.documentElement.dataset.theme = theme;

function showStatus(text, error = false) {
  if (!status) return;
  status.textContent = text;
  status.dataset.error = error;
}

async function call(method, query, body) {
  const response = await fetch("/api/items" + (query || ""), method === "GET" ? {} : {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

function boardName() {
  return current ? current.name : (nameInput.value || "board");
}

function paint() {
  accountEl.hidden = !account;
  userEl.textContent = account || "";
  saveButton.hidden = Boolean(account);
  deleteButton.hidden = !account || !current;
  nameInput.value = current ? current.name : (nameInput.value || "board");
  nameInput.style.width = "calc(" + Math.max(4, nameInput.value.length) + "ch + 20px)";
  boardsEl.textContent = "";
  if (!account) {
    const hint = document.createElement("span");
    hint.className = "wb-hint";
    hint.textContent = "Sign in to keep boards in your account.";
    boardsEl.appendChild(hint);
    return;
  }
  if (!boards.length) {
    const hint = document.createElement("span");
    hint.className = "wb-hint";
    hint.textContent = "No saved boards yet.";
    boardsEl.appendChild(hint);
    return;
  }
  boards.forEach((board) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "wb-board";
    chip.textContent = board.name;
    chip.setAttribute("aria-current", current && current.id === board.id ? "true" : "false");
    chip.addEventListener("click", () => openBoard(board.id));
    boardsEl.appendChild(chip);
  });
}

function updateExportButton() {
  if (!exportButton) return;
  exportButton.disabled = !api || !hasElements || exporting;
}

async function applyScene(loaded) {
  await mounted;
  const files = loaded.files ? Object.values(loaded.files) : [];
  if (files.length && api.addFiles) api.addFiles(files);
  api.updateScene({ elements: loaded.elements || [], appState: loaded.appState || {} });
  hasElements = (loaded.elements || []).some((element) => !element.isDeleted);
  updateExportButton();
}

async function persist() {
  clearTimeout(timer);
  if (!account || !scene) return;
  if (!current && !(scene.elements || []).length) return;
  const body = JSON.stringify(scene);
  if (body === saved && boardName() === savedName) return;
  showStatus("Saving…");
  try {
    if (current) {
      await call("POST", "", { op: "save", kind: "board", id: current.id, name: boardName(), lang: "board", code: body });
      const entry = boards.find((board) => board.id === current.id);
      if (entry) entry.name = boardName();
      current.name = boardName();
    } else {
      const data = await call("POST", "", { op: "create", kind: "board", name: boardName(), lang: "board", code: body });
      current = { id: data.file.id, name: data.file.name };
      boards.unshift({ id: current.id, name: current.name });
      localStorage.setItem(OPEN_KEY, current.id);
    }
    saved = body;
    savedName = boardName();
    paint();
    showStatus("Saved to your account");
  } catch (error) {
    showStatus(error.message, true);
  }
}

function schedule() {
  if (!account) return;
  clearTimeout(timer);
  timer = setTimeout(persist, 1200);
}

async function openBoard(id) {
  if (current && current.id === id) return;
  if (current) await persist();
  try {
    const data = await call("GET", "?kind=board&id=" + id);
    current = { id: data.id, name: data.name };
    saved = data.code;
    savedName = data.name;
    localStorage.setItem(OPEN_KEY, data.id);
    paint();
    await applyScene(JSON.parse(data.code || "{}"));
    showStatus("Saved to your account");
  } catch (error) {
    showStatus(error.message, true);
  }
}

async function newBoard() {
  if (current) await persist();
  current = null;
  saved = "";
  savedName = "";
  scene = null;
  nameInput.value = "board";
  paint();
  await applyScene({});
  showStatus(account ? "New board" : "Saved in this browser only");
  nameInput.focus();
  nameInput.select();
}

async function removeBoard() {
  if (!current) return;
  if (!window.confirm("Delete " + current.name + "?")) return;
  try {
    await call("POST", "", { op: "delete", kind: "board", id: current.id });
    boards = boards.filter((board) => board.id !== current.id);
    current = null;
    saved = "";
    if (boards.length) await openBoard(boards[0].id);
    else await newBoard();
  } catch (error) {
    showStatus(error.message, true);
  }
}

async function enter(email, carry) {
  account = email;
  paint();
  try {
    boards = (await call("GET", "?kind=board")).files || [];
    if (carry && scene && (scene.elements || []).length) {
      current = null;
      saved = "";
      await persist();
    } else if (boards.length) {
      const last = localStorage.getItem(OPEN_KEY);
      await openBoard((boards.find((board) => board.id === last) || boards[0]).id);
    } else {
      current = null;
      saved = "";
      paint();
      showStatus("Saved to your account");
    }
  } catch (error) {
    showStatus(error.message, true);
  }
}

function guest() {
  account = null;
  boards = [];
  current = null;
  saved = "";
  paint();
  showStatus("Saved in this browser only");
}

const auth = SHARE ? null : setupAuth((email) => enter(email, true));

function onChange(elements, appState, files) {
  hasElements = elements.some((element) => !element.isDeleted);
  updateExportButton();
  scene = sceneOf(elements, appState, files);
  if (!account) {
    clearTimeout(localTimer);
    localTimer = setTimeout(() => {
      saveBoard(scene).then(
        () => showStatus("Saved in this browser only"),
        () => showStatus("Couldn't save here. Export a PNG to keep a copy.", true)
      );
    }, 400);
    return;
  }
  schedule();
}

function Board({ initialData, theme }) {
  return (
    <Excalidraw
      initialData={initialData}
      theme={theme}
      viewModeEnabled={SHARE}
      name="Interview Prep Whiteboard"
      excalidrawAPI={(instance) => { api = instance; ready(); updateExportButton(); }}
      onChange={SHARE ? undefined : onChange}
      UIOptions={options}
      validateEmbeddable={false}
      aiEnabled={false}
    >
      <MainMenu>
        <MainMenu.DefaultItems.LoadScene />
        <MainMenu.DefaultItems.SaveToActiveFile />
        <MainMenu.DefaultItems.SaveAsImage />
        <MainMenu.DefaultItems.SearchMenu />
        <MainMenu.DefaultItems.Help />
        <MainMenu.DefaultItems.ClearCanvas />
        <MainMenu.DefaultItems.ChangeCanvasBackground />
      </MainMenu>
    </Excalidraw>
  );
}

const root = createRoot(mount);
const initialData = await loadBoard().catch(() => {
  showStatus("Browser storage isn't available. Export a PNG to keep a copy.", true);
  return null;
});

function render() {
  root.render(<Board initialData={initialData} theme={theme} />);
}

render();

if (!SHARE) {
  nameInput.addEventListener("input", () => {
    nameInput.style.width = "calc(" + Math.max(4, nameInput.value.length) + "ch + 20px)";
    if (!current) return;
    current.name = nameInput.value.replace(/[^\w -]/g, "").slice(0, 40) || "board";
    paint();
    schedule();
  });

  nameInput.addEventListener("blur", () => {
    if (!nameInput.value) nameInput.value = "board";
    if (!current) return;
    current.name = nameInput.value;
    schedule();
  });
}

if (!SHARE) {
newButton.addEventListener("click", newBoard);
deleteButton.addEventListener("click", removeBoard);
saveButton.addEventListener("click", () => auth.ask());

signoutButton.addEventListener("click", async () => {
  await persist();
  await signOut();
  guest();
});
}

document.getElementById("theme").addEventListener("click", () => {
  theme = theme === "light" ? "dark" : "light";
  setTheme(theme);
  render();
});

if (shareBoardButton) shareBoardButton.addEventListener("click", async () => {
  if (!scene || !(scene.elements || []).length) {
    showStatus("Draw something first, then share it.", true);
    return;
  }
  shareBoardButton.disabled = true;
  shareBoardButton.textContent = "Sharing";
  try {
    const response = await fetch("/api/share", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: boardName() + ".board", code: JSON.stringify(scene), lang: "board" }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Couldn't make a link.");
    await navigator.clipboard.writeText(location.origin + "/whiteboard/share/?id=" + data.id);
    shareBoardButton.textContent = "Link copied";
    setTimeout(() => { shareBoardButton.textContent = "Share"; }, 2000);
  } catch (error) {
    showStatus(error.message, true);
    shareBoardButton.textContent = "Share";
  } finally {
    shareBoardButton.disabled = false;
  }
});

if (exportButton) exportButton.addEventListener("click", async () => {
  exporting = true;
  updateExportButton();
  try {
    const blob = await exportToBlob({
      elements: api.getSceneElements(),
      appState: { ...api.getAppState(), exportBackground: true, exportWithDarkMode: false },
      files: api.getFiles(),
      mimeType: "image/png",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "interview-whiteboard.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    showStatus("Couldn't export this drawing. Try again.", true);
  } finally {
    exporting = false;
    updateExportButton();
  }
});

if (SHARE) {
  const id = new URLSearchParams(location.search).get("id") || "";
  const nameEl = document.getElementById("share-name");
  const emptyEl = document.getElementById("share-empty");
  try {
    const response = await fetch("/api/share?id=" + encodeURIComponent(id));
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Not found");
    nameEl.textContent = String(data.name || "Board").replace(/\.board$/, "");
    await applyScene(JSON.parse(data.code || "{}"));
  } catch {
    emptyEl.hidden = false;
    emptyEl.textContent = "This board link is not valid or has expired.";
    nameEl.textContent = "Nothing here";
  }
} else {
  const email = await me();
  if (email) await enter(email, false);
  else guest();
}
