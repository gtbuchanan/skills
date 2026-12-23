/*
 * Tests for the provider that gives every agent call a run of its own.
 *
 * What a checker depends on is that the id the agent's commands were handed
 * is the id the response carries back, so the cases follow one id from the
 * mint to both ends.
 *
 * `expect` comes from the test context rather than the import, so the shared
 * setup's per-test assertion count sees it.
 */
import { agentCallVar } from '@gtbuchanan/cli-doubles/run-log';
import type { ApiProvider, CallApiContextParams } from 'promptfoo';
import * as v from 'valibot';
import { test } from 'vitest';
import { fakeAgent } from './fake-agent.ts';
import {
  type RunDeps,
  callAsRun,
  runProviderFor,
} from '@gtbuchanan/promptfoo-agent/run-provider';

const agent = fakeAgent('fake');

const RunMetadataSchema = v.object({ runId: v.string() });

interface Loaded {
  readonly providerId: string;
  readonly config: Readonly<Record<string, unknown>>;
  readonly calls: unknown[][];
}

/**
 * Deps minting `ids` in order, whose provider records what it was loaded
 * with and called with and answers with `metadata`.
 */
const fakeDeps = (
  ids: readonly string[],
  metadata?: Record<string, unknown>,
): RunDeps & { readonly loaded: Loaded[] } => {
  const loaded: Loaded[] = [];
  const queue = [...ids];

  return {
    loadProvider: (providerId, config) => {
      const calls: unknown[][] = [];
      loaded.push({ calls, config, providerId });
      const provider: ApiProvider = {
        callApi: (...args) => {
          calls.push(args);
          return Promise.resolve(
            metadata === undefined ? { output: 'done' } : { metadata, output: 'done' },
          );
        },
        id: () => providerId,
      };
      return Promise.resolve(provider);
    },
    loaded,
    mintRunId: () => queue.shift() ?? 'exhausted',
  };
};

const call = (
  prompt: string,
  context?: CallApiContextParams,
  workingDirVar?: string,
): Parameters<typeof callAsRun>[0] => ({
  agent,
  agentConfig: { skills: ['a'] },
  callOptions: undefined,
  context,
  prompt,
  workingDirVar,
});

/**
 * A test's context carrying `vars`.
 */
const withVars = (vars: Record<string, string>): CallApiContextParams => ({
  prompt: { label: 'p', raw: 'go' },
  vars,
});

test('starts the agent in the directory the named var gives', async ({ expect }) => {
  const deps = fakeDeps(['run-1']);

  await callAsRun(call('go', withVars({ repo: 'scenarios/open-draft' }), 'repo'), deps);

  expect(deps.loaded[0]?.config).toMatchObject({ subdir: 'scenarios/open-draft' });
});

test('leaves the agent where it starts when no var is named', async ({ expect }) => {
  const deps = fakeDeps(['run-1']);

  await callAsRun(call('go', withVars({ repo: 'scenarios/open-draft' })), deps);

  expect(deps.loaded[0]?.config).not.toHaveProperty('subdir');
});

test('refuses a test that lacks the named var', async ({ expect }) => {
  const deps = fakeDeps(['run-1']);
  const unset = call('go', withVars({}), 'repo');

  await expect(callAsRun(unset, deps)).rejects.toThrow(/\brepo\b/v);
});

test('takes the named var from the suite\'s config', async ({ expect }) => {
  const RunProvider = runProviderFor(agent);
  const deps = fakeDeps(['run-1']);
  const provider = new RunProvider({ config: { workingDirVar: 'repo' } }, deps);

  await provider.callApi('go', withVars({ repo: 'scenarios/open-draft' }));

  expect(deps.loaded[0]?.config).toMatchObject({ subdir: 'scenarios/open-draft' });
});

test('hands the agent\'s commands the run id through its own provider', async ({ expect }) => {
  const deps = fakeDeps(['run-1']);

  await callAsRun(call('go'), deps);

  expect(deps.loaded).toMatchObject([{
    config: { injected: { STUB_RUN: 'run-1' }, skills: ['a'] },
    providerId: 'fake:provider',
  }]);
});

test('names the marker its doubles tell the agent\'s calls by', async ({ expect }) => {
  const deps = fakeDeps(['run-1']);

  await callAsRun(call('go'), deps);

  expect(deps.loaded[0]?.config).toMatchObject({
    injected: { [agentCallVar]: 'FAKE_SESSION' },
  });
});

test('returns the run id beside the provider\'s own metadata', async ({ expect }) => {
  const response = await callAsRun(call('go'), fakeDeps(['run-1'], { sessionId: 's' }));

  expect(response).toStrictEqual({
    metadata: { runId: 'run-1', sessionId: 's' },
    output: 'done',
  });
});

test('passes the prompt and context through to the agent', async ({ expect }) => {
  const deps = fakeDeps(['run-1']);
  const context: CallApiContextParams = { prompt: { label: 'p', raw: 'go' }, vars: { name: 'pr' } };

  await callAsRun(call('go', context), deps);

  expect(deps.loaded[0]?.calls).toStrictEqual([['go', context, undefined]]);
});

test('gives every call a run of its own', async ({ expect }) => {
  const deps = fakeDeps(['run-1', 'run-2']);

  const responses = await Promise.all([
    callAsRun(call('one'), deps),
    callAsRun(call('two'), deps),
  ]);

  expect(responses.map(response => v.parse(RunMetadataSchema, response.metadata).runId))
    .toStrictEqual(['run-1', 'run-2']);
});

test('names itself by the suite\'s label', ({ expect }) => {
  const RunProvider = runProviderFor(agent);

  expect(new RunProvider({ config: {}, label: 'followup' }).id()).toBe('followup');
});

test('names itself by its agent when the suite gives no label', ({ expect }) => {
  const RunProvider = runProviderFor(agent);

  expect(new RunProvider({ config: {} }).id()).toBe('run:fake');
});

test('calls its agent\'s own provider', async ({ expect }) => {
  const RunProvider = runProviderFor(agent);
  const deps = fakeDeps(['run-1']);

  await new RunProvider({ config: { agentConfig: { skills: ['a'] } } }, deps).callApi('go');

  expect(deps.loaded).toMatchObject([{
    config: { injected: { STUB_RUN: 'run-1' }, skills: ['a'] },
    providerId: 'fake:provider',
  }]);
});
