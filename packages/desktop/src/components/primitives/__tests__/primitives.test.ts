import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  clampProgress,
  computeDampingRatio,
  computeRingSegments,
  getMorphButtonClickAction,
  getNextMenuIndex,
  getNextSegmentedValue,
  INSTANT_TRANSITION,
  resolveMorphButtonEffectiveState,
  resolveSpring,
  SPRING_CHECK,
  SPRING_GENTLE,
  SPRING_ODOMETER,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
  SPRINGS,
  TACTILE_TAP,
  tokenizeOdometerValue,
  type ContextMenuItem,
  type SegmentedOption,
} from "../index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const stylesDir = resolve(__dirname, "../../../styles");
const primitivesDir = resolve(__dirname, "..");

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, "");
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function extractCssBlock(css: string, selectorHeader: string): string {
  const startIndex = css.indexOf(selectorHeader);
  if (startIndex === -1) return "";
  const openBrace = css.indexOf("{", startIndex);
  if (openBrace === -1) return "";
  let depth = 0;
  for (let i = openBrace; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return css.slice(openBrace + 1, i);
      }
    }
  }
  return "";
}

function extractTokenValue(block: string, tokenName: string): string | null {
  const escaped = tokenName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = block.match(new RegExp(`${escaped}:\\s*([^;]+);`));
  return match?.[1]?.trim() ?? null;
}

describe("Yanis Lebzar spring presets & helpers", () => {
  it("exports calibrated non-bouncy spring presets matching spec", () => {
    expect(SPRING_SNAPPY).toEqual({
      type: "spring",
      stiffness: 520,
      damping: 36,
      mass: 0.8,
    });
    expect(SPRING_SMOOTH).toEqual({
      type: "spring",
      stiffness: 380,
      damping: 34,
      mass: 0.9,
    });
    expect(SPRING_GENTLE).toEqual({
      type: "spring",
      stiffness: 280,
      damping: 30,
      mass: 1,
    });
    expect(SPRING_ODOMETER).toEqual({
      type: "spring",
      stiffness: 420,
      damping: 32,
      mass: 0.7,
    });
    expect(SPRING_CHECK).toEqual({
      type: "spring",
      stiffness: 500,
      damping: 28,
      mass: 0.7,
    });
    expect(TACTILE_TAP).toEqual({ scale: 0.97 });

    // Every spring preset must stay crisp and well-damped (0.70 <= zeta <= 1.05)
    for (const preset of Object.values(SPRINGS)) {
      const zeta = computeDampingRatio(preset);
      expect(zeta).toBeGreaterThanOrEqual(0.7);
      expect(zeta).toBeLessThanOrEqual(1.05);
    }
  });

  it("degrades cleanly to INSTANT_TRANSITION when prefers-reduced-motion is active", () => {
    expect(resolveSpring(SPRING_SNAPPY, false)).toBe(SPRING_SNAPPY);
    expect(resolveSpring(SPRING_SNAPPY, null)).toBe(SPRING_SNAPPY);
    expect(resolveSpring(SPRING_SNAPPY, true)).toBe(INSTANT_TRANSITION);
  });
});

describe("OdometerNumber digit tokenization", () => {
  it("right-aligns integer digit slot keys so 9 -> 10 rolls the units place in-place", () => {
    const nine = tokenizeOdometerValue(9);
    const ten = tokenizeOdometerValue(10);

    expect(nine).toEqual([{ kind: "digit", char: "9", slotKey: "int-0" }]);
    expect(ten).toEqual([
      { kind: "digit", char: "1", slotKey: "int-1" },
      { kind: "digit", char: "0", slotKey: "int-0" },
    ]);
  });

  it("preserves stable decimal, comma, sign, and suffix slots", () => {
    const tokens = tokenizeOdometerValue("1,248.5");
    expect(tokens).toEqual([
      { kind: "digit", char: "1", slotKey: "int-3" },
      { kind: "static", char: ",", slotKey: "comma-3" },
      { kind: "digit", char: "2", slotKey: "int-2" },
      { kind: "digit", char: "4", slotKey: "int-1" },
      { kind: "digit", char: "8", slotKey: "int-0" },
      { kind: "static", char: ".", slotKey: "decimal-dot" },
      { kind: "digit", char: "5", slotKey: "frac-0" },
    ]);
  });

  it("handles negative values, trailing units, and empty strings cleanly", () => {
    expect(tokenizeOdometerValue("")).toEqual([]);

    const duration = tokenizeOdometerValue("4.2s");
    expect(duration.map((t) => [t.kind, t.char, t.slotKey])).toEqual([
      ["digit", "4", "int-0"],
      ["static", ".", "decimal-dot"],
      ["digit", "2", "frac-0"],
      ["static", "s", "post-0-s"],
    ]);

    const negative = tokenizeOdometerValue("-12");
    expect(negative[0]).toEqual({
      kind: "static",
      char: "-",
      slotKey: "pre-0--",
    });
    expect(negative[1]).toEqual({
      kind: "digit",
      char: "1",
      slotKey: "int-1",
    });
    expect(negative[2]).toEqual({
      kind: "digit",
      char: "2",
      slotKey: "int-0",
    });
  });
});

