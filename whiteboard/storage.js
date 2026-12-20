import { get, set } from "idb-keyval";

const key = "ip.whiteboard";

export function loadBoard() {
  return get(key);
}

export function saveBoard(scene) {
  return set(key, scene);
}

export function sceneOf(elements, appState, files) {
  const visible = elements.filter((element) => !element.isDeleted);
  const imageIds = new Set(visible.map((element) => element.fileId).filter(Boolean));
  const { viewBackgroundColor, scrollX, scrollY, zoom, gridModeEnabled } = appState;
  return {
    elements: visible,
    appState: { viewBackgroundColor, scrollX, scrollY, zoom, gridModeEnabled },
    files: Object.fromEntries([...imageIds].filter((id) => files[id]).map((id) => [id, files[id]])),
  };
}
