"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { editorBridge } from "@/lib/editorBridge";
import { exportWorkspaceAsZip, supportsFileSystemAccess } from "@/lib/workspaceProvider";
import { useIdeStore } from "@/store/useIdeStore";

interface MenuItem {
  type?: "separator" | "item";
  label?: string;
  shortcut?: string;
  disabled?: boolean;
  checked?: boolean;
  onClick?: () => void;
  submenu?: MenuItem[];
}

interface VSCodeMenuBarProps {
  onOpenNewProject: () => void;
}

export function VSCodeMenuBar({ onOpenNewProject }: VSCodeMenuBarProps) {
  const {
    files,
    openTabs,
    activeFilePath,
    activeProject,
    localFolderName,
    projects,
    autoSaveEnabled,
    setAutoSaveEnabled,
    wordWrap,
    setWordWrap,
    minimapEnabled,
    setMinimapEnabled,
    statusBarVisible,
    setStatusBarVisible,
    columnSelection,
    setColumnSelection,
    ctrlClickMultiCursor,
    setCtrlClickMultiCursor,
    editorSplitRight,
    setEditorSplitRight,
    sidebarOpen,
    setSidebarOpen,
    bottomCollapsed,
    setBottomCollapsed,
    setActivityView,
    setSearchReplaceOpen,
    setCommandPaletteOpen,
    setBottomTabCode,
    createFile,
    selectFile,
    closeTab,
    closeAllTabs,
    saveFile,
    saveAllFiles,
    revertActiveFile,
    duplicateWorkspace,
    loadProject,
    openLocalFolder,
    openLocalFolderFromInput,
    openLocalFiles,
    importFilesToProject,
    setActiveScreen,
    goBack,
    runActiveFile,
    debugActiveFile,
    stopExecution,
    debugContinue,
    debugStepOver,
    debugStepInto,
    debugStepOut,
    debugRestart,
    isRunningCode,
    isDebugging,
    debugPaused,
    cursorPosition,
    toggleBreakpoint,
    enableAllBreakpoints,
    disableAllBreakpoints,
    removeAllBreakpoints,
    runTerminalCommand,
    runSelectedCode,
    setActiveIdeModal,
    setIdeNotice,
    activeMode,
    runSqlQuery,
    setTerminalSplitOpen,
    terminalSplitOpen,
  } = useIdeStore();

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [hoveredSubmenu, setHoveredSubmenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const filePickerRef = useRef<HTMLInputElement>(null);
  const folderPickerRef = useRef<HTMLInputElement>(null);
  const workspacePickerRef = useRef<HTMLInputElement>(null);

  const activeFile = files.find((f) => f.path === activeFilePath) || null;
  const hasFile = Boolean(activeFile);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setHoveredSubmenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setHoveredSubmenu(null);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const handleOpenLocalFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const pickedList = Array.from(e.target.files || []);
    if (pickedList.length === 0) return;
    const entries: { path: string; content: string }[] = [];
    for (const picked of pickedList) {
      if (picked.size > 1_000_000) continue;
      const rel =
        (picked as File & { webkitRelativePath?: string }).webkitRelativePath || picked.name;
      const text = await picked.text();
      entries.push({ path: rel, content: text });
    }
    await openLocalFiles(entries);
    e.target.value = "";
  };

  const triggerOpenFolder = async () => {
    if (!supportsFileSystemAccess()) {
      folderPickerRef.current?.click();
      return;
    }
    try {
      await openLocalFolder();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setIdeNotice(err instanceof Error ? err.message : "Could not open local folder.");
    }
  };

  const handleOpenWorkspaceFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    try {
      const text = await picked.text();
      const parsed = JSON.parse(text) as { name?: string; files?: { path: string; content: string }[] };
      if (Array.isArray(parsed.files)) {
        await importFilesToProject(parsed.name || picked.name.replace(/\.json$/i, ""), parsed.files);
      }
    } catch {
      setIdeNotice("Invalid workspace file format (expected JSON workspace export).");
    }
    e.target.value = "";
  };

  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename.split("/").pop() || filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const createUntitledTextFile = async () => {
    let idx = 1;
    while (files.some((f) => f.path === `Untitled-${idx}.txt`)) idx++;
    await createFile(`Untitled-${idx}.txt`);
  };

  const promptCreateFile = async () => {
    const name = window.prompt("Enter new filename with extension (e.g. main.py, app.cpp):", "script.py");
    if (name && name.trim()) await createFile(name.trim());
  };

  const saveAsFile = async () => {
    if (!activeFile) return;
    const nextName = window.prompt("Save file as:", activeFile.path);
    if (!nextName || !nextName.trim()) return;
    await createFile(nextName.trim());
    useIdeStore.getState().updateFileContent(nextName.trim(), activeFile.content);
    await saveFile(nextName.trim());
  };

  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: "New Text File", shortcut: "Ctrl+N", onClick: () => void createUntitledTextFile() },
      { label: "New File...", shortcut: "Ctrl+Alt+Windows+N", onClick: () => void promptCreateFile() },
      { label: "New Window", shortcut: "Ctrl+Shift+N", onClick: onOpenNewProject },
      {
        label: "New Window with Profile",
        submenu: [
          { label: "Default Workspace", onClick: onOpenNewProject },
          { label: "SQL Practice Mode", onClick: () => setActiveScreen("practice") },
          { label: "Developer Profile", onClick: () => setActiveScreen("profile") },
        ],
      },
      { type: "separator" },
      { label: "Open File...", shortcut: "Ctrl+O", onClick: () => filePickerRef.current?.click() },
      { label: "Open Folder...", shortcut: "Ctrl+K Ctrl+O", onClick: () => void triggerOpenFolder() },
      { label: "Open Workspace from File...", onClick: () => workspacePickerRef.current?.click() },
      {
        label: "Open Recent",
        submenu: projects.length
          ? projects.slice(0, 8).map((p) => ({
              label: p.name,
              shortcut: p.workspace_type,
              onClick: () => void loadProject(p.id),
            }))
          : [{ label: "No recent projects", disabled: true }],
      },
      { type: "separator" },
      { label: "Add Folder to Workspace...", onClick: () => void triggerOpenFolder() },
      {
        label: "Save Workspace As...",
        onClick: () => {
          const payload = JSON.stringify(
            {
              name: activeProject?.name || localFolderName || "courcelink-workspace",
              files: files.map((f) => ({ path: f.path, content: f.content })),
            },
            null,
            2
          );
          downloadFile(
            `${activeProject?.name || localFolderName || "workspace"}.courcelink-workspace.json`,
            payload
          );
        },
      },
      { label: "Duplicate Workspace", onClick: () => void duplicateWorkspace() },
      { type: "separator" },
      { label: "Save", shortcut: "Ctrl+S", disabled: !activeFile?.dirty, onClick: () => void saveFile() },
      { label: "Save As...", shortcut: "Ctrl+Shift+S", disabled: !hasFile, onClick: () => void saveAsFile() },
      { label: "Save All", shortcut: "Ctrl+K S", disabled: !files.some((f) => f.dirty), onClick: () => void saveAllFiles() },
      { type: "separator" },
      {
        label: "Share",
        submenu: [
          {
            label: "Export Workspace ZIP",
            onClick: () =>
              void exportWorkspaceAsZip(
                activeProject?.name || localFolderName || "workspace",
                files
              ),
          },
          {
            label: "Download Active File",
            disabled: !activeFile,
            onClick: () => activeFile && downloadFile(activeFile.path, activeFile.content),
          },
          {
            label: "Copy Active Code",
            disabled: !activeFile,
            onClick: () => activeFile && void navigator.clipboard.writeText(activeFile.content),
          },
        ],
      },
      {
        label: "Auto Save",
        checked: autoSaveEnabled,
        onClick: () => setAutoSaveEnabled(!autoSaveEnabled),
      },
      {
        label: "Preferences",
        submenu: [
          { label: "Settings", shortcut: "Ctrl+,", onClick: () => useIdeStore.getState().setSettingsOpen(true) },
          { label: "Themes & Fonts", onClick: () => useIdeStore.getState().setSettingsOpen(true) },
          { label: "Profile & Stats", onClick: () => setActiveScreen("profile") },
          { label: "Extensions & Runtimes", onClick: () => setActivityView("settings") },
          { label: "Keyboard Shortcuts", shortcut: "Ctrl+K Ctrl+S", onClick: () => setActiveIdeModal("shortcuts") },
          { label: "Command Palette", shortcut: "Ctrl+Shift+P", onClick: () => setCommandPaletteOpen(true) },
        ],
      },
      { type: "separator" },
      { label: "Revert File", disabled: !activeFile?.dirty, onClick: () => revertActiveFile() },
      { label: "Close Editor", shortcut: "Ctrl+F4", disabled: !activeFilePath, onClick: () => activeFilePath && closeTab(activeFilePath) },
      { label: "Close Folder", shortcut: "Ctrl+K F", onClick: () => closeAllTabs() },
      { label: "Close Window", shortcut: "Alt+F4", onClick: () => setActiveScreen("home") },
      { type: "separator" },
      { label: "Exit", onClick: () => setActiveScreen("home") },
    ],

    Edit: [
      { label: "Undo", shortcut: "Ctrl+Z", disabled: !hasFile, onClick: () => editorBridge.trigger("undo") },
      { label: "Redo", shortcut: "Ctrl+Y", disabled: !hasFile, onClick: () => editorBridge.trigger("redo") },
      { type: "separator" },
      { label: "Cut", shortcut: "Ctrl+X", disabled: !hasFile, onClick: () => void editorBridge.clipboardCut() },
      { label: "Copy", shortcut: "Ctrl+C", disabled: !hasFile, onClick: () => void editorBridge.clipboardCopy() },
      { label: "Paste", shortcut: "Ctrl+V", disabled: !hasFile, onClick: () => void editorBridge.clipboardPaste() },
      { type: "separator" },
      { label: "Find", shortcut: "Ctrl+F", disabled: !hasFile, onClick: () => editorBridge.runAction("actions.find") },
      { label: "Replace", shortcut: "Ctrl+H", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.startFindReplaceAction") },
      { type: "separator" },
      {
        label: "Find in Files",
        shortcut: "Ctrl+Shift+F",
        onClick: () => {
          setSearchReplaceOpen(false);
          setActivityView("search");
        },
      },
      {
        label: "Replace in Files",
        shortcut: "Ctrl+Shift+H",
        onClick: () => {
          setSearchReplaceOpen(true);
          setActivityView("search");
        },
      },
      { type: "separator" },
      { label: "Toggle Line Comment", shortcut: "Ctrl+/", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.commentLine") },
      { label: "Toggle Block Comment", shortcut: "Shift+Alt+A", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.blockComment") },
      {
        label: "Emmet: Expand Abbreviation",
        shortcut: "Tab",
        disabled: !hasFile,
        onClick: () => {
          if (!editorBridge.expandEmmetAbbreviation()) {
            setIdeNotice("Place cursor on an Emmet abbreviation (e.g. div.card or !).");
          }
        },
      },
    ],

    Selection: [
      { label: "Select All", shortcut: "Ctrl+A", disabled: !hasFile, onClick: () => editorBridge.selectAll() },
      { label: "Expand Selection", shortcut: "Shift+Alt+RightArrow", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.smartSelect.expand") },
      { label: "Shrink Selection", shortcut: "Shift+Alt+LeftArrow", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.smartSelect.shrink") },
      { type: "separator" },
      { label: "Copy Line Up", shortcut: "Shift+Alt+UpArrow", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.copyLinesUpAction") },
      { label: "Copy Line Down", shortcut: "Shift+Alt+DownArrow", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.copyLinesDownAction") },
      { label: "Move Line Up", shortcut: "Alt+UpArrow", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.moveLinesUpAction") },
      { label: "Move Line Down", shortcut: "Alt+DownArrow", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.moveLinesDownAction") },
      { label: "Duplicate Selection", disabled: !hasFile, onClick: () => editorBridge.duplicateSelection() },
      { type: "separator" },
      { label: "Add Cursor Above", shortcut: "Ctrl+Alt+UpArrow", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.insertCursorAbove") },
      { label: "Add Cursor Below", shortcut: "Ctrl+Alt+DownArrow", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.insertCursorBelow") },
      { label: "Add Cursors to Line Ends", shortcut: "Shift+Alt+I", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.insertCursorAtEndOfEachLineSelected") },
      { label: "Add Next Occurrence", shortcut: "Ctrl+D", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.addSelectionToNextFindMatch") },
      { label: "Add Previous Occurrence", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.addSelectionToPreviousFindMatch") },
      { label: "Select All Occurrences", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.selectHighlights") },
      { type: "separator" },
      {
        label: "Switch to Ctrl+Click for Multi-Cursor",
        checked: ctrlClickMultiCursor,
        onClick: () => setCtrlClickMultiCursor(!ctrlClickMultiCursor),
      },
      {
        label: "Column Selection Mode",
        checked: columnSelection,
        onClick: () => setColumnSelection(!columnSelection),
      },
    ],

    View: [
      { label: "Command Palette...", shortcut: "Ctrl+Shift+P", onClick: () => setCommandPaletteOpen(true) },
      { label: "Open View...", onClick: () => setCommandPaletteOpen(true) },
      { type: "separator" },
      {
        label: "Appearance",
        submenu: [
          {
            label: "Full Screen",
            shortcut: "F11",
            onClick: () => {
              if (!document.fullscreenElement) void document.documentElement.requestFullscreen().catch(() => {});
              else void document.exitFullscreen().catch(() => {});
            },
          },
          { label: "Primary Side Bar", shortcut: "Ctrl+B", checked: sidebarOpen, onClick: () => setSidebarOpen(!sidebarOpen) },
          { label: "Panel", shortcut: "Ctrl+J", checked: !bottomCollapsed, onClick: () => setBottomCollapsed(!bottomCollapsed) },
          { label: "Status Bar", checked: statusBarVisible, onClick: () => setStatusBarVisible(!statusBarVisible) },
          { label: "Minimap", checked: minimapEnabled, onClick: () => setMinimapEnabled(!minimapEnabled) },
        ],
      },
      {
        label: "Editor Layout",
        submenu: [
          { label: "Single Column", checked: !editorSplitRight, onClick: () => setEditorSplitRight(false) },
          { label: "Split Right", checked: editorSplitRight, onClick: () => setEditorSplitRight(true) },
        ],
      },
      { type: "separator" },
      { label: "Explorer", shortcut: "Ctrl+Shift+E", onClick: () => setActivityView("explorer") },
      { label: "Search", shortcut: "Ctrl+Shift+F", onClick: () => setActivityView("search") },
      { label: "Source Control", shortcut: "Ctrl+Shift+G", onClick: () => setActivityView("scm") },
      { label: "Run", shortcut: "Ctrl+Shift+D", onClick: () => setActivityView("debug") },
      { label: "Extensions", shortcut: "Ctrl+Shift+X", onClick: () => setActivityView("settings") },
      { label: "Testing", onClick: () => setActivityView("testing") },
      { type: "separator" },
      { label: "Problems", shortcut: "Ctrl+Shift+M", onClick: () => setBottomTabCode("errors") },
      { label: "Output", shortcut: "Ctrl+Shift+U", onClick: () => setBottomTabCode("output") },
      { label: "Debug Console", shortcut: "Ctrl+Shift+Y", onClick: () => setBottomTabCode("debug") },
      { label: "Terminal", shortcut: "Ctrl+`", onClick: () => setBottomTabCode("terminal") },
      { type: "separator" },
      { label: "Word Wrap", shortcut: "Alt+Z", checked: wordWrap, onClick: () => setWordWrap(!wordWrap) },
    ],

    Go: [
      {
        label: "Back",
        shortcut: "Alt+LeftArrow",
        onClick: () => {
          const cur = activeFilePath ? { path: activeFilePath, ...cursorPosition } : null;
          const prev = editorBridge.popBack(cur);
          if (prev) {
            selectFile(prev.path);
            setTimeout(() => editorBridge.revealLine(prev.line, prev.column), 40);
          } else {
            goBack();
          }
        },
      },
      {
        label: "Forward",
        shortcut: "Alt+RightArrow",
        disabled: !editorBridge.canGoForward(),
        onClick: () => {
          const next = editorBridge.popForward();
          if (next) {
            selectFile(next.path);
            setTimeout(() => editorBridge.revealLine(next.line, next.column), 40);
          }
        },
      },
      {
        label: "Last Edit Location",
        shortcut: "Ctrl+K Ctrl+Q",
        disabled: !editorBridge.getLastEditLocation(),
        onClick: () => {
          const loc = editorBridge.getLastEditLocation();
          if (loc) {
            selectFile(loc.path);
            setTimeout(() => editorBridge.revealLine(loc.line, loc.column), 40);
          }
        },
      },
      { type: "separator" },
      {
        label: "Switch Editor",
        submenu: openTabs.length
          ? openTabs.map((t) => ({
              label: t,
              checked: t === activeFilePath,
              onClick: () => selectFile(t),
            }))
          : [{ label: "No open editors", disabled: true }],
      },
      {
        label: "Switch Group",
        submenu: [
          { label: "Group 1 (Primary)", checked: true, onClick: () => editorBridge.focus() },
          { label: "Toggle Split Group", checked: editorSplitRight, onClick: () => setEditorSplitRight(!editorSplitRight) },
        ],
      },
      { type: "separator" },
      { label: "Go to File...", shortcut: "Ctrl+P", onClick: () => setCommandPaletteOpen(true) },
      { label: "Go to Symbol in Workspace...", shortcut: "Ctrl+T", onClick: () => setCommandPaletteOpen(true) },
      { type: "separator" },
      { label: "Go to Symbol in Editor...", shortcut: "Ctrl+Shift+O", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.quickOutline") },
      { label: "Go to Definition", shortcut: "F12", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.revealDefinition") },
      { label: "Go to Declaration", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.revealDeclaration") },
      { label: "Go to Type Definition", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.goToTypeDefinition") },
      { label: "Go to Implementations", shortcut: "Ctrl+F12", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.goToImplementation") },
      { label: "Go to References", shortcut: "Shift+F12", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.goToReferences") },
      { type: "separator" },
      { label: "Go to Line/Column...", shortcut: "Ctrl+G", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.gotoLine") },
      { label: "Go to Bracket", shortcut: "Ctrl+Shift+\\", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.jumpToBracket") },
      { type: "separator" },
      { label: "Next Problem", shortcut: "F8", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.marker.next") },
      { label: "Previous Problem", shortcut: "Shift+F8", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.marker.prev") },
      { type: "separator" },
      { label: "Next Change", shortcut: "Alt+F3", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.dirtydiff.next") },
      { label: "Previous Change", shortcut: "Shift+Alt+F3", disabled: !hasFile, onClick: () => editorBridge.runAction("editor.action.dirtydiff.previous") },
    ],

    Run: [
      { label: "Start Debugging", shortcut: "F5", disabled: !activeFilePath, onClick: () => void debugActiveFile() },
      { label: "Run Without Debugging", shortcut: "Ctrl+F5", disabled: !activeFilePath, onClick: () => void runActiveFile("run_extension") },
      { label: "Stop Debugging", shortcut: "Shift+F5", disabled: !isRunningCode && !isDebugging, onClick: () => void stopExecution() },
      { label: "Restart Debugging", shortcut: "Ctrl+Shift+F5", disabled: !isDebugging, onClick: () => void debugRestart() },
      { type: "separator" },
      { label: "Open Configurations", onClick: () => setActiveIdeModal("launch_config") },
      { label: "Add Configuration...", onClick: () => setActiveIdeModal("launch_config") },
      { type: "separator" },
      { label: "Step Over", shortcut: "F10", disabled: !debugPaused, onClick: () => debugStepOver() },
      { label: "Step Into", shortcut: "F11", disabled: !debugPaused, onClick: () => debugStepInto() },
      { label: "Step Out", shortcut: "Shift+F11", disabled: !debugPaused, onClick: () => debugStepOut() },
      { label: "Continue", shortcut: "F5", disabled: !debugPaused, onClick: () => debugContinue() },
      { type: "separator" },
      {
        label: "Toggle Breakpoint",
        shortcut: "F9",
        disabled: !activeFilePath,
        onClick: () => activeFilePath && toggleBreakpoint(activeFilePath, cursorPosition.line),
      },
      {
        label: "New Breakpoint",
        submenu: [
          {
            label: `Line Breakpoint at Line ${cursorPosition.line}`,
            disabled: !activeFilePath,
            onClick: () => activeFilePath && toggleBreakpoint(activeFilePath, cursorPosition.line),
          },
          {
            label: "Open Breakpoints Sidebar",
            onClick: () => setActivityView("debug"),
          },
        ],
      },
      { type: "separator" },
      { label: "Enable All Breakpoints", onClick: () => enableAllBreakpoints() },
      { label: "Disable All Breakpoints", onClick: () => disableAllBreakpoints() },
      { label: "Remove All Breakpoints", onClick: () => removeAllBreakpoints() },
      { type: "separator" },
      { label: "Install Additional Debuggers...", onClick: () => setActivityView("settings") },
    ],

    Terminal: [
      { label: "New Terminal (PowerShell)", shortcut: "Ctrl+Shift+`", onClick: () => useIdeStore.getState().createTerminalSession("powershell") },
      { label: "New Command Prompt (cmd)", onClick: () => useIdeStore.getState().createTerminalSession("cmd") },
      {
        label: "Split Terminal",
        shortcut: "Ctrl+Shift+5",
        onClick: () => {
          setTerminalSplitOpen(!terminalSplitOpen);
          setBottomTabCode("terminal");
        },
      },
      { label: "New Terminal Window", shortcut: "Ctrl+Shift+Alt+`", onClick: () => useIdeStore.getState().createTerminalSession("powershell") },
      { type: "separator" },
      { label: "Run Task...", onClick: () => setActiveIdeModal("tasks") },
      { label: "Run Build Task...", shortcut: "Ctrl+Shift+B", onClick: () => void runTerminalCommand("run") },
      {
        label: "Run Active File",
        disabled: !activeFilePath,
        onClick: () => void runTerminalCommand("run"),
      },
      {
        label: "Run Selected Text",
        disabled: !hasFile,
        onClick: () => void runSelectedCode(editorBridge.getSelectedText()),
      },
      { type: "separator" },
      { label: "Show Running Tasks...", disabled: !isRunningCode, onClick: () => setActiveIdeModal("process_explorer") },
      { label: "Restart Running Task...", disabled: !isRunningCode, onClick: () => void debugRestart() },
      { label: "Terminate Task...", disabled: !isRunningCode, onClick: () => void stopExecution() },
      { type: "separator" },
      { label: "Configure Tasks...", onClick: () => setActiveIdeModal("tasks") },
      { label: "Configure Default Build Task...", onClick: () => setActiveIdeModal("tasks") },
    ],

    Help: [
      { label: "Welcome", onClick: () => setActiveIdeModal("welcome") },
      { label: "Show All Commands", shortcut: "Ctrl+Shift+P", onClick: () => setCommandPaletteOpen(true) },
      { label: "Editor Playground", onClick: () => setActiveIdeModal("playground") },
      { label: "Open Walkthrough...", onClick: () => setActiveIdeModal("walkthrough") },
      { label: "Provide Feedback", onClick: () => setActiveIdeModal("feedback") },
      {
        label: "Download Diagnostics",
        onClick: () => {
          const diag = {
            app: "CourceLink Universal IDE",
            registry_version: "2026.12.1",
            active_project: activeProject?.name || localFolderName || null,
            active_file: activeFilePath,
            file_count: files.length,
            active_mode: activeMode,
            timestamp: new Date().toISOString(),
          };
          downloadFile("courcelink-diagnostics.json", JSON.stringify(diag, null, 2));
        },
      },
      { type: "separator" },
      { label: "View License", onClick: () => setActiveIdeModal("license") },
      { type: "separator" },
      {
        label: "Toggle Developer Tools",
        onClick: () => setActiveIdeModal("process_explorer"),
      },
      { label: "Open Process Explorer", onClick: () => setActiveIdeModal("process_explorer") },
      { type: "separator" },
      {
        label: "Check for Updates...",
        onClick: () => setIdeNotice("CourceLink Studio 2.0 (Registry 2026.12.1) is up to date."),
      },
      { type: "separator" },
      { label: "About", onClick: () => setActiveIdeModal("about") },
    ],
  };

  const menuNames = Object.keys(menus);

  return (
    <div ref={barRef} className="hidden lg:flex items-center gap-0.5 relative">
      <input
        ref={filePickerRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => void handleOpenLocalFileChange(e)}
      />
      <input
        ref={folderPickerRef}
        type="file"
        multiple
        {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
        className="hidden"
        onChange={(e) => {
          const fl = e.target.files;
          if (fl && fl.length > 0) {
            void openLocalFolderFromInput(fl);
          }
          e.target.value = "";
        }}
      />
      <input
        ref={workspacePickerRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => void handleOpenWorkspaceFileChange(e)}
      />

      {menuNames.map((name) => {
        const isOpen = openMenu === name;
        return (
          <div key={name} className="relative">
            <button
              type="button"
              onClick={() => {
                setOpenMenu(isOpen ? null : name);
                setHoveredSubmenu(null);
              }}
              onMouseEnter={() => {
                if (openMenu && openMenu !== name) {
                  setOpenMenu(name);
                  setHoveredSubmenu(null);
                }
              }}
              className={`px-2 py-1 rounded-[5px] text-[12.5px] font-medium transition ${
                isOpen
                  ? "bg-[#232834] text-[#f0f2f5]"
                  : "text-[#c9d1d9] hover:bg-[#181c24] hover:text-[#f0f2f5]"
              }`}
            >
              {name}
            </button>

            {isOpen && (
              <div className="absolute left-0 top-full mt-1 z-50 min-w-[260px] py-1.5 rounded-[8px] bg-[#11141a] border border-[#232834] shadow-2xl">
                {menus[name].map((item, idx) => {
                  if (item.type === "separator") {
                    return <div key={`sep-${idx}`} className="my-1 border-t border-[#232834]" />;
                  }
                  const hasSub = Boolean(item.submenu && item.submenu.length > 0);
                  const subKey = `${name}:${item.label}`;
                  const subOpen = hasSub && hoveredSubmenu === subKey;

                  return (
                    <div
                      key={`${item.label}-${idx}`}
                      className="relative"
                      onMouseEnter={() => setHoveredSubmenu(hasSub ? subKey : null)}
                    >
                      <button
                        type="button"
                        disabled={item.disabled}
                        onClick={() => {
                          if (hasSub || item.disabled) return;
                          setOpenMenu(null);
                          setHoveredSubmenu(null);
                          item.onClick?.();
                        }}
                        className={`w-full px-3 py-1.5 text-left text-[12.5px] flex items-center justify-between gap-4 transition ${
                          item.disabled
                            ? "text-[#8b949e]/45 cursor-not-allowed"
                            : "text-[#f0f2f5] hover:bg-[#F2B441] hover:text-[#0a0c10]"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
                            {item.checked && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </span>

                        {hasSub ? (
                          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-75" />
                        ) : (
                          item.shortcut && (
                            <span className="font-mono text-[11px] opacity-70 shrink-0">
                              {item.shortcut}
                            </span>
                          )
                        )}
                      </button>

                      {subOpen && item.submenu && (
                        <div className="absolute left-full top-0 ml-1 z-50 min-w-[220px] py-1.5 rounded-[8px] bg-[#11141a] border border-[#232834] shadow-2xl">
                          {item.submenu.map((sub, sIdx) => (
                            <button
                              key={`${sub.label}-${sIdx}`}
                              type="button"
                              disabled={sub.disabled}
                              onClick={() => {
                                if (sub.disabled) return;
                                setOpenMenu(null);
                                setHoveredSubmenu(null);
                                sub.onClick?.();
                              }}
                              className={`w-full px-3 py-1.5 text-left text-[12.5px] flex items-center justify-between gap-4 transition ${
                                sub.disabled
                                  ? "text-[#8b949e]/45 cursor-not-allowed"
                                  : "text-[#f0f2f5] hover:bg-[#F2B441] hover:text-[#0a0c10]"
                              }`}
                            >
                              <span className="flex items-center gap-2 truncate">
                                <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
                                  {sub.checked && <Check className="w-3.5 h-3.5" />}
                                </span>
                                <span className="truncate">{sub.label}</span>
                              </span>
                              {sub.shortcut && (
                                <span className="font-mono text-[11px] opacity-70 shrink-0">
                                  {sub.shortcut}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
