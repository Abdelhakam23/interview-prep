import { get, set } from "idb-keyval";

const key = "ip.whiteboard";

export function loadBoard() {
  return get(key);
}

export function makeBoardSaver(onResult) {
  let pending, timer;

  function flush() {
    clearTimeout(timer);
    if (!pending) return;
    const [elements, appState, files] = pending;
    pending = undefined;
    const visible = elements.filter(element => !element.isDeleted);
    const imageIds = new Set(visible.map(element => element.fileId).filter(Boolean));
    const { viewBackgroundColor, scrollX, scrollY, zoom, gridModeEnabled } = appState;
    const scene = {
      elements: visible,
      appState: { viewBackgroundColor, scrollX, scrollY, zoom, gridModeEnabled },
      files: Object.fromEntries([...imageIds].filter(id => files[id]).map(id => [id, files[id]])),
    };
    set(key, scene).then(() => onResult(true), () => onResult(false));
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  window.addEventListener("pagehide", flush);

  return (elements, appState, files) => {
    pending = [elements, appState, files];
    clearTimeout(timer);
    timer = setTimeout(flush, 240);
  };
}
