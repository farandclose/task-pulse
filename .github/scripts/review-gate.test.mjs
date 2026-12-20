import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateReviewGate,
  isOrdinaryDocPath,
  isAutoPassDocsOnly,
  extractBuilderModel,
  detectVendorFamilies,
  shaMatches,
  runReviewGate,
} from './review-gate.mjs';

const HEAD_SHA = 'afc559fec6b96e0ec0a6ac71c5a17526f489c28a';
const OLD_SHA = '216ef07987d716d831bb06cde9f46a6eae2fb20e';

const GEMINI_PR_BODY = `## What changed
Some change. Closes #5.

**Proposed review tier:** High
**Builder model:** Google Gemini (Orchestrator / Neon; Round 1 fix by Helium High)
`;

const CLAUDE_PR_BODY = `## What changed
Some change.

**Proposed review tier:** Standard
**Builder model:** Claude Opus 5.5
`;

function makeReviewComment({
  sha = HEAD_SHA,
  reviewer = 'OpenAI Astra 6.3 (medium)',
  verdict = '**Merge** after the PM check.',
  round = 1,
  tier = 'High',
  id = 100,
  createdAt = '2026-12-20T17:30:00Z',
  updatedAt = createdAt,
}) {
  return {
    id,
    updated_at: updatedAt,
    created_at: createdAt,
    body: [
      `**Tier:** ${tier} | **Round:** ${round} | **Reviewed SHA:** ${sha} | **Reviewer:** ${reviewer}`,
      '',
      '## Verdict',
      '',
      verdict,
    ].join('\n'),
  };
}

test('ordinary docs path classification', () => {
  assert.equal(isOrdinaryDocPath('docs/milestone-2-snag-signals.md'), true);
  assert.equal(isOrdinaryDocPath('docs/notes/experiment-1.md'), true);
  assert.equal(isOrdinaryDocPath('docs/workflow/review-tiers.md'), false);
  assert.equal(isOrdinaryDocPath('docs/Workflow/review-tiers.md'), false);
  assert.equal(isOrdinaryDocPath('README.md'), false);
  assert.equal(isOrdinaryDocPath('AGENTS.md'), false);
  assert.equal(isOrdinaryDocPath('CLAUDE.md'), false);
  assert.equal(isOrdinaryDocPath('.github/workflows/ci.yml'), false);
  assert.equal(isOrdinaryDocPath('.agents/skills/pr-reviewer/SKILL.md'), false);
  assert.equal(isOrdinaryDocPath('.claude/skills/pr-reviewer'), false);
  assert.equal(isOrdinaryDocPath('docs/demo.js'), false);
  assert.equal(isOrdinaryDocPath('docs/../README.md'), false);
  assert.equal(isOrdinaryDocPath('./docs/note.md'), false);
});

test('auto-passes PR with only ordinary docs Markdown files', () => {
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: '',
    files: [{ filename: 'docs/notes.md' }, { filename: 'docs/research/a.md' }],
    comments: [],
  });
  assert.equal(result.state, 'success');
  assert.match(result.description, /auto-pass/i);
});

test('fails closed on empty file list', () => {
  assert.equal(isAutoPassDocsOnly([]), false);
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [],
    comments: [],
  });
  assert.equal(result.state, 'failure');
});

test('gates docs/workflow/ changes', () => {
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'docs/workflow/review-tiers.md' }],
    comments: [],
  });
  assert.equal(result.state, 'failure');
});

test('gates README.md changes', () => {
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [],
  });
  assert.equal(result.state, 'failure');
});

test('gates mixed doc + code PRs', () => {
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'docs/notes.md' }, { filename: 'src/content.js' }],
    comments: [],
  });
  assert.equal(result.state, 'failure');
});

test('gates renamed gated file moved into docs/', () => {
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [
      {
        filename: 'docs/archived-tiers.md',
        previous_filename: 'docs/workflow/review-tiers.md',
      },
    ],
    comments: [],
  });
  assert.equal(result.state, 'failure');
});

