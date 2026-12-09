import { describe, expect, it } from "vitest";
import { filterAndRankItems, fuzzyMatch } from "../../overlays/fuzzy.js";

describe("CommandPalette fuzzy matcher", () => {
  it("matches exact, prefix, and word-boundary subsequences with descending score order", () => {
    const exact = fuzzyMatch("compact", "compact");
    const prefix = fuzzyMatch("compact", "compact context");
    const midSubstring = fuzzyMatch("compact", "autocompact");
    const boundary = fuzzyMatch("cc", "Compact Context");
    const scattered = fuzzyMatch("cc", "arcane_mock");
    const miss = fuzzyMatch("xyz", "Compact Context");

    expect(exact.matched).toBe(true);
    expect(prefix.matched).toBe(true);
    expect(midSubstring.matched).toBe(true);
    expect(boundary.matched).toBe(true);
    expect(scattered.matched).toBe(true);
    expect(miss.matched).toBe(false);

    expect(exact.score).toBeGreaterThan(prefix.score);
    expect(prefix.score).toBeGreaterThan(midSubstring.score);
    expect(boundary.score).toBeGreaterThan(scattered.score);
  });

  it("returns exact 0-based matched character indices for highlight rendering", () => {
    const res = fuzzyMatch("st", "Switch Theme");
    expect(res.matched).toBe(true);
    // Word-boundary matcher prefers index 0 ('S') and index 7 ('T')
    expect(res.indices).toEqual([0, 7]);

    const sub = fuzzyMatch("theme", "Toggle Theme Dark/Light");
    expect(sub.matched).toBe(true);
    expect(sub.indices).toEqual([7, 8, 9, 10, 11]);
  });

  it("filters and ranks command palette items across title, subtitle, and keywords", () => {
    const items = [
      { id: "new", title: "New Session", subtitle: "Start fresh Pi session", keywords: ["create"] },
      { id: "theme", title: "Toggle Theme", subtitle: "Obsidian Dark / Atelier Light", keywords: ["appearance", "dark", "light"] },
      { id: "compact", title: "/compact", subtitle: "Summarize conversation context", keywords: ["slash", "trim"] },
      { id: "model", title: "claude-opus-4-6", subtitle: "anthropic · reasoning", keywords: ["switch model"] },
    ];

    // Empty query preserves original order
    const all = filterAndRankItems(items, "", {
      getTitle: (i) => i.title,
      getSubtitle: (i) => i.subtitle,
      getKeywords: (i) => i.keywords,
    });
    expect(all.map((r) => r.item.id)).toEqual(["new", "theme", "compact", "model"]);

    // Keyword/subtitle search finds Toggle Theme cleanly
    const lightResults = filterAndRankItems(items, "atelier", {
      getTitle: (i) => i.title,
      getSubtitle: (i) => i.subtitle,
      getKeywords: (i) => i.keywords,
    });
    expect(lightResults).toHaveLength(1);
    expect(lightResults[0]?.item.id).toBe("theme");
    expect(lightResults[0]?.subtitleIndices.length).toBe("atelier".length);

    // Subsequence match on slash command
    const slashResults = filterAndRankItems(items, "cmp", {
      getTitle: (i) => i.title,
      getSubtitle: (i) => i.subtitle,
      getKeywords: (i) => i.keywords,
    });
    expect(slashResults[0]?.item.id).toBe("compact");
  });
});
