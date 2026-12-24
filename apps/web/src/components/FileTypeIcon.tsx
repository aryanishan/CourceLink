"use client";

import React from "react";

// Authentic VS Code Seti-style file extension badges
export function FileTypeIcon({ filename, className = "" }: { filename: string; className?: string }) {
  const ext = filename.includes(".") ? filename.split(".").pop()?.toLowerCase() || "" : "";

  let label = "TXT";
  let color = "text-[#9da5b4]";

  switch (ext) {
    case "py":
    case "pyw":
      label = "PY";
      color = "text-[#519aba]";
      break;
    case "cpp":
    case "cc":
    case "cxx":
    case "hpp":
      label = "C++";
      color = "text-[#519aba]";
      break;
    case "c":
    case "h":
      label = "C";
      color = "text-[#519aba]";
      break;
    case "java":
      label = "J";
      color = "text-[#cc3e44]";
      break;
    case "js":
    case "mjs":
    case "cjs":
      label = "JS";
      color = "text-[#cbcb41]";
      break;
    case "ts":
    case "tsx":
      label = "TS";
      color = "text-[#519aba]";
      break;
    case "go":
      label = "GO";
      color = "text-[#519aba]";
      break;
    case "rs":
      label = "RS";
      color = "text-[#dea584]";
      break;
    case "html":
    case "htm":
      label = "<>";
      color = "text-[#e37933]";
      break;
    case "css":
      label = "#";
      color = "text-[#519aba]";
      break;
    case "sql":
      label = "SQL";
      color = "text-[#f5b041]";
      break;
    case "json":
      label = "{}";
      color = "text-[#cbcb41]";
      break;
    case "md":
      label = "M↓";
      color = "text-[#519aba]";
      break;
    case "php":
      label = "PHP";
      color = "text-[#a074c4]";
      break;
    case "rb":
      label = "RB";
      color = "text-[#cc3e44]";
      break;
  }

  return (
    <span
      className={`inline-flex items-center justify-center w-4 h-4 text-[9px] font-bold tracking-tighter shrink-0 select-none ${color} ${className}`}
    >
      {label}
    </span>
  );
}
