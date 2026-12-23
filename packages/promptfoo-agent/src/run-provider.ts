/*
 * A promptfoo provider that gives every call to the agent a run of its own.
 *
 * An agent's package exports one built by `runProviderFor`, and a suite names
 * that as its provider and nests the agent's own config under it:
 *
 *   providers:
 *     - id: package:@gtbuchanan/promptfoo-agent-claude-code:RunProvider
 *       config:
 *         agentConfig: { ... }
 *         workingDirVar: repo   # optional
 *
 * With `workingDirVar`, each test's agent starts in the directory that test's
 * var names, below the agent config's own. A suite whose scenarios are git
 * repositories names it, so the agent starts inside the repository rather
 * than above it, where every `cd` into the repo before a `git` call is a
 * permission prompt nobody answers.
 *
 * Each call mints a run id, hands it to the agent's commands as $STUB_RUN so
 * the doubles they reach log to that run's file (see run-log in cli-doubles),
 * names the variable that marks the calls the agent made rather than its
 * runtime (see isAgentCall in cli-doubles), and returns the id in the response
 * metadata, where a checker reads it back as `context.metadata` (see run-log.ts
 * here). Concurrent tests then never share
 * a log, whichever world or command their calls came from.
 */
import { randomUUID } from 'node:crypto';
import { agentCallVar, runVar } from '@gtbuchanan/cli-doubles/run-log';
import {
  type ApiProvider,
  type CallApiContextParams,
  type CallApiOptionsParams,
  type ProviderOptions,
  type ProviderResponse,
  loadApiProvider,
} from 'promptfoo';
import * as v from 'valibot';
import type { EvalAgent } from './eval-agent.ts';

const AgentConfigSchema = v.record(v.string(), v.unknown());
const RunConfigSchema = v.object({
  agentConfig: v.optional(AgentConfigSchema, {}),
  workingDirVar: v.optional(v.string()),
});

/**
 * What one run needs from outside: the agent's own provider, and a fresh id.
 */
export interface RunDeps {
  readonly loadProvider: (
    providerId: string,
    config: Readonly<Record<string, unknown>>,
  ) => Promise<ApiProvider>;
  readonly mintRunId: () => string;
}

/**
 * The agent's config for one test: moved into the directory the test's
 * `workingDirVar` var names, or unchanged when the suite names no var.
 */
const configForTest = (
  agent: EvalAgent,
  agentConfig: Readonly<Record<string, unknown>>,
  workingDirVar: string | undefined,
  context: CallApiContextParams | undefined,
): Readonly<Record<string, unknown>> => {
  if (workingDirVar === undefined) return agentConfig;

  const relative = context?.vars[workingDirVar];
  if (typeof relative !== 'string')
    throw new TypeError(
      `the suite starts the agent in its "${workingDirVar}" var, which this ` +
      'test does not set to a path',
    );

  return agent.withWorkingDir(agentConfig, relative);
};

/**
 * Calls `agent` through its own provider as one run.
 */
export const callAsRun = async (
  call: {
    readonly agent: EvalAgent;
    readonly agentConfig: Readonly<Record<string, unknown>>;
    readonly prompt: string;
    readonly context: CallApiContextParams | undefined;
    readonly callOptions: CallApiOptionsParams | undefined;
    readonly workingDirVar: string | undefined;
  },
  deps: RunDeps,
): Promise<ProviderResponse> => {
  const agentConfig = configForTest(
    call.agent,
    call.agentConfig,
    call.workingDirVar,
    call.context,
  );
  const runId = deps.mintRunId();
  const provider = await deps.loadProvider(
    call.agent.providerId,
    call.agent.withEnv(agentConfig, {
      [agentCallVar]: call.agent.agentCallMarker,
      [runVar]: runId,
    }),
  );
  const response = await provider.callApi(call.prompt, call.context, call.callOptions);
  return { ...response, metadata: { ...response.metadata, runId } };
};

const defaultDeps: RunDeps = {
  loadProvider: async (providerId, config) =>
    loadApiProvider(providerId, { options: { config } }),
  mintRunId: randomUUID,
};

/**
 * A run provider, as promptfoo constructs it from a suite's config.
 */
export type RunProviderClass = new (options: ProviderOptions, deps?: RunDeps) => ApiProvider;

/**
 * The run provider for `agent`, which its package exports as the default of a
 * module for suites to name.
 */
export const runProviderFor = (agent: EvalAgent): RunProviderClass =>
  class RunProvider implements ApiProvider {
    private readonly deps: RunDeps;
    private readonly providerLabel: string | undefined;
    public readonly config: v.InferOutput<typeof RunConfigSchema>;

    public constructor(options: ProviderOptions, deps: RunDeps = defaultDeps) {
      this.config = v.parse(RunConfigSchema, options.config);
      this.deps = deps;
      this.providerLabel = options.label;
    }

    public id(): string {
      return this.providerLabel ?? `run:${agent.name}`;
    }

    public async callApi(
      prompt: string,
      context?: CallApiContextParams,
      callOptions?: CallApiOptionsParams,
    ): Promise<ProviderResponse> {
      return callAsRun({
        agent,
        agentConfig: this.config.agentConfig,
        callOptions,
        context,
        prompt,
        workingDirVar: this.config.workingDirVar,
      }, this.deps);
    }
  };
