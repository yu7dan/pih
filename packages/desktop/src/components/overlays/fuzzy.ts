/**
 * Zero-dependency deterministic fuzzy matcher & scorer for CommandPalette and
 * ExtensionUIHost `select` filtering.
 *
 * Rewards:
 * - Exact matches and prefix matches
 * - Word-boundary matches (after space, `/`, `-`, `_`, `.`, `:`, or camelCase)
 * - Consecutive character runs
 * - Compact match spans and shorter targets
 */

export interface FuzzyMatchResult {
  matched: boolean;
  score: number;
  /** 0-based character indices in `target` that matched `query`. */
  indices: number[];
}

function isWordBoundary(target: string, index: number): boolean {
  if (index === 0) return true;
  const prev = target[index - 1]!;
  const cur = target[index]!;
  if (/[\s/\-_.:]/.test(prev)) return true;
  // camelCase transition (`aB`)
  if (prev >= "a" && prev <= "z" && cur >= "A" && cur <= "Z") return true;
  return false;
}

/**
 * Score a single `query` against a `target` string and return the matched character
 * indices for crisp highlight rendering.
 */
export function fuzzyMatch(query: string, target: string): FuzzyMatchResult {
  const qRaw = query.trim();
  if (qRaw.length === 0) {
    return { matched: true, score: 0, indices: [] };
  }

  const q = qRaw.toLowerCase();
  const t = target.toLowerCase();

  if (q.length > t.length) {
    return { matched: false, score: -Infinity, indices: [] };
  }

  // Exact match fast path
  if (t === q) {
    return {
      matched: true,
      score: 1000 - target.length * 0.1,
      indices: Array.from({ length: target.length }, (_, idx) => idx),
    };
  }

  // Substring match fast check for strong contiguous scoring
  const directIdx = t.indexOf(q);
  if (directIdx !== -1) {
    const indices = Array.from({ length: q.length }, (_, offset) => directIdx + offset);
    let score = 400 + q.length * 14;
    if (directIdx === 0) score += 180;
    else if (isWordBoundary(target, directIdx)) score += 90;
    score -= directIdx * 1.5;
    score -= (target.length - q.length) * 0.35;
    return { matched: true, score, indices };
  }

  // General subsequence match with boundary-aware greedy lookahead
  const indices: number[] = [];
  let qi = 0;
  let ti = 0;

  while (qi < q.length && ti < t.length) {
    const wanted = q[qi]!;
    // Prefer a word-boundary hit if one exists soon enough while still allowing remaining chars to match
    let chosen = -1;
    let firstHit = -1;

    for (let scan = ti; scan < t.length; scan++) {
      if (t[scan] === wanted) {
        if (firstHit === -1) firstHit = scan;
        if (isWordBoundary(target, scan) && canMatchRemainder(q, qi + 1, t, scan + 1)) {
          chosen = scan;
          break;
        }
      }
    }

    if (chosen === -1) {
      chosen = firstHit;
    }

    if (chosen === -1) {
      return { matched: false, score: -Infinity, indices: [] };
    }

    indices.push(chosen);
    qi++;
    ti = chosen + 1;
  }

  if (qi < q.length) {
    return { matched: false, score: -Infinity, indices: [] };
  }

  // Score the subsequence quality
  let score = 100;
  let consecutive = 0;

  for (let idx = 0; idx < indices.length; idx++) {
    const pos = indices[idx]!;
    const prevPos = idx > 0 ? indices[idx - 1]! : -2;

    if (pos === prevPos + 1) {
      consecutive++;
      score += 18 + consecutive * 4;
    } else {
      consecutive = 0;
      if (idx > 0) {
        score -= Math.min(18, (pos - prevPos - 1) * 1.5);
      }
    }

    if (pos === 0) {
      score += 40;
    } else if (isWordBoundary(target, pos)) {
      score += 24;
    }
  }

  const span = indices[indices.length - 1]! - indices[0]! + 1;
  score -= (span - q.length) * 0.75;
  score -= target.length * 0.2;

  return { matched: true, score, indices };
}

function canMatchRemainder(q: string, qStart: number, t: string, tStart: number): boolean {
  let qi = qStart;
  let ti = tStart;
  while (qi < q.length && ti < t.length) {
    if (q[qi] === t[ti]) qi++;
    ti++;
  }
  return qi === q.length;
}

export interface RankedFuzzyItem<T> {
  item: T;
  score: number;
  titleIndices: number[];
  subtitleIndices: number[];
}

export interface FuzzySearchAccessors<T> {
  getTitle: (item: T) => string;
  getSubtitle?: (item: T) => string | undefined;
  getKeywords?: (item: T) => string[] | undefined;
}

/**
 * Filter and rank a collection of items by fuzzy query, preserving original
 * order when the query is empty.
 */
export function filterAndRankItems<T>(
  items: readonly T[],
  query: string,
  accessors: FuzzySearchAccessors<T>,
): RankedFuzzyItem<T>[] {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    return items.map((item) => ({
      item,
      score: 0,
      titleIndices: [],
      subtitleIndices: [],
    }));
  }

  const ranked: Array<RankedFuzzyItem<T> & { originalIndex: number }> = [];

  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx]!;
    const title = accessors.getTitle(item);
    const subtitle = accessors.getSubtitle?.(item) ?? "";
    const keywords = accessors.getKeywords?.(item) ?? [];

    const titleMatch = fuzzyMatch(trimmed, title);
    const subtitleMatch = subtitle ? fuzzyMatch(trimmed, subtitle) : null;

    let bestKeywordScore = -Infinity;
    for (const kw of keywords) {
      const m = fuzzyMatch(trimmed, kw);
      if (m.matched && m.score > bestKeywordScore) {
        bestKeywordScore = m.score;
      }
    }

    const combinedTitleScore = titleMatch.matched ? titleMatch.score + 60 : -Infinity;
    const combinedSubScore = subtitleMatch && subtitleMatch.matched ? subtitleMatch.score : -Infinity;
    const combinedKwScore = bestKeywordScore > -Infinity ? bestKeywordScore - 15 : -Infinity;

    // Also allow multi-word queries split across title + subtitle (e.g. "model opus")
    let bestScore = Math.max(combinedTitleScore, combinedSubScore, combinedKwScore);
    if (bestScore === -Infinity && trimmed.includes(" ")) {
      const combined = `${title} ${subtitle} ${keywords.join(" ")}`;
      const fallback = fuzzyMatch(trimmed, combined);
      if (fallback.matched) {
        bestScore = fallback.score - 40;
      }
    }

    if (bestScore > -Infinity) {
      ranked.push({
        item,
        score: bestScore,
        titleIndices: titleMatch.matched ? titleMatch.indices : [],
        subtitleIndices: subtitleMatch && subtitleMatch.matched ? subtitleMatch.indices : [],
        originalIndex: idx,
      });
    }
  }

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.originalIndex - b.originalIndex;
  });

  return ranked.map(({ item, score, titleIndices, subtitleIndices }) => ({
    item,
    score,
    titleIndices,
    subtitleIndices,
  }));
}
