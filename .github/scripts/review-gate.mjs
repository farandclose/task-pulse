const VENDOR_PATTERNS = [
  ['anthropic', /\b(anthropic|claude|opus|sonnet|haiku|fable)\b/i],
  ['openai', /\b(openai|codex|astra|chatgpt|gpt-\d+)\b/i],
  ['google', /\b(google|gemini|neon|helium|hydrogen|carbon|antigravity)\b/i],
];

const REVIEW_HEADER_RE =
  /^\s*\*\*Tier:\*\*\s*[^|\r\n]+\|\s*\*\*Round:\*\*\s*[^|\r\n]+\|\s*\*\*Reviewed SHA:\*\*\s*([0-9a-f]{7,40})\s*\|\s*\*\*Reviewer:\*\*\s*([^\r\n()]+?\s*\([a-z0-9][a-z0-9 _-]*\))\s*$/im;

const DISPOSITION_HEADER_RE =
  /^\s*(?:\*\*PM Disposition\*\*|\*\*PM Disposition:\*\*|PM Disposition:)\s*\|\s*\*\*(?:Reviewed )?SHA:\*\*\s*([0-9a-f]{7,40})\b/im;

function truncate(text, maxLen = 140) {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 3)}...`;
}

export function isOrdinaryDocPath(filePath) {
  if (typeof filePath !== 'string' || filePath.length === 0) return false;
  const normalized = filePath.replace(/\\/g, '/');
  if (normalized.startsWith('/') || normalized.startsWith('./')) return false;
  const segments = normalized.split('/');
  if (segments.some((seg) => seg === '' || seg === '.' || seg === '..')) return false;
  if (!/^docs\//i.test(normalized)) return false;
  if (/^docs\/workflow(\/|$)/i.test(normalized)) return false;
  return /\.md$/i.test(normalized);
}

export function isAutoPassDocsOnly(files) {
  if (!Array.isArray(files) || files.length === 0) return false;
  const allPaths = [];
  for (const file of files) {
    if (!file || typeof file.filename !== 'string') return false;
    allPaths.push(file.filename);
    if (typeof file.previous_filename === 'string' && file.previous_filename.length > 0) {
      allPaths.push(file.previous_filename);
    }
  }
  return allPaths.length > 0 && allPaths.every(isOrdinaryDocPath);
}

export function shaMatches(candidate, headSha) {
  if (typeof candidate !== 'string' || typeof headSha !== 'string') return false;
  const cand = candidate.trim().toLowerCase();
  const head = headSha.trim().toLowerCase();
  if (!/^[0-9a-f]{7,40}$/.test(cand)) return false;
  if (!/^[0-9a-f]{7,40}$/.test(head)) return false;
  return head.startsWith(cand);
}

export function detectVendorFamilies(text) {
  const families = new Set();
  if (typeof text !== 'string' || text.trim().length === 0) return families;
  for (const [family, pattern] of VENDOR_PATTERNS) {
    if (pattern.test(text)) families.add(family);
  }
  return families;
}

export function extractBuilderModel(prBody) {
  if (typeof prBody !== 'string') return '';
  const match = prBody.match(/^\s*(?:\*\*Builder model:\*\*|Builder model:)\s*(.+?)\s*$/im);
  if (!match) return '';
  return match[1].replace(/\s+/g, ' ').trim();
}

export function parseVerdict(body) {
  if (typeof body !== 'string') return null;
  const inlineMatch = body.match(/^\s*(?:\*\*Verdict:\*\*|Verdict:)\s*\*{0,2}(Merge|Fix First|Needs PM Call)\b/im);
  if (inlineMatch) return inlineMatch[1];

  const sectionMatch = body.match(/^#{1,3}\s*Verdict\s*\r?\n+([\s\S]*?)(?:\r?\n#{1,3}\s|$)/im);
  if (sectionMatch) {
    const firstNonEmpty = sectionMatch[1]
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0);
    if (firstNonEmpty) {
      const verdictMatch = firstNonEmpty.match(/^\*{0,2}(Merge|Fix First|Needs PM Call)\b/i);
      if (verdictMatch) return verdictMatch[1];
    }
  }
  return null;
}

function normalizeVerdict(raw) {
  const lower = String(raw || '').toLowerCase();
  if (lower === 'merge') return 'Merge';
  if (lower === 'fix first') return 'Fix First';
  if (lower === 'needs pm call') return 'Needs PM Call';
  return null;
}

function commentSortKey(comment) {
  const ts = Date.parse(comment?.updated_at || comment?.created_at || '');
  return {
    ts: Number.isFinite(ts) ? ts : 0,
    id: Number.isFinite(Number(comment?.id)) ? Number(comment.id) : 0,
  };
}

export function evaluateReviewGate({
  headSha,
  prBody,
  files,
  comments,
  deletedCommentId = null,
}) {
  if (!Array.isArray(files) || files.length === 0) {
    return {
      state: 'failure',
      description: 'Review gate failed closed: PR file list is empty.',
      reason: 'Empty changed-file list cannot auto-pass.',
    };
  }

  if (isAutoPassDocsOnly(files)) {
    return {
      state: 'success',
      description: truncate(
        `Auto-pass: ${files.length} ordinary docs/ Markdown file(s) changed; no review gate required.`,
      ),
      reason: 'All changed files are ordinary Markdown docs under docs/ (outside docs/workflow/).',
    };
  }

  const builderModel = extractBuilderModel(prBody);
  if (!builderModel) {
    return {
      state: 'failure',
      description: 'Builder model missing from PR description. Add it to pass review gate.',
      reason: 'PR description is missing a Builder model field.',
    };
  }

  const builderFamilies = detectVendorFamilies(builderModel);
  if (builderFamilies.size === 0) {
    return {
      state: 'failure',
      description: truncate(`Builder model unrecognized (${builderModel}). Update PR description.`),
      reason: `Could not map Builder model "${builderModel}" to a known vendor family.`,
    };
  }
  if (builderFamilies.size > 1) {
    return {
      state: 'failure',
      description: 'Builder model names multiple vendor families. Declare one builder family.',
      reason: `Builder model "${builderModel}" matched multiple families: ${[...builderFamilies].join(', ')}.`,
    };
  }

  const builderFamily = [...builderFamilies][0];
  const filteredComments = (Array.isArray(comments) ? comments : []).filter((comment) => {
    if (!comment || typeof comment.body !== 'string') return false;
    if (deletedCommentId !== null && Number(comment.id) === Number(deletedCommentId)) {
      return false;
    }
    return true;
  });

  const matchingSignals = [];
  let sawSameFamily = false;

  for (const comment of filteredComments) {
    const dispositionMatch = comment.body.match(DISPOSITION_HEADER_RE);
    if (dispositionMatch && shaMatches(dispositionMatch[1], headSha)) {
      matchingSignals.push({
        kind: 'disposition',
        ...commentSortKey(comment),
      });
      continue;
    }

    const reviewMatch = comment.body.match(REVIEW_HEADER_RE);
    if (!reviewMatch) continue;
    const [, reviewedSha, reviewerLabel] = reviewMatch;
    if (!shaMatches(reviewedSha, headSha)) continue;

    const reviewerFamilies = detectVendorFamilies(reviewerLabel);
    if (reviewerFamilies.size !== 1) continue;
    const reviewerFamily = [...reviewerFamilies][0];
    if (reviewerFamily === builderFamily) {
      sawSameFamily = true;
      continue;
    }

    const verdict = normalizeVerdict(parseVerdict(comment.body));
    if (!verdict) continue;

    matchingSignals.push({
      kind: 'review',
      verdict,
      reviewerFamily,
      ...commentSortKey(comment),
    });
  }

  if (matchingSignals.length === 0) {
    if (sawSameFamily) {
      return {
        state: 'failure',
        description: truncate(
          `Same-family review rejected. Post cross-vendor review for ${String(headSha).slice(0, 7)}.`,
        ),
        reason: `Only same-family (${builderFamily}) review matched head SHA ${headSha}.`,
      };
    }
    return {
      state: 'failure',
      description: truncate(
        `Waiting for cross-vendor review or PM Disposition on ${String(headSha).slice(0, 7)}.`,
      ),
      reason: `No valid cross-vendor review verdict or PM Disposition matched head SHA ${headSha}.`,
    };
  }

  matchingSignals.sort((a, b) => (a.ts !== b.ts ? a.ts - b.ts : a.id - b.id));
  const latest = matchingSignals[matchingSignals.length - 1];

  if (latest.kind === 'disposition') {
    return {
      state: 'success',
      description: truncate(`PM Disposition accepted for ${String(headSha).slice(0, 7)}.`),
      reason: `Explicit PM Disposition comment matched head SHA ${headSha}.`,
    };
  }

  if (latest.verdict === 'Merge') {
    return {
      state: 'success',
      description: truncate(
        `Cross-vendor Merge (${latest.reviewerFamily} vs ${builderFamily}) on ${String(headSha).slice(0, 7)}.`,
      ),
      reason: `Latest cross-vendor review (${latest.reviewerFamily}) for ${headSha} returned Merge.`,
    };
  }

  return {
    state: 'failure',
    description: truncate(
      `Latest review is "${latest.verdict}" (${latest.reviewerFamily}) on ${String(headSha).slice(0, 7)}.`,
    ),
    reason: `Latest cross-vendor review (${latest.reviewerFamily}) for ${headSha} returned ${latest.verdict}.`,
  };
}

export async function runReviewGate({
  github,
  owner,
  repo,
  prNumber,
  deletedCommentId = null,
  targetUrl,
  logger = console,
}) {
  const { data: pr } = await github.rest.pulls.get({
    owner,
    repo,
    pull_number: prNumber,
  });

  if (pr.state !== 'open') {
    logger.info(`PR #${prNumber} is ${pr.state}; skipping review gate status update.`);
    return null;
  }

  const files = await github.paginate(github.rest.pulls.listFiles, {
    owner,
    repo,
    pull_number: prNumber,
    per_page: 100,
  });

  const comments = await github.paginate(github.rest.issues.listComments, {
    owner,
    repo,
    issue_number: prNumber,
    per_page: 100,
  });

  const result = evaluateReviewGate({
    headSha: pr.head.sha,
    prBody: pr.body || '',
    files,
    comments,
    deletedCommentId,
  });

  logger.info(`Decision: ${result.state} - ${result.description}`);
  logger.info(`Reason: ${result.reason}`);

  await github.rest.repos.createCommitStatus({
    owner,
    repo,
    sha: pr.head.sha,
    context: 'Cross-Vendor Review Gate',
    state: result.state,
    description: result.description,
    target_url: targetUrl,
  });

  return result;
}
