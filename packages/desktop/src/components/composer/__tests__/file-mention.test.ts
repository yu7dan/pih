import { describe, expect, it } from "vitest";
import {
  applyFileMentionReplacement,
  extractFileMentionTrigger,
  extractSlashTrigger,
  insertFilePathIntoDraft,
} from "../file-mention.js";

describe("@file mention trigger extraction", () => {
  it("extracts bare @ and partial queries at start of draft", () => {
    expect(extractFileMentionTrigger("@", 1)).toEqual({
      query: "",
      startIndex: 0,
      endIndex: 1,
    });
    expect(extractFileMentionTrigger("@src/app", 8)).toEqual({
      query: "src/app",
      startIndex: 0,
      endIndex: 8,
    });
  });

  it("extracts @file mid-sentence after whitespace or opening punctuation", () => {
    const draft = "Please inspect @packages/desktop/src/App.tsx for issues";
    const end = "Please inspect @packages/desktop/src/App.tsx".length;
    expect(extractFileMentionTrigger(draft, end)).toEqual({
      query: "packages/desktop/src/App.tsx",
      startIndex: 15,
      endIndex: end,
    });

    expect(extractFileMentionTrigger("See (@tokens", 12)).toEqual({
      query: "tokens",
      startIndex: 5,
      endIndex: 12,
    });
  });

  it("ignores email addresses and tokens separated by whitespace", () => {
    expect(extractFileMentionTrigger("alice@example.com", 17)).toBeNull();
    expect(extractFileMentionTrigger("check @src/app.ts next", 22)).toBeNull();
    expect(extractFileMentionTrigger("hello world", 5)).toBeNull();
    expect(extractFileMentionTrigger("@foo", 0)).toBeNull();
  });
});

describe("@file mention replacement & draft insertion", () => {
  it("replaces @query with @relativePath and a single trailing space", () => {
    const text = "Check @src/tok please";
    const trigger = extractFileMentionTrigger(text, 14);
    expect(trigger).not.toBeNull();

    const result = applyFileMentionReplacement(
      text,
      trigger!,
      "packages/desktop/src/styles/tokens.css",
    );
    // Notice ` please` already starts with a space, so no double space is added
    expect(result.nextText).toBe(
      "Check @packages/desktop/src/styles/tokens.css please",
    );
    expect(result.nextCursor).toBe(
      "Check @packages/desktop/src/styles/tokens.css ".length,
    );
  });

  it("appends trailing space when replacing at end of input and quotes paths with spaces", () => {
    const text = "Read @my";
    const trigger = extractFileMentionTrigger(text, text.length)!;

    const simple = applyFileMentionReplacement(text, trigger, "src/index.ts");
    expect(simple.nextText).toBe("Read @src/index.ts ");
    expect(simple.nextCursor).toBe(simple.nextText.length);

    const spaced = applyFileMentionReplacement(text, trigger, "docs/design spec.md");
    expect(spaced.nextText).toBe('Read @"docs/design spec.md" ');
    expect(spaced.nextCursor).toBe(spaced.nextText.length);
  });

  it("extracts leading /slash triggers cleanly", () => {
    expect(extractSlashTrigger("/")).toBe("");
    expect(extractSlashTrigger("/Comp")).toBe("comp");
    expect(extractSlashTrigger("/compact now")).toBeNull();
    expect(extractSlashTrigger("/compact\nnext")).toBeNull();
    expect(extractSlashTrigger("not a /cmd")).toBeNull();
  });

  it("inserts external file paths cleanly into empty or non-empty drafts", () => {
    expect(insertFilePathIntoDraft("", "src/App.tsx")).toBe("@src/App.tsx ");
    expect(insertFilePathIntoDraft("Explain", "src/App.tsx")).toBe(
      "Explain @src/App.tsx ",
    );
    expect(insertFilePathIntoDraft("Explain ", "docs/a b.md")).toBe(
      'Explain @"docs/a b.md" ',
    );
  });
});
