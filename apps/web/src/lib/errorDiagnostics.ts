export interface ErrorDiagnostic {
  hasError: boolean;
  errorType: string;
  errorLine: number | null;
  errorColumn: number | null;
  message: string;
  explanation: string;
  solutionSteps: string[];
  fixSnippet?: string;
}

/**
 * Extracts exact error line/column, classifies runtime/compiler errors across languages,
 * and produces actionable troubleshooting steps and fix suggestions.
 */
export function diagnoseExecutionError(
  stderr: string,
  stdout: string,
  targetPath = "",
  sourceCode = ""
): ErrorDiagnostic {
  const errRaw = (stderr || "").trim();
  const outRaw = (stdout || "").trim();
  const combined = [errRaw, outRaw].filter(Boolean).join("\n");

  const looksLikeError =
    errRaw.length > 0 ||
    /traceback \(most recent call last\)/i.test(outRaw) ||
    /^\s*(?:error|fatal error|exception|syntaxerror|nameerror|typeerror|valueerror|indexerror|keyerror|zerodivisionerror|attributeerror|referenceerror):/im.test(
      outRaw
    );

  if (!looksLikeError) {
    return {
      hasError: false,
      errorType: "",
      errorLine: null,
      errorColumn: null,
      message: "",
      explanation: "",
      solutionSteps: [],
    };
  }

  const text = errRaw || outRaw;
  let errorLine: number | null = null;
  let errorColumn: number | null = null;

  // 1. Parse Python tracebacks — prefer user/notebook cell lines over wrapper frames
  const pyMatches = Array.from(text.matchAll(/File\s+"([^"]+)",\s+line\s+(\d+)/g));
  if (pyMatches.length > 0) {
    const preferred =
      [...pyMatches].reverse().find((m) => m[1] === "<notebook-cell>" || !m[1].includes("_courcelink_")) ||
      pyMatches[pyMatches.length - 1];
    errorLine = Number(preferred[2]) || null;
  }

  // 2. Parse C/C++/Go/Rust compiler error locations: file.cpp:12:5: error: ...
  if (errorLine === null) {
    const gccMatch = /(?:^|\n)[^\n]*?:(\d+):(?:(\d+):)?\s*(?:fatal\s+)?error:/i.exec(text);
    if (gccMatch) {
      errorLine = Number(gccMatch[1]) || null;
      errorColumn = gccMatch[2] ? Number(gccMatch[2]) : null;
    }
  }

  // 3. Parse Java/JS/TS/SQL line numbers
  if (errorLine === null) {
    const genericLine =
      /\.java:(\d+)/i.exec(text) ||
      /:(\d+):(\d+)/.exec(text) ||
      /\bline\s+(\d+)\b/i.exec(text);
    if (genericLine) {
      errorLine = Number(genericLine[1]) || null;
      if (genericLine[2]) errorColumn = Number(genericLine[2]) || null;
    }
  }

  const lines = sourceCode ? sourceCode.replace(/\r\n/g, "\n").split("\n") : [];
  const offendingLine =
    errorLine && errorLine >= 1 && errorLine <= lines.length ? lines[errorLine - 1] : "";

  // Classify error & generate concrete solution steps
  const nameErr = /NameError:\s*name\s+'([^']+)'\s+is not defined/i.exec(text);
  if (nameErr) {
    const sym = nameErr[1];
    if (sym === "null" || sym === "undefined") {
      return {
        hasError: true,
        errorType: "NameError",
        errorLine,
        errorColumn,
        message: nameErr[0],
        explanation: `Python does not have a built-in '${sym}' keyword (unlike JSON or JavaScript).`,
        solutionSteps: [
          `Replace '${sym}' with Python's built-in None${errorLine ? ` on line ${errorLine}` : ""}.`,
          "If this was copied from a .ipynb JSON block, remove raw JSON wrapper lines or parse JSON via json.loads().",
        ],
        fixSnippet: offendingLine
          ? offendingLine.replace(new RegExp(`\\b${sym}\\b`, "g"), "None")
          : `value = None  # instead of ${sym}`,
      };
    }
    if (sym === "true" || sym === "false") {
      const cap = sym === "true" ? "True" : "False";
      return {
        hasError: true,
        errorType: "NameError",
        errorLine,
        errorColumn,
        message: nameErr[0],
        explanation: `Python booleans must be capitalized (${cap}), not lowercase '${sym}'.`,
        solutionSteps: [`Change '${sym}' to '${cap}'${errorLine ? ` on line ${errorLine}` : ""}.`],
        fixSnippet: offendingLine ? offendingLine.replace(new RegExp(`\\b${sym}\\b`, "g"), cap) : cap,
      };
    }
    return {
      hasError: true,
      errorType: "NameError",
      errorLine,
      errorColumn,
      message: nameErr[0],
      explanation: `Variable, function, or module '${sym}' was used before being defined or imported.`,
      solutionSteps: [
        `Define '${sym}' before referencing it${errorLine ? ` on line ${errorLine}` : ""}, or check for a typo in the identifier name.`,
        `If '${sym}' belongs to a module or earlier notebook cell, import or execute that cell first.`,
      ],
      fixSnippet: `${sym} = ...  # declare before use`,
    };
  }

  if (/SyntaxError|IndentationError|TabError/i.test(text)) {
    return {
      hasError: true,
      errorType: "Syntax / Indentation Error",
      errorLine,
      errorColumn,
      message: text.split("\n").pop()?.trim() || "Syntax error",
      explanation: "The parser encountered unexpected tokens, missing colons/brackets, or inconsistent indentation.",
      solutionSteps: [
        `Inspect line ${errorLine ?? "highlighted"} and the line immediately above it for unclosed (), [], {}, or quotes.`,
        "Check that blocks after if/for/def/class end with ':' and use consistent 4-space indentation.",
      ],
    };
  }

  const pyMod = /(?:ModuleNotFoundError|ImportError):\s*No module named\s+'([^']+)'/i.exec(text);
  if (pyMod) {
    return {
      hasError: true,
      errorType: "ModuleNotFoundError",
      errorLine,
      errorColumn,
      message: pyMod[0],
      explanation: `Python package '${pyMod[1]}' is not installed in the active environment.`,
      solutionSteps: [
        `Open the integrated Terminal and run: pip install ${pyMod[1]}`,
        "Verify module name spelling if it is a local workspace file.",
      ],
      fixSnippet: `pip install ${pyMod[1]}`,
    };
  }

  if (/ZeroDivisionError|division by zero/i.test(text)) {
    return {
      hasError: true,
      errorType: "ZeroDivisionError",
      errorLine,
      errorColumn,
      message: "Division or modulo by zero",
      explanation: "A denominator evaluated to 0 at runtime.",
      solutionSteps: [
        `Guard the divisor before dividing${errorLine ? ` on line ${errorLine}` : ""}: check if denom != 0.`,
      ],
      fixSnippet: "result = num / denom if denom != 0 else 0",
    };
  }

  if (/IndexError|ArrayIndexOutOfBoundsException|list index out of range/i.test(text)) {
    return {
      hasError: true,
      errorType: "Index Out of Bounds",
      errorLine,
      errorColumn,
      message: text.split("\n").pop()?.trim() || "Index out of bounds",
      explanation: "Tried to access an index >= length or < 0 in an array, vector, or list.",
      solutionSteps: [
        `Check loop boundaries (< n instead of <= n) and ensure index >= 0 && index < size${errorLine ? ` around line ${errorLine}` : ""}.`,
      ],
    };
  }

  if (/expected\s*['"]?;['"]?|expected\s+unqualified-id/i.test(text)) {
    return {
      hasError: true,
      errorType: "Missing Semicolon / Syntax Error",
      errorLine,
      errorColumn,
      message: text.split("\n").find((l) => /error:/i.test(l)) || text,
      explanation: "A statement is missing a trailing semicolon ';' or has an unmatched brace.",
      solutionSteps: [
        `Check line ${errorLine ?? "indicated"} (and the preceding statement) and add the missing ';'.`,
      ],
      fixSnippet: offendingLine ? `${offendingLine};` : undefined,
    };
  }

  const cppUndeclared = /error:\s*'([^']+)'\s+was not declared in this scope/i.exec(text);
  if (cppUndeclared) {
    const sym = cppUndeclared[1];
    return {
      hasError: true,
      errorType: "Undeclared Identifier (C/C++)",
      errorLine,
      errorColumn,
      message: cppUndeclared[0],
      explanation: `Identifier '${sym}' has not been declared or its header/namespace is missing.`,
      solutionSteps: [
        `Declare '${sym}' before line ${errorLine ?? "its usage"}, or prefix std::${sym} / add using namespace std;.`,
        "Ensure required headers like <iostream>, <vector>, <algorithm>, or <bits/stdc++.h> are included.",
      ],
    };
  }

  if (/undefined reference to/i.test(text)) {
    return {
      hasError: true,
      errorType: "Linker Error",
      errorLine,
      errorColumn,
      message: text.split("\n").find((l) => /undefined reference/i.test(l)) || "Undefined reference",
      explanation: "The compiler found a function declaration, but its implementation was missing at link time.",
      solutionSteps: [
        "Ensure main() is defined and any helper functions declared in headers also have function bodies.",
        "If splitting across multiple .cpp files, run via Terminal linking all implementation files together.",
      ],
    };
  }

  if (/TypeError|ValueError|AttributeError|KeyError|NullPointerException/i.test(text)) {
    const lastLine = text.split("\n").filter(Boolean).pop() || text;
    return {
      hasError: true,
      errorType: lastLine.split(":")[0] || "Runtime Type/Value Error",
      errorLine,
      errorColumn,
      message: lastLine,
      explanation: "An operation received a value of an unexpected type, null/None reference, or missing dictionary key.",
      solutionSteps: [
        `Check variable types and null/None checks around line ${errorLine ?? "highlighted"}.`,
        "Use print/debug statements or step debugging (F5) to inspect the variable value right before failure.",
      ],
    };
  }

  // Fallback general diagnostic
  const extHint = targetPath.split(".").pop()?.toLowerCase() || "";
  const conciseLine =
    text
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .pop() || text;

  return {
    hasError: true,
    errorType: extHint ? `${extHint.toUpperCase()} Execution Error` : "Execution Error",
    errorLine,
    errorColumn,
    message: conciseLine,
    explanation: "Execution stopped with a compiler or runtime error shown in the terminal output below.",
    solutionSteps: [
      errorLine
        ? `Open the file in Editor and inspect line ${errorLine} highlighted in red.`
        : "Review the highlighted error line and message in the Terminal block below.",
      "Verify variable declarations, imports/includes, input format, and syntax, then re-run.",
    ],
  };
}