describe("SegmentedControl keyboard navigation contract", () => {
  const options: readonly SegmentedOption<"unified" | "split" | "raw">[] = [
    { value: "unified", label: "Unified" },
    { value: "split", label: "Split", disabled: true },
    { value: "raw", label: "Raw" },
  ];

  it("skips disabled options and wraps cleanly on next/prev/first/last", () => {
    expect(getNextSegmentedValue(options, "unified", "next")).toBe("raw");
    expect(getNextSegmentedValue(options, "raw", "next")).toBe("unified");
    expect(getNextSegmentedValue(options, "unified", "prev")).toBe("raw");
    expect(getNextSegmentedValue(options, "raw", "first")).toBe("unified");
    expect(getNextSegmentedValue(options, "unified", "last")).toBe("raw");
  });
});

describe("MorphButton state & two-step confirmation contract", () => {
  it("enters inline confirm state on first click when requireConfirm is true, then executes on second click", () => {
    expect(resolveMorphButtonEffectiveState("idle", false)).toBe("idle");
    expect(resolveMorphButtonEffectiveState("idle", true)).toBe("confirm");
    expect(resolveMorphButtonEffectiveState("loading", true)).toBe("loading");

    expect(getMorphButtonClickAction("idle", true, false)).toBe(
      "enter-confirm",
    );
    expect(getMorphButtonClickAction("confirm", true, false)).toBe("execute");
    expect(getMorphButtonClickAction("idle", false, false)).toBe("execute");
  });

  it("blocks clicks while loading or disabled", () => {
    expect(getMorphButtonClickAction("loading", false, false)).toBe("ignore");
    expect(getMorphButtonClickAction("idle", false, true)).toBe("ignore");
    expect(getMorphButtonClickAction("confirm", true, true)).toBe("ignore");
  });
});

describe("ProgressRing geometry helpers", () => {
  it("clamps invalid and out-of-range progress cleanly to [0, 1]", () => {
    expect(clampProgress(-0.5)).toBe(0);
    expect(clampProgress(1.8)).toBe(1);
    expect(clampProgress(Number.NaN)).toBe(0);
    expect(clampProgress(0.42)).toBe(0.42);
  });

  it("computes discrete segmented arc fractions accurately", () => {
    const arcs = computeRingSegments(0.5, 4, 8, 2);
    expect(arcs).toHaveLength(4);
    expect(arcs.map((a) => a.filledFraction)).toEqual([1, 1, 0, 0]);

    const partial = computeRingSegments(0.375, 4, 8, 2);
    expect(partial.map((a) => Number(a.filledFraction.toFixed(3)))).toEqual([
      1, 0.5, 0, 0,
    ]);
  });
});

describe("ContextMenu keyboard navigation helper", () => {
  const noop = () => {};
  const items: readonly ContextMenuItem[] = [
    { type: "label", id: "grp", label: "Session" },
    { id: "copy", label: "Copy", onSelect: noop },
    { type: "separator", id: "sep" },
    { id: "disabled", label: "Disabled", disabled: true, onSelect: noop },
    { id: "delete", label: "Delete", destructive: true, onSelect: noop },
  ];

  it("skips labels, separators, and disabled items across all navigation directions", () => {
    expect(getNextMenuIndex(items, -1, "first")).toBe(1);
    expect(getNextMenuIndex(items, -1, "last")).toBe(4);
    expect(getNextMenuIndex(items, 1, "next")).toBe(4);
    expect(getNextMenuIndex(items, 4, "next")).toBe(1);
    expect(getNextMenuIndex(items, 1, "prev")).toBe(4);
  });
});

