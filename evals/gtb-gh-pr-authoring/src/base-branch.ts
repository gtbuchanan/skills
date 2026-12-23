/*
 * The base branch a seeded checkout's pull requests target.
 *
 * The seeder pushes only the scenario's own branch, so without this the
 * checkout holds no `main` at all and `git log main..HEAD` fails with an
 * unknown revision — the first thing an agent runs before opening a PR, and a
 * reason one gave for refusing to open it.
 */
import {
  type SeededCheckout,
  captureGit,
  runGit,
} from '@gtbuchanan/git-fixtures/seed-repo';
import { baseBranch } from './repository.ts';

/**
 * Points the base branch at the scenario's root commit, in the checkout and on
 * its origin.
 * @remarks
 * The root commit is the history every scenario shares before its branch
 * diverges, so `main..HEAD` lists exactly the commits the scenario adds.
 */
export const holdBaseBranch = ({ runner }: SeededCheckout): void => {
  const root = captureGit(runner, ['rev-list', '--max-parents=0', 'HEAD']);
  runGit(runner, ['branch', baseBranch, root]);
  runGit(runner, ['push', '-q', 'origin', baseBranch]);
};
