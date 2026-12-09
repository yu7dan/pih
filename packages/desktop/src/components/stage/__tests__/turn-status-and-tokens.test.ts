import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ToastStack } from "../../overlays/ExtensionUIHost.js";
import { shouldRenderTurnStatusBar, TurnStatusBar } from "../TurnStatusBar.js";
import type { StageLiveStatus } from "../types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const stylesDir = resolve(__dirname, "../../../styles");

function makeIdleStatus(overrides: Partial<StageLiveStatus> = {}): StageLiveStatus {
  return {
    phase: "idle",
    queuedSteers: [],
    queuedFollowUps: [],
    statusPills: [],
    widgets: [],
    ...overrides,
  };
}

describe("TurnStatusBar active-only visibility contract", () => {
  it("returns null when idle with empty queues and no widgets, even when historical usage or status pills exist", () => {
    const idleWithHistory = makeIdleStatus({
      usage: {
        input: 1200,
        output: 400,
        cacheRead: 0,
        cacheWrite: 0,
        totalTokens: 1600,
        cost: { input: 0.01, output: 0.02, cacheRead: 0, cacheWrite: 0, total: 0.03 },
      },
      contextPercent: 18,
      statusPills: [{ key: "git", text: "clean" }],
    });

    expect(shouldRenderTurnStatusBar(idleWithHistory)).toBe(false);
    const html = renderToStaticMarkup(
      createElement(TurnStatusBar, { liveStatus: idleWithHistory }),
    );
    expect(html).toBe("");
  });

  it("renders when streaming, compacting, retrying, queued, or displaying widgets", () => {
    expect(shouldRenderTurnStatusBar(makeIdleStatus({ phase: "streaming" }))).toBe(true);
    expect(shouldRenderTurnStatusBar(makeIdleStatus({ phase: "thinking" }))).toBe(true);
    expect(shouldRenderTurnStatusBar(makeIdleStatus({ phase: "tool" }))).toBe(true);
    expect(shouldRenderTurnStatusBar(makeIdleStatus({ phase: "compacting" }))).toBe(true);
    expect(shouldRenderTurnStatusBar(makeIdleStatus({ phase: "retrying" }))).toBe(true);
    expect(shouldRenderTurnStatusBar(makeIdleStatus({ queuedSteers: ["use strict mode"] }))).toBe(
      true,
    );
    expect(
      shouldRenderTurnStatusBar(makeIdleStatus({ queuedFollowUps: ["then run tests"] })),
    ).toBe(true);
    expect(
      shouldRenderTurnStatusBar(
        makeIdleStatus({ widgets: [{ key: "status", lines: ["watching"] }] }),
      ),
    ).toBe(true);

    const streamingHtml = renderToStaticMarkup(
      createElement(TurnStatusBar, {
        liveStatus: makeIdleStatus({ phase: "compacting" }),
      }),
    );
    expect(streamingHtml).toContain("Compacting context");

    const queuedHtml = renderToStaticMarkup(
      createElement(TurnStatusBar, {
        liveStatus: makeIdleStatus({ queuedSteers: ["focus on tests"] }),
      }),
    );
    expect(queuedHtml).toContain("focus on tests");
    expect(queuedHtml).not.toContain("Ready");
  });
});

describe("ToastStack Undo action contract", () => {
  it("renders tactile Undo action button inside toast when action is provided", () => {
    const html = renderToStaticMarkup(
      createElement(ToastStack, {
        toasts: [
          {
            id: "toast-1",
            message: "Moved session to trash.",
            notifyType: "info",
            createdAt: 1000,
            action: {
              label: "Undo",
              onClick: () => {},
            },
          },
        ],
        onDismiss: () => {},
      }),
    );

    expect(html).toContain("Moved session to trash.");
    expect(html).toContain("Undo");
    expect(html).toContain("pi-toast-action");
  });
});

describe("CSS token audit for stage.css and overlays.css", () => {
  const stageCss = readFileSync(resolve(stylesDir, "stage.css"), "utf8");
  const overlaysCss = readFileSync(resolve(stylesDir, "overlays.css"), "utf8");

  for (const [filename, css] of [
    ["stage.css", stageCss],
    ["overlays.css", overlaysCss],
  ] as const) {
    it(`${filename} contains ZERO hardcoded hex, rgb/rgba/hsl, or cubic-bezier literals`, () => {
      expect(css, `${filename} hardcoded hex`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(css, `${filename} hardcoded rgb/rgba`).not.toMatch(/\brgba?\s*\(/i);
      expect(css, `${filename} hardcoded hsl/hsla`).not.toMatch(/\bhsla?\s*\(/i);
      expect(css, `${filename} hardcoded cubic-bezier`).not.toMatch(/cubic-bezier\s*\(/i);
    });

    it(`${filename} contains ZERO legacy --surface-*, --ink-*, or --signal-* tokens`, () => {
      expect(css, `${filename} legacy --surface-`).not.toMatch(/--surface-/);
      expect(css, `${filename} legacy --ink-`).not.toMatch(/--ink-/);
      expect(css, `${filename} legacy --signal-`).not.toMatch(/--signal-/);
    });
  }

  it("stage.css consumes canonical Orca monochrome chat & diff tokens", () => {
    expect(stageCss).toContain("var(--chat-content-max-width)");
    expect(stageCss).toContain("var(--chat-user-surface)");
    expect(stageCss).toContain("var(--chat-user-border)");
    expect(stageCss).toContain("var(--chat-code-surface)");
    expect(stageCss).toContain("var(--chat-code-border)");
    expect(stageCss).toContain("var(--diff-added-bg)");
    expect(stageCss).toContain("var(--diff-removed-bg)");
  });

  it("overlays.css consumes Orca glassmorphic dialog & keyboard-selection tokens", () => {
    expect(overlaysCss).toContain("var(--dialog-surface)");
    expect(overlaysCss).toContain("var(--floating-border)");
    expect(overlaysCss).toContain("var(--shadow-floating)");
    expect(overlaysCss).toContain("var(--palette-selection-surface)");
    expect(overlaysCss).toContain("var(--palette-selection-ring)");
    expect(overlaysCss).toContain("var(--popover)");
  });
});
