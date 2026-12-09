import { describe, expect, it } from "vitest";
import { splitTokensByLine, tokenizeCode } from "../syntax-highlight.js";

function assertLossless(code: string, lang: string) {
  const tokens = tokenizeCode(code, lang);
  const reconstructed = tokens.map((t) => t.value).join("");
  expect(reconstructed).toBe(code);
  return tokens;
}

describe("syntax-highlight", () => {
  it("tokenizes TypeScript losslessly with keywords, types, functions, strings, numbers, and comments", () => {
    const code = [
      "// Dispatch RPC command",
      'export async function dispatchPrompt(id: string, retries = 3): Promise<boolean> {',
      '  const payload = `cmd:${id}`;',
      "  return payload.length > retries;",
      "}",
    ].join("\n");

    const tokens = assertLossless(code, "ts");
    expect(tokens.some((t) => t.type === "comment" && t.value.includes("Dispatch RPC"))).toBe(true);
    expect(tokens.some((t) => t.type === "keyword" && t.value === "export")).toBe(true);
    expect(tokens.some((t) => t.type === "keyword" && t.value === "async")).toBe(true);
    expect(tokens.some((t) => t.type === "func" && t.value === "dispatchPrompt")).toBe(true);
    expect(tokens.some((t) => t.type === "type" && t.value === "string")).toBe(true);
    expect(tokens.some((t) => t.type === "type" && t.value === "Promise")).toBe(true);
    expect(tokens.some((t) => t.type === "number" && t.value === "3")).toBe(true);
    expect(tokens.some((t) => t.type === "string" && t.value.includes("cmd:"))).toBe(true);

    const lines = splitTokensByLine(tokens);
    expect(lines).toHaveLength(5);
  });

  it("tokenizes JSON keys vs string values, numbers, and booleans losslessly", () => {
    const code = '{\n  "type": "steer",\n  "attempt": 2,\n  "active": true,\n  "error": null\n}';
    const tokens = assertLossless(code, "json");

    expect(tokens.some((t) => t.type === "func" && t.value === '"type"')).toBe(true);
    expect(tokens.some((t) => t.type === "string" && t.value === '"steer"')).toBe(true);
    expect(tokens.some((t) => t.type === "number" && t.value === "2")).toBe(true);
    expect(tokens.some((t) => t.type === "keyword" && t.value === "true")).toBe(true);
    expect(tokens.some((t) => t.type === "keyword" && t.value === "null")).toBe(true);
  });

  it("tokenizes Bash commands, flags, env vars, strings, and comments losslessly", () => {
    const code = '# run tests\nexport NODE_ENV="test"\nnpm run test --watch=false && echo $NODE_ENV';
    const tokens = assertLossless(code, "bash");

    expect(tokens.some((t) => t.type === "comment" && t.value === "# run tests")).toBe(true);
    expect(tokens.some((t) => t.type === "keyword" && t.value === "export")).toBe(true);
    expect(tokens.some((t) => t.type === "func" && t.value === "npm")).toBe(true);
    expect(tokens.some((t) => t.type === "type" && t.value === "--watch=false")).toBe(true);
    expect(tokens.some((t) => t.type === "type" && t.value === "$NODE_ENV")).toBe(true);
    expect(tokens.some((t) => t.type === "string" && t.value === '"test"')).toBe(true);
  });

  it("tokenizes unified diff snippets into hunk, add, del, and metadata tokens losslessly", () => {
    const code = [
      "--- a/src/rpc.ts",
      "+++ b/src/rpc.ts",
      "@@ -10,3 +10,4 @@ function send()",
      " const x = 1;",
      "-return x;",
      "+return x + 1;",
    ].join("\n");

    const tokens = assertLossless(code, "diff");
    expect(tokens.some((t) => t.type === "diff-hunk" && t.value.startsWith("@@"))).toBe(true);
    expect(tokens.some((t) => t.type === "diff-del" && t.value.startsWith("-return"))).toBe(true);
    expect(tokens.some((t) => t.type === "diff-add" && t.value.startsWith("+return"))).toBe(true);
  });

  it("handles unterminated strings and comments safely while streaming without losing characters", () => {
    assertLossless('const msg = "still streaming', "ts");
    assertLossless("/* open comment\nline 2", "ts");
    assertLossless("SELECT id, name FROM sessions WHERE active = TRUE;", "sql");
    assertLossless(".card { color: var(--ink-primary); padding: 12px; }", "css");
    assertLossless('<div class="stage" data-live="true">hello</div>', "html");
  });
});