describe("Orca MIT monochrome CSS token audit (zero warm cast / zero AI slop)", () => {
  const tokensCss = readFileSync(resolve(stylesDir, "tokens.css"), "utf8");
  const motionCss = readFileSync(resolve(stylesDir, "motion.css"), "utf8");
  const primitivesCss = readFileSync(
    resolve(primitivesDir, "primitives.css"),
    "utf8",
  );

  it("imports @fontsource-variable/geist and configures Geist Variable as primary sans font", () => {
    expect(tokensCss).toContain('@import "@fontsource-variable/geist";');
    expect(tokensCss).toContain("--font-sans: 'Geist Variable'");
  });

  it("enforces exact Orca MIT pure neutral monochrome base tokens in Light & Dark modes", () => {
    const lightBlock = extractCssBlock(tokensCss, ':root,\n[data-theme="light"]');
    const darkBlock = extractCssBlock(tokensCss, '[data-theme="dark"],\n.dark');

    expect(lightBlock.length).toBeGreaterThan(200);
    expect(darkBlock.length).toBeGreaterThan(200);

    const expectedLightNeutrals: Record<string, string> = {
      "--background": "#ffffff",
      "--foreground": "#0a0a0a",
      "--shell-frame": "#f5f5f5",
      "--sidebar": "#f5f5f5",
      "--sidebar-elevated": "#fafafa",
      "--sidebar-accent": "#eaeaea",
      "--sidebar-border": "#e5e5e5",
      "--sidebar-section-divider": "#d4d4d8",
      "--card": "#ffffff",
      "--popover": "#ffffff",
      "--primary": "#171717",
      "--primary-foreground": "#fafafa",
      "--secondary": "#f5f5f5",
      "--muted": "#f5f5f5",
      "--muted-foreground": "#696969",
      "--accent": "#f2f2f2",
      "--border": "#e5e5e5",
      "--border-strong": "#d4d4d4",
      "--ring": "#a1a1a1",
      "--editor-surface": "#ffffff",
    };

    const expectedDarkNeutrals: Record<string, string> = {
      "--background": "#0a0a0a",
      "--foreground": "#f0f0f0",
      "--shell-frame": "#0f0f0f",
      "--sidebar": "#141414",
      "--sidebar-elevated": "#1b1b1b",
      "--sidebar-accent": "#242424",
      "--card": "#141414",
      "--popover": "#171717",
      "--primary": "#ededed",
      "--primary-foreground": "#141414",
      "--secondary": "#222222",
      "--muted": "#202020",
      "--muted-foreground": "#9e9e9e",
      "--accent": "#2a2a2a",
      "--ring": "#737373",
      "--editor-surface": "#121212",
    };

    for (const [token, expectedHex] of Object.entries(expectedLightNeutrals)) {
      const actual = extractTokenValue(lightBlock, token);
      expect(actual, `Light token ${token}`).toBe(expectedHex);
      const [r, g, b] = parseHexRgb(expectedHex);
      expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(4);
    }

    for (const [token, expectedHex] of Object.entries(expectedDarkNeutrals)) {
      const actual = extractTokenValue(darkBlock, token);
      expect(actual, `Dark token ${token}`).toBe(expectedHex);
      const [r, g, b] = parseHexRgb(expectedHex);
      expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(4);
    }
  });

  it("contains zero rejected Vernier & Folio warm parchment, brass, or ochre hex codes", () => {
    const rejectedHexes = [
      "#f7f5f0",
      "#edeae3",
      "#fdfcfa",
      "#df9a57",
      "#b3621e",
      "#e87a5d",
      "#c84b2a",
      "#d8ae5e",
      "#111110",
      "#161614",
      "#1d1c1a",
      "#efece6",
    ];
    const combined = `${tokensCss}\n${motionCss}\n${primitivesCss}`.toLowerCase();
    for (const hex of rejectedHexes) {
      expect(combined, `Rejected warm/brass color ${hex}`).not.toContain(hex);
    }
  });

  it("uses zero hardcoded hex literals in primitives.css (strictly CSS custom properties)", () => {
    expect(primitivesCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it("contains zero legacy Phase 1 compatibility aliases and preserves canonical motion tokens", () => {
    const legacyTokens = [
      "--surface-0",
      "--surface-1",
      "--surface-2",
      "--ink-primary",
      "--ink-secondary",
      "--signal-accent",
      "--signal-thinking",
      "--signal-live",
      "--signal-steer",
      "--canvas-measure",
      "--composer-max-width",
    ];
    const combined = `${tokensCss}\n${motionCss}`;
    for (const token of legacyTokens) {
      expect(combined, `Legacy alias ${token} should be removed`).not.toContain(`${token}:`);
    }

    const requiredMotionTokens = [
      "--dur-instant",
      "--dur-micro",
      "--dur-standard",
      "--dur-spatial",
      "--ease-out-expo",
      "--ease-out-quart",
    ];
    for (const token of requiredMotionTokens) {
      expect(motionCss, `Missing motion token ${token}`).toContain(`${token}:`);
    }
  });
});
