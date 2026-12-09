import { readdir, readFile, stat } from "node:fs/promises";
import { basename, extname, join, resolve } from "node:path";
import type {
  PiProviderAuthStatus,
  PiProviderAuthType,
  PiResourceItem,
  PiResourceScope,
  PiResourcesSnapshot,
} from "@pi-desktop/shared";

const EXTENSION_FILE_EXTS = new Set([".ts", ".js", ".mjs", ".cjs"]);
const PROMPT_FILE_EXTS = new Set([".md", ".txt"]);
const SENSITIVE_KEY_PATTERN = /(api[-_]?key|secret|token|password|passwd|auth|credential|bearer|private[-_]?key|cookie)/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Parse simple YAML frontmatter (`---\n...\n---`) for `name` and `description`.
 * Handles single-line strings, quoted values, and indented multiline block scalars.
 */
export function parseFrontmatter(content: string): { name?: string; description?: string } {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match?.[1]) return {};

  const block = match[1];
  const lines = block.split(/\r?\n/);
  const result: Record<string, string> = {};

  let currentKey: string | null = null;
  let multilineParts: string[] = [];

  const flushMultiline = () => {
    if (currentKey && multilineParts.length > 0) {
      result[currentKey] = multilineParts.join(" ").trim();
    }
    currentKey = null;
    multilineParts = [];
  };

  for (const line of lines) {
    if (currentKey && (/^\s+/.test(line) || line.trim() === "")) {
      const trimmed = line.trim();
      if (trimmed.length > 0) {
        multilineParts.push(trimmed);
      }
      continue;
    }

    flushMultiline();

    const kvMatch = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (!kvMatch) continue;
    const key = kvMatch[1]!.toLowerCase();
    const rawVal = kvMatch[2]!.trim();

    if (key !== "name" && key !== "description") continue;

    if (rawVal === "|" || rawVal === ">" || rawVal === "|-" || rawVal === ">-" || rawVal === "") {
      currentKey = key;
      multilineParts = [];
      continue;
    }

    let cleaned = rawVal;
    if (
      (cleaned.startsWith('"') && cleaned.endsWith('"') && cleaned.length >= 2) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'") && cleaned.length >= 2)
    ) {
      cleaned = cleaned.slice(1, -1);
    }
    if (cleaned.trim().length > 0) {
      result[key] = cleaned.trim();
    }
  }

  flushMultiline();

  const out: { name?: string; description?: string } = {};
  if (result.name) out.name = result.name;
  if (result.description) out.description = result.description;
  return out;
}