test('fails closed when Builder model is missing or unrecognized', () => {
  assert.equal(extractBuilderModel('No model here'), '');
  const missing = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: '## What changed\nNothing declared.',
    files: [{ filename: 'README.md' }],
    comments: [makeReviewComment({})],
  });
  assert.equal(missing.state, 'failure');
  assert.match(missing.description, /builder model/i);

  const unknown = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: '**Builder model:** MysteryVendor X1',
    files: [{ filename: 'README.md' }],
    comments: [makeReviewComment({})],
  });
  assert.equal(unknown.state, 'failure');
  assert.match(unknown.description, /unrecognized|builder model/i);
});

test('rejects template placeholder Builder model mentioning multiple vendors', () => {
  const families = detectVendorFamilies('Claude Opus 5.5 / Google Gemini Neon');
  assert.equal(families.size, 2);
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: '**Builder model:** Claude Opus 5.5 / Google Gemini Neon',
    files: [{ filename: 'README.md' }],
    comments: [makeReviewComment({ reviewer: 'OpenAI Astra 6.3 (medium)' })],
  });
  assert.equal(result.state, 'failure');
});

test('rejects same-family reviewer comment', () => {
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [makeReviewComment({ reviewer: 'Google Gemini Neon (high)' })],
  });
  assert.equal(result.state, 'failure');
  assert.match(result.description, /same-family|cross-vendor/i);
});

test('rejects stale SHA and too-short SHA prefix', () => {
  assert.equal(shaMatches('afc559', HEAD_SHA), false);
  assert.equal(shaMatches('afc559f', HEAD_SHA), true);
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [makeReviewComment({ sha: OLD_SHA })],
  });
  assert.equal(result.state, 'failure');
});

test('accepts valid cross-vendor Merge comment (full SHA and 7-char short SHA)', () => {
  const fullResult = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [makeReviewComment({ sha: HEAD_SHA, reviewer: 'OpenAI Astra 6.3 (medium)' })],
  });
  assert.equal(fullResult.state, 'success');
  assert.match(fullResult.description, /openai/i);

  const shortResult = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: CLAUDE_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [
      makeReviewComment({
        sha: HEAD_SHA.slice(0, 7),
        reviewer: 'Google Gemini Neon (high)',
        verdict: 'Verdict: Merge',
      }),
    ],
  });
  assert.equal(shortResult.state, 'success');
});

test('uses latest review verdict on the same head SHA (Fix First overrides older Merge)', () => {
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [
      makeReviewComment({
        id: 1,
        updatedAt: '2026-12-20T17:00:00Z',
        verdict: '**Merge**',
      }),
      makeReviewComment({
        id: 2,
        updatedAt: '2026-12-20T17:10:00Z',
        verdict: '**Fix First**. Found a blocker.',
      }),
    ],
  });
  assert.equal(result.state, 'failure');
  assert.match(result.description, /fix first/i);
});

test('accepts Light-tier inline Verdict: Merge format', () => {
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: CLAUDE_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [
      {
        id: 50,
        updated_at: '2026-12-20T17:30:00Z',
        body: [
          `**Tier:** Light | **Round:** 1 | **Reviewed SHA:** ${HEAD_SHA} | **Reviewer:** Google Gemini Neon (medium)`,
          '',
          '**Verdict:** Merge',
        ].join('\n'),
      },
    ],
  });
  assert.equal(result.state, 'success');
});

test('accepts explicit PM Disposition comment matching exact head SHA', () => {
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [
      makeReviewComment({
        id: 10,
        updatedAt: '2026-12-20T17:00:00Z',
        verdict: '**Fix First**. Bounded edge case.',
      }),
      {
        id: 11,
        updated_at: '2026-12-20T17:20:00Z',
        body: [
          `**PM Disposition** | **SHA:** ${HEAD_SHA}`,
          '',
          'Accepting bounded edge case; tracked in follow-up issue #9.',
        ].join('\n'),
      },
    ],
  });
  assert.equal(result.state, 'success');
  assert.match(result.description, /disposition/i);
});

test('rejects stale PM Disposition comment', () => {
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [
      {
        id: 12,
        updated_at: '2026-12-20T17:20:00Z',
        body: `**PM Disposition** | **SHA:** ${OLD_SHA}\n\nOld approval.`,
      },
    ],
  });
  assert.equal(result.state, 'failure');
});

test('excludes deleted comment ID when provided', () => {
  const passingComment = makeReviewComment({ id: 99, verdict: '**Merge**' });
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [passingComment],
    deletedCommentId: 99,
  });
  assert.equal(result.state, 'failure');
});

