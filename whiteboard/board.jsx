import React from "react";
import { createRoot } from "react-dom/client";
import { Excalidraw, MainMenu, exportToBlob } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import { loadBoard, makeBoardSaver } from "./storage.js";
import { getTheme, setTheme } from "./theme.js";

const status = document.getElementById("board-status");
const exportButton = document.getElementById("export-png");
const mount = document.getElementById("board");
const options = { canvasActions: { toggleTheme: false } };
let theme = getTheme();
let api, hasElements = false, exporting = false;

document.documentElement.dataset.theme = theme;

function showStatus(text, error = false) {
  status.textContent = text;
  status.dataset.error = error;
}

const save = makeBoardSaver(saved => showStatus(saved
  ? "Saved in this browser only"
  : "Couldn't save here. Export a PNG to keep a copy.", !saved));

function updateExportButton() {
  exportButton.disabled = !api || !hasElements || exporting;
}

function onChange(elements, appState, files) {
  hasElements = elements.some(element => !element.isDeleted);
  updateExportButton();
  save(elements, appState, files);
}

function Board({ initialData, theme }) {
  return (
    <Excalidraw
      initialData={initialData}
      theme={theme}
      name="Interview Prep Whiteboard"
      excalidrawAPI={instance => { api = instance; updateExportButton(); }}
      onChange={onChange}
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
document.getElementById("theme").addEventListener("click", () => {
  theme = theme === "light" ? "dark" : "light";
  setTheme(theme);
  render();
});

exportButton.addEventListener("click", async () => {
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
