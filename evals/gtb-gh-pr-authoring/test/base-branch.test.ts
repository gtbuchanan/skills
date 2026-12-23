/*
 * Tests for the base branch a seeded checkout holds.
 *
 * `expect` comes from the test context rather than the import, so the shared
 * setup's per-test assertion count sees it.
 *
 * Every case spawns several git processes.
 *
 * @module-tag slow
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { requireRealTool } from '@gtbuchanan/cli-doubles/real-tool';
import {
  type SeededCheckout,
  probeGit,
  seedHistory,
} from '@gtbuchanan/git-fixtures/seed-repo';
import { test } from 'vitest';
import { holdBaseBranch } from '#src/base-branch.ts';

const git = requireRealTool('git');

const author = { email: 'taylor@example.com', name: 'Taylor Buchanan' };

/**
 * A checkout seeded with a root commit and one commit on the scenario's
 * branch, the shape every scenario here takes.
 */
const seededCheckout = (): { checkout: SeededCheckout; root: string } => {
  const scratch = mkdtempSync(path.join(tmpdir(), 'base-branch-'));
  const origin = path.join(scratch, 'origin.git');
  const workspace = path.join(scratch, 'checkout');
  const names = seedHistory({
    author,
    branch: 'fix-retry-backoff',
    commits: [
      {
        date: '2026-05-01T09:00:00-05:00',
        key: 'base',
        subject: 'Add the scheduler retry helper',
        tree: { 'src/scheduler.ts': 'export const delay = 250;\n' },
      },
      {
        date: '2026-05-02T09:00:00-05:00',
        key: 'fix',
        subject: 'Back the scheduler retry off exponentially',
        tree: { 'src/scheduler.ts': 'export const delay = 500;\n' },
      },
    ],
    git,
    localIdentity: author,
    origin,
    workspace,
  });

  return {
    checkout: {
      branch: 'fix-retry-backoff',
      origin,
      runner: { cwd: workspace, git },
    },
    root: names['base'] ?? '',
  };
};

test('the checkout holds main at the root commit', ({ expect }) => {
  const { checkout, root } = seededCheckout();

  holdBaseBranch(checkout);

  expect(
    probeGit(checkout.runner, ['rev-parse', '--verify', '-q', 'refs/heads/main'])
      .stdout.trim(),
  ).toBe(root);
});

test('the origin holds main at the root commit', ({ expect }) => {
  const { checkout, root } = seededCheckout();

  holdBaseBranch(checkout);

  expect(
    probeGit(checkout.runner, ['ls-remote', 'origin', 'refs/heads/main'])
      .stdout.trim(),
  ).toBe(`${root}\trefs/heads/main`);
});