test('enforces parenthesized effort in reviewer header', () => {
  const withEffort = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [makeReviewComment({ reviewer: 'OpenAI Astra 6.3 (medium)' })],
  });
  assert.equal(withEffort.state, 'success');

  const withoutEffort = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [makeReviewComment({ reviewer: 'OpenAI Astra 6.3' })],
  });
  assert.equal(withoutEffort.state, 'failure');

  const emptyEffort = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [makeReviewComment({ reviewer: 'OpenAI Astra 6.3 ()' })],
  });
  assert.equal(emptyEffort.state, 'failure');
});

test('orders edited qualifying decisions by updated_at even when created_at is earlier', () => {
  const result = evaluateReviewGate({
    headSha: HEAD_SHA,
    prBody: GEMINI_PR_BODY,
    files: [{ filename: 'README.md' }],
    comments: [
      makeReviewComment({
        id: 1,
        createdAt: '2026-12-20T17:00:00Z',
        updatedAt: '2026-12-20T17:20:00Z',
        verdict: '**Fix First**. Edited after follow-up check.',
      }),
      makeReviewComment({
        id: 2,
        createdAt: '2026-12-20T17:10:00Z',
        updatedAt: '2026-12-20T17:10:00Z',
        verdict: '**Merge**',
      }),
    ],
  });
  assert.equal(result.state, 'failure');
  assert.match(result.description, /fix first/i);
});

test('runReviewGate publishes commit statuses for fork PRs (docs auto-pass and README gated) and skips closed PRs', async () => {
  function makeFakeGithub({ pr, files, comments }) {
    const statuses = [];
    return {
      statuses,
      rest: {
        pulls: {
          get: async () => ({ data: pr }),
          listFiles: 'listFiles',
        },
        issues: {
          listComments: 'listComments',
        },
        repos: {
          createCommitStatus: async (payload) => {
            statuses.push(payload);
          },
        },
      },
      paginate: async (endpoint) => {
        if (endpoint === 'listFiles') return files;
        if (endpoint === 'listComments') return comments;
        return [];
      },
    };
  }

  const info = () => {};
  const forkDocsGithub = makeFakeGithub({
    pr: {
      state: 'open',
      body: '',
      head: { sha: HEAD_SHA, repo: { full_name: 'contributor/task-pulse' } },
    },
    files: [{ filename: 'docs/guide.md' }],
    comments: [],
  });
  await runReviewGate({
    github: forkDocsGithub,
    owner: 'farandclose',
    repo: 'task-pulse',
    prNumber: 12,
    targetUrl: 'https://example.com/run/1',
    logger: { info },
  });
  assert.equal(forkDocsGithub.statuses.length, 1);
  assert.equal(forkDocsGithub.statuses[0].context, 'Cross-Vendor Review Gate');
  assert.equal(forkDocsGithub.statuses[0].state, 'success');
  assert.equal(forkDocsGithub.statuses[0].sha, HEAD_SHA);

  const forkReadmeGithub = makeFakeGithub({
    pr: {
      state: 'open',
      body: GEMINI_PR_BODY,
      head: { sha: HEAD_SHA, repo: { full_name: 'contributor/task-pulse' } },
    },
    files: [{ filename: 'README.md' }],
    comments: [],
  });
  await runReviewGate({
    github: forkReadmeGithub,
    owner: 'farandclose',
    repo: 'task-pulse',
    prNumber: 13,
    targetUrl: 'https://example.com/run/2',
    logger: { info },
  });
  assert.equal(forkReadmeGithub.statuses.length, 1);
  assert.equal(forkReadmeGithub.statuses[0].state, 'failure');
  assert.equal(forkReadmeGithub.statuses[0].sha, HEAD_SHA);

  const closedGithub = makeFakeGithub({
    pr: {
      state: 'closed',
      body: '',
      head: { sha: HEAD_SHA, repo: { full_name: 'farandclose/task-pulse' } },
    },
    files: [{ filename: 'docs/guide.md' }],
    comments: [],
  });
  await runReviewGate({
    github: closedGithub,
    owner: 'farandclose',
    repo: 'task-pulse',
    prNumber: 14,
    targetUrl: 'https://example.com/run/3',
    logger: { info },
  });
  assert.equal(closedGithub.statuses.length, 0);
});
