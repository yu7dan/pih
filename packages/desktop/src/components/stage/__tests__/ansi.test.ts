import { describe, expect, it } from "vitest";
import { parseAnsi, parseAnsiLines, stripAnsi } from "../ansi.js";

describe("ansi SGR parser", () => {
  it("passes plain text through untouched", () => {
    const spans = parseAnsi("All 14 daemon tests passed.");
    expect(spans).toEqual([{ text: "All 14 daemon tests passed.", style: {} }]);
  });

  it("parses standard colors, bright colors, bold/dim/italic/underline, and resets", () => {
    const raw =
      "\x1b[1;32mPASS\x1b[0m \x1b[2mpackages/daemon\x1b[22m \x1b[3;4;91mWARN\x1b[m ok";
    const spans = parseAnsi(raw);

    expect(spans).toEqual([
      { text: "PASS", style: { bold: true, fg: "green" } },
      { text: " ", style: {} },
      { text: "packages/daemon", style: { dim: true } },
      { text: " ", style: {} },
      { text: "WARN", style: { italic: true, underline: true, fg: "bright-red" } },
      { text: " ok", style: {} },
    ]);
  });

  it("handles 256-color and truecolor SGR codes by mapping to mineral slots", () => {
    const raw = "\x1b[38;5;196merr\x1b[39m \x1b[38;2;40;210;120mok\x1b[0m";
    const spans = parseAnsi(raw);
    expect(spans).toHaveLength(3);
    expect(spans[0]?.text).toBe("err");
    expect(spans[0]?.style.fg).toBeDefined();
    expect(spans[1]).toEqual({ text: " ", style: {} });
    expect(spans[2]?.text).toBe("ok");
    expect(spans[2]?.style.fg).toBe("bright-green");
  });

  it("strips unknown CSI and OSC escape sequences safely without leaking raw escapes", () => {
    const raw = "\x1b]0;Window Title\x07\x1b[2K\x1b[1G\x1b[36mReady\x1b[0m\x1b[?25h";
    const spans = parseAnsi(raw);
    expect(spans).toEqual([{ text: "Ready", style: { fg: "cyan" } }]);
    expect(stripAnsi(raw)).toBe("Ready");
  });

  it("preserves SGR styles across line breaks and resolves carriage returns", () => {
    const raw = "\x1b[33mline one\nline two\x1b[0m\nold progress\r100% done";
    const lines = parseAnsiLines(raw);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toEqual([{ text: "line one", style: { fg: "yellow" } }]);
    expect(lines[1]).toEqual([{ text: "line two", style: { fg: "yellow" } }]);
    expect(lines[2]).toEqual([{ text: "100% done", style: {} }]);
  });
});