async function safeReadDir(dirPath: string) {
  try {
    return await readdir(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
}

async function safeReadText(filePath: string): Promise<string | null> {
  try {
    return await readFile(filePath, "utf8");
  } catch {
    return null;
  }
}

async function safeReadJson(filePath: string): Promise<unknown | null> {
  const text = await safeReadText(filePath);
  if (text === null) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    const s = await stat(filePath);
    return s.isFile();
  } catch {
    return false;
  }
}

async function scanSkillsDir(dirPath: string, scope: PiResourceScope): Promise<PiResourceItem[]> {
  const entries = await safeReadDir(dirPath);
  const items: PiResourceItem[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = join(dirPath, entry.name);

    if (entry.isDirectory() || entry.isSymbolicLink()) {
      const skillMdPath = join(fullPath, "SKILL.md");
      const content = await safeReadText(skillMdPath);
      if (content !== null) {
        const fm = parseFrontmatter(content);
        const item: PiResourceItem = {
          name: fm.name || entry.name,
          path: skillMdPath,
          scope,
          kind: "skill",
        };
        if (fm.description) item.description = fm.description;
        items.push(item);
      }
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      const content = await safeReadText(fullPath);
      const fm = content ? parseFrontmatter(content) : {};
      const item: PiResourceItem = {
        name: fm.name || basename(entry.name, ".md"),
        path: fullPath,
        scope,
        kind: "skill",
      };
      if (fm.description) item.description = fm.description;
      items.push(item);
    }
  }

  return items;
}

async function scanExtensionsDir(
  dirPath: string,
  scope: PiResourceScope,
): Promise<PiResourceItem[]> {
  const entries = await safeReadDir(dirPath);
  const items: PiResourceItem[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = join(dirPath, entry.name);

    if (entry.isFile() && EXTENSION_FILE_EXTS.has(extname(entry.name).toLowerCase())) {
      items.push({
        name: basename(entry.name, extname(entry.name)),
        path: fullPath,
        scope,
        kind: "extension",
      });
    } else if (entry.isDirectory() || entry.isSymbolicLink()) {
      const pkgJson = await safeReadJson(join(fullPath, "package.json"));
      const hasIndex =
        (await fileExists(join(fullPath, "index.ts"))) ||
        (await fileExists(join(fullPath, "index.js"))) ||
        (await fileExists(join(fullPath, "index.mjs")));

      if (pkgJson || hasIndex) {
        const pkgRec = isRecord(pkgJson) ? pkgJson : undefined;
        const item: PiResourceItem = {
          name: typeof pkgRec?.name === "string" && pkgRec.name.trim() ? pkgRec.name.trim() : entry.name,
          path: fullPath,
          scope,
          kind: "extension",
        };
        if (typeof pkgRec?.description === "string" && pkgRec.description.trim()) {
          item.description = pkgRec.description.trim();
        }
        items.push(item);
      }
    }
  }

  return items;
}

async function scanPromptsDir(dirPath: string, scope: PiResourceScope): Promise<PiResourceItem[]> {
  const entries = await safeReadDir(dirPath);
  const items: PiResourceItem[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".") || !entry.isFile()) continue;
    const ext = extname(entry.name).toLowerCase();
    if (!PROMPT_FILE_EXTS.has(ext)) continue;

    const fullPath = join(dirPath, entry.name);
    const content = await safeReadText(fullPath);
    const fm = content ? parseFrontmatter(content) : {};
    const item: PiResourceItem = {
      name: fm.name || basename(entry.name, ext),
      path: fullPath,
      scope,
      kind: "prompt",
    };
    if (fm.description) item.description = fm.description;
    items.push(item);
  }

  return items;
}

async function scanThemesDir(dirPath: string, scope: PiResourceScope): Promise<PiResourceItem[]> {
  const entries = await safeReadDir(dirPath);
  const items: PiResourceItem[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".") || !entry.isFile()) continue;
    if (extname(entry.name).toLowerCase() !== ".json") continue;

    const fullPath = join(dirPath, entry.name);
    const parsed = await safeReadJson(fullPath);
    const rec = isRecord(parsed) ? parsed : undefined;
    const item: PiResourceItem = {
      name:
        typeof rec?.name === "string" && rec.name.trim()
          ? rec.name.trim()
          : basename(entry.name, ".json"),
      path: fullPath,
      scope,
      kind: "theme",
    };
    if (typeof rec?.description === "string" && rec.description.trim()) {
      item.description = rec.description.trim();
    }
    items.push(item);
  }

  return items;
}

function classifyAuthEntry(value: unknown): { configured: boolean; authType: PiProviderAuthType } {
  if (typeof value === "string") {
    return { configured: value.trim().length > 0, authType: "api_key" };
  }
  if (!isRecord(value)) {
    return { configured: false, authType: "unknown" };
  }

  const declaredType = typeof value.type === "string" ? value.type.toLowerCase() : "";
  if (
    declaredType === "oauth" ||
    "refresh" in value ||
    "refreshToken" in value ||
    "refresh_token" in value ||
    "access" in value ||
    "accessToken" in value ||
    "access_token" in value
  ) {
    const hasCredential = Boolean(
      value.access ||
        value.accessToken ||
        value.access_token ||
        value.refresh ||
        value.refreshToken ||
        value.refresh_token,
    );
    return { configured: hasCredential, authType: "oauth" };
  }

  if (declaredType === "api_key" || "key" in value || "apiKey" in value || "api_key" in value) {
    const hasKey = Boolean(value.key || value.apiKey || value.api_key);
    return { configured: hasKey, authType: "api_key" };
  }

  const keys = Object.keys(value);
  return {
    configured: keys.length > 0,
    authType: keys.length > 0 ? "custom" : "unknown",
  };
}

/**
 * Recursively sanitize an arbitrary JSON object (e.g. `settings.json`), removing
 * any keys that look like credentials, tokens, or secrets.
 */
function redactSensitiveSettings(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveSettings(item));
  }
  if (!isRecord(value)) {
    return value;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      continue;
    }
    clean[k] = redactSensitiveSettings(v);
  }
  return clean;
}

