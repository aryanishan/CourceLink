"use client";

// Shared bridge between the active Monaco Editor instance and VS Code Menu Bar / Command actions.
// Keeps editor imperative commands decoupled from React component state.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let activeEditor: any = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let activeMonaco: any = null;

export interface EditorNavLocation {
  path: string;
  line: number;
  column: number;
}

const navBackStack: EditorNavLocation[] = [];
const navForwardStack: EditorNavLocation[] = [];
let lastEditLoc: EditorNavLocation | null = null;
let suppressNavRecord = false;

export const editorBridge = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  register(editor: any, monaco: any) {
    activeEditor = editor;
    activeMonaco = monaco;
  },

  unregister() {
    activeEditor = null;
  },

  getEditor() {
    return activeEditor;
  },

  getMonaco() {
    return activeMonaco;
  },

  focus() {
    activeEditor?.focus();
  },

  runAction(actionId: string) {
    if (!activeEditor) return false;
    activeEditor.focus();
    const action = activeEditor.getAction(actionId);
    if (action) {
      void action.run();
      return true;
    }
    return false;
  },

  trigger(commandId: string, payload: unknown = null) {
    if (!activeEditor) return false;
    activeEditor.focus();
    activeEditor.trigger("menu", commandId, payload);
    return true;
  },

  async clipboardCut() {
    if (!activeEditor) return;
    activeEditor.focus();
    const sel = activeEditor.getSelection();
    const model = activeEditor.getModel();
    if (!sel || !model) return;
    const text = sel.isEmpty()
      ? model.getLineContent(sel.positionLineNumber) + "\n"
      : model.getValueInRange(sel);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore permission block
    }
    const range = sel.isEmpty()
      ? new activeMonaco.Range(sel.positionLineNumber, 1, sel.positionLineNumber + 1, 1)
      : sel;
    activeEditor.executeEdits("menu-cut", [{ range, text: "", forceMoveMarkers: true }]);
  },

  async clipboardCopy() {
    if (!activeEditor) return;
    activeEditor.focus();
    const sel = activeEditor.getSelection();
    const model = activeEditor.getModel();
    if (!sel || !model) return;
    const text = sel.isEmpty()
      ? model.getLineContent(sel.positionLineNumber)
      : model.getValueInRange(sel);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
  },

  async clipboardPaste() {
    if (!activeEditor) return;
    activeEditor.focus();
    try {
      const clip = await navigator.clipboard.readText();
      const sel = activeEditor.getSelection();
      if (sel && clip !== undefined) {
        activeEditor.executeEdits("menu-paste", [{ range: sel, text: clip, forceMoveMarkers: true }]);
      }
    } catch {
      activeEditor.trigger("menu", "editor.action.clipboardPasteAction", null);
    }
  },

  selectAll() {
    if (!activeEditor) return;
    const model = activeEditor.getModel();
    if (!model) return;
    activeEditor.focus();
    activeEditor.setSelection(model.getFullModelRange());
  },

  duplicateSelection() {
    if (!activeEditor || !activeMonaco) return;
    const sel = activeEditor.getSelection();
    const model = activeEditor.getModel();
    if (!sel || !model) return;
    activeEditor.focus();
    if (sel.isEmpty()) {
      void activeEditor.getAction("editor.action.copyLinesDownAction")?.run();
      return;
    }
    const selectedText = model.getValueInRange(sel);
    activeEditor.executeEdits("menu-dup", [
      {
        range: new activeMonaco.Range(
          sel.endLineNumber,
          sel.endColumn,
          sel.endLineNumber,
          sel.endColumn
        ),
        text: selectedText,
        forceMoveMarkers: true,
      },
    ]);
  },

  expandEmmetAbbreviation() {
    if (!activeEditor || !activeMonaco) return false;
    const model = activeEditor.getModel();
    const pos = activeEditor.getPosition();
    if (!model || !pos) return false;
    const line = model.getLineContent(pos.lineNumber);
    const prefix = line.slice(0, pos.column - 1);
    const match = /([a-zA-Z0-9.#_-]+)$/.exec(prefix);
    if (!match) return false;
    const abbr = match[1];
    let expansion = "";
    if (abbr === "!") {
      expansion =
        '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Document</title>\n</head>\n<body>\n  \n</body>\n</html>';
    } else if (/^[a-zA-Z][a-zA-Z0-9]*$/.test(abbr)) {
      expansion = `<${abbr}></${abbr}>`;
    } else if (abbr.includes(".")) {
      const [tagRaw, ...classes] = abbr.split(".");
      const tag = tagRaw || "div";
      expansion = `<${tag} class="${classes.join(" ")}"></${tag}>`;
    } else if (abbr.includes("#")) {
      const [tagRaw, id] = abbr.split("#");
      const tag = tagRaw || "div";
      expansion = `<${tag} id="${id}"></${tag}>`;
    }
    if (!expansion) return false;
    activeEditor.executeEdits("emmet", [
      {
        range: new activeMonaco.Range(
          pos.lineNumber,
          pos.column - abbr.length,
          pos.lineNumber,
          pos.column
        ),
        text: expansion,
        forceMoveMarkers: true,
      },
    ]);
    activeEditor.focus();
    return true;
  },

  getSelectedText(): string {
    if (!activeEditor) return "";
    const sel = activeEditor.getSelection();
    const model = activeEditor.getModel();
    if (!sel || !model || sel.isEmpty()) return "";
    return model.getValueInRange(sel);
  },

  revealLine(line: number, column = 1) {
    if (!activeEditor) return;
    suppressNavRecord = true;
    activeEditor.revealLineInCenter(line);
    activeEditor.setPosition({ lineNumber: line, column });
    activeEditor.focus();
    setTimeout(() => {
      suppressNavRecord = false;
    }, 50);
  },

  recordLocation(loc: EditorNavLocation) {
    if (suppressNavRecord) return;
    const prev = navBackStack[navBackStack.length - 1];
    if (prev && prev.path === loc.path && Math.abs(prev.line - loc.line) < 2) return;
    navBackStack.push(loc);
    if (navBackStack.length > 50) navBackStack.shift();
  },

  recordEditLocation(loc: EditorNavLocation) {
    lastEditLoc = loc;
  },

  popBack(current: EditorNavLocation | null): EditorNavLocation | null {
    if (navBackStack.length < 2) return null;
    const top = navBackStack.pop()!;
    if (current) navForwardStack.push(current);
    else navForwardStack.push(top);
    return navBackStack[navBackStack.length - 1] ?? null;
  },

  popForward(): EditorNavLocation | null {
    const next = navForwardStack.pop();
    if (!next) return null;
    navBackStack.push(next);
    return next;
  },

  getLastEditLocation(): EditorNavLocation | null {
    return lastEditLoc;
  },

  canGoBack(): boolean {
    return navBackStack.length >= 2;
  },

  canGoForward(): boolean {
    return navForwardStack.length > 0;
  },
};
