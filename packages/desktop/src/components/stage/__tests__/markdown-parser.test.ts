import { describe, expect, it } from "vitest";
import { parseInline, parseMarkdown, sanitizeUrl } from "../markdown-parser.js";

describe("markdown-parser", () => {
  it("parses headings (H1-H4, clamping H5/H6 to H4) and paragraphs", () => {
    const md = [
      "# Title",
      "## Section",
      "### Subsection",
      "#### Detail",
      "###### Deep Heading",
      "",
      "A clear editorial paragraph.",
    ].join("\n");

    const blocks = parseMarkdown(md);
    expect(blocks).toHaveLength(6);
    expect(blocks[0]).toMatchObject({ type: "heading", level: 1 });
    expect(blocks[1]).toMatchObject({ type: "heading", level: 2 });
    expect(blocks[2]).toMatchObject({ type: "heading", level: 3 });
    expect(blocks[3]).toMatchObject({ type: "heading", level: 4 });
    expect(blocks[4]).toMatchObject({ type: "heading", level: 4 });
    expect(blocks[5]).toMatchObject({
      type: "paragraph",
      children: [{ type: "text", text: "A clear editorial paragraph." }],
    });
  });

  it("parses inline formatting: bold, italic, boldItalic, strike, inline code, links", () => {
    const nodes = parseInline(
      "Use **bold**, *italic*, ***both***, ~~old~~, `const x = 1`, and [Pi](https://pi.dev).",
    );
    expect(nodes.some((n) => n.type === "bold")).toBe(true);
    expect(nodes.some((n) => n.type === "italic")).toBe(true);
    expect(nodes.some((n) => n.type === "boldItalic")).toBe(true);
    expect(nodes.some((n) => n.type === "strike")).toBe(true);
    expect(nodes.some((n) => n.type === "code" && n.code === "const x = 1")).toBe(true);
    expect(
      nodes.some((n) => n.type === "link" && n.href === "https://pi.dev"),
    ).toBe(true);
  });

  it("sanitizes unsafe link protocols while allowing https/mailto/relative URLs", () => {
    expect(sanitizeUrl("https://example.com/docs")).toBe("https://example.com/docs");
    expect(sanitizeUrl("mailto:team@example.com")).toBe("mailto:team@example.com");
    expect(sanitizeUrl("#heading")).toBe("#heading");
    expect(sanitizeUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeUrl("data:text/html,<script>alert(1)</script>")).toBeNull();

    const unsafeLink = parseInline("[click me](javascript:alert(1))");
    expect(unsafeLink).toEqual([{ type: "text", text: "click me" }]);
  });

  it("parses GFM tables with alignments and inline formatting in cells", () => {
    const md = [
      "| Tool | Latency | Status |",
      "| :--- | :---: | ---: |",
      "| `edit` | **14ms** | ok |",
      "| `bash` | 312ms | `exit 0` |",
    ].join("\n");

    const blocks = parseMarkdown(md);
    expect(blocks).toHaveLength(1);
    const table = blocks[0];
    expect(table?.type).toBe("table");
    if (table?.type === "table") {
      expect(table.alignments).toEqual(["left", "center", "right"]);
      expect(table.headers).toHaveLength(3);
      expect(table.rows).toHaveLength(2);
      expect(table.rows[0]?.[0]).toEqual([{ type: "code", code: "edit" }]);
      expect(table.rows[0]?.[1]).toEqual([
        { type: "bold", children: [{ type: "text", text: "14ms" }] },
      ]);
    }
  });

  it("parses blockquotes, horizontal rules, ordered lists, nested lists, and task lists", () => {
    const md = [
      "> Architectural note",
      "> with second line",
      "",
      "---",
      "",
      "- [x] Build parser",
      "- [ ] Wire renderer",
      "  - Nested detail",
      "",
      "3. Third step",
      "4. Fourth step",
    ].join("\n");

    const blocks = parseMarkdown(md);
    expect(blocks.map((b) => b.type)).toEqual(["blockquote", "hr", "list", "list"]);

    const taskList = blocks[2];
    if (taskList?.type === "list") {
      expect(taskList.ordered).toBe(false);
      expect(taskList.items).toHaveLength(2);
      expect(taskList.items[0]?.checked).toBe(true);
      expect(taskList.items[1]?.checked).toBe(false);
      expect(taskList.items[1]?.blocks.some((b) => b.type === "list")).toBe(true);
    }

    const orderedList = blocks[3];
    if (orderedList?.type === "list") {
      expect(orderedList.ordered).toBe(true);
      expect(orderedList.start).toBe(3);
      expect(orderedList.items).toHaveLength(2);
    }
  });

  it("gracefully closes unclosed fenced code blocks while streaming", () => {
    const streamingChunk = [
      "Updating the bridge:",
      "",
      "```ts rpc-bridge.ts",
      "export function send(frame: string) {",
      "  return frame + '\\n';",
    ].join("\n");

    const blocks = parseMarkdown(streamingChunk);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]?.type).toBe("paragraph");
    expect(blocks[1]).toEqual({
      type: "code",
      language: "ts",
      meta: "rpc-bridge.ts",
      code: "export function send(frame: string) {\n  return frame + '\\n';",
      unclosed: true,
    });

    // Once the closing fence arrives, unclosed flips cleanly to false
    const completed = `${streamingChunk}\n}\n\`\`\``;
    const settledBlocks = parseMarkdown(completed);
    expect(settledBlocks[1]).toEqual({
      type: "code",
      language: "ts",
      meta: "rpc-bridge.ts",
      code: "export function send(frame: string) {\n  return frame + '\\n';\n}",
      unclosed: false,
    });
  });
});