function sortResources(items: PiResourceItem[]): PiResourceItem[] {
  return items.sort((a, b) => {
    if (a.scope !== b.scope) return a.scope === "project" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Inspect Pi ecosystem resources (skills, extensions, prompts, themes, provider auth
 * status, and sanitized Pi settings) from `<agentDir>` and optional `<cwd>/.pi`.
 *
 * SECURITY INVARIANT: Raw secrets, API keys, OAuth access/refresh tokens, and auth headers
 * are NEVER included in the returned snapshot.
 */
export async function inspectPiResources(
  agentDir: string,
  cwd?: string,
): Promise<PiResourcesSnapshot> {
  const resolvedAgentDir = resolve(agentDir);
  const projectPiDir = cwd && cwd.trim().length > 0 ? join(resolve(cwd), ".pi") : null;

  const [
    globalSkills,
    globalExtensions,
    globalPrompts,
    globalThemes,
    projectSkills,
    projectExtensions,
    projectPrompts,
    projectThemes,
    authRaw,
    modelsRaw,
    piSettingsRaw,
  ] = await Promise.all([
    scanSkillsDir(join(resolvedAgentDir, "skills"), "global"),
    scanExtensionsDir(join(resolvedAgentDir, "extensions"), "global"),
    scanPromptsDir(join(resolvedAgentDir, "prompts"), "global"),
    scanThemesDir(join(resolvedAgentDir, "themes"), "global"),
    projectPiDir ? scanSkillsDir(join(projectPiDir, "skills"), "project") : Promise.resolve([]),
    projectPiDir
      ? scanExtensionsDir(join(projectPiDir, "extensions"), "project")
      : Promise.resolve([]),
    projectPiDir ? scanPromptsDir(join(projectPiDir, "prompts"), "project") : Promise.resolve([]),
    projectPiDir ? scanThemesDir(join(projectPiDir, "themes"), "project") : Promise.resolve([]),
    safeReadJson(join(resolvedAgentDir, "auth.json")),
    safeReadJson(join(resolvedAgentDir, "models.json")),
    safeReadJson(join(resolvedAgentDir, "settings.json")),
  ]);

  const providersMap = new Map<string, PiProviderAuthStatus>();

  // 1. Inspect auth.json — extract ONLY provider name, configured boolean, and authType.
  if (isRecord(authRaw)) {
    for (const [provider, entry] of Object.entries(authRaw)) {
      if (!provider.trim()) continue;
      const status = classifyAuthEntry(entry);
      providersMap.set(provider, {
        provider,
        configured: status.configured,
        authType: status.authType,
      });
    }
  }

  // 2. Inspect models.json — extract ONLY provider name, model count, and whether apiKey is set.
  if (isRecord(modelsRaw) && isRecord(modelsRaw.providers)) {
    for (const [provider, providerCfg] of Object.entries(modelsRaw.providers)) {
      if (!provider.trim() || !isRecord(providerCfg)) continue;
      const modelCount = Array.isArray(providerCfg.models) ? providerCfg.models.length : undefined;
      const hasInlineKey =
        typeof providerCfg.apiKey === "string" && providerCfg.apiKey.trim().length > 0;
      const existing = providersMap.get(provider);

      if (existing) {
        if (modelCount !== undefined) existing.modelCount = modelCount;
        if (hasInlineKey && !existing.configured) {
          existing.configured = true;
          existing.authType = "api_key";
        }
      } else {
        const entry: PiProviderAuthStatus = {
          provider,
          configured: hasInlineKey,
          authType: hasInlineKey ? "api_key" : "custom",
        };
        if (modelCount !== undefined) entry.modelCount = modelCount;
        providersMap.set(provider, entry);
      }
    }
  }

  const providers = Array.from(providersMap.values()).sort((a, b) =>
    a.provider.localeCompare(b.provider),
  );

  const snapshot: PiResourcesSnapshot = {
    agentDir: resolvedAgentDir,
    skills: sortResources([...projectSkills, ...globalSkills]),
    extensions: sortResources([...projectExtensions, ...globalExtensions]),
    prompts: sortResources([...projectPrompts, ...globalPrompts]),
    themes: sortResources([...projectThemes, ...globalThemes]),
    providers,
  };

  if (isRecord(piSettingsRaw)) {
    snapshot.piSettings = redactSensitiveSettings(piSettingsRaw) as Record<string, unknown>;
  }

  return snapshot;
}
