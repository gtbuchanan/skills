/**
 * What the eval runners need to know about one agent to drive it.
 */
export interface EvalAgent {
  /**
   * The agent's name to the `skills` CLI (its `-a`), which picks where in a
   * workspace the skills install.
   */
  readonly name: string;
  /**
   * The name a developer knows the agent by, for messages.
   */
  readonly displayName: string;
  /**
   * The promptfoo provider that runs this agent.
   */
  readonly providerId: string;
  /**
   * The id a suite gives the run provider the agent's package exports, built
   * with `runProviderFor`. A provider with this id runs the agent, and takes
   * the agent's own config under `agentConfig`.
   */
  readonly runProviderId: string;
  /**
   * Whether a promptfoo provider id runs this agent.
   */
  readonly runsProvider: (providerId: string) => boolean;
  /**
   * `config` for {@link providerId}, changed so that `env` reaches the
   * commands the agent runs, on top of whatever `config` already passes.
   */
  readonly withEnv: (
    config: Readonly<Record<string, unknown>>,
    env: Readonly<Record<string, string>>,
  ) => Record<string, unknown>;
  /**
   * `config` for {@link providerId}, changed so the agent starts in
   * `relative`, a directory below the one `config` already starts it in.
   */
  readonly withWorkingDir: (
    config: Readonly<Record<string, unknown>>,
    relative: string,
  ) => Record<string, unknown>;
  /**
   * The variable the agent's runtime sets on every command a tool runs for the
   * agent, and on none it runs for itself, such as probing git at startup. A
   * double answers a call without it and leaves it out of the run's log.
   */
  readonly agentCallMarker: string;
  readonly auth: {
    /**
     * The stored login, relative to HOME. The runners hand a run this file
     * and nothing else from the developer's home.
     */
    readonly credentialsFile: string;
    /**
     * The variable that authenticates the agent without a stored login.
     */
    readonly apiKeyVar: string;
    /**
     * Every variable that can carry the agent's auth into a run.
     */
    readonly envVars: readonly string[];
  };
  readonly executable: {
    /**
     * The command a developer would run.
     */
    readonly command: string;
    /**
     * The variable the suites read the executable from, and through which a
     * developer overrides it.
     */
    readonly envVar: string;
    /**
     * The package that ships the agent's own native binary, as a platform
     * package per host.
     */
    readonly sdkPackage: string;
  };
  /**
   * The variable that tells the agent where Git Bash is on Windows.
   */
  readonly gitBashVar: string;
  /**
   * Files the agent's clean HOME needs before it runs in `workspace`, keyed by
   * path relative to that HOME.
   * @remarks
   * HOME rather than the workspace, because an agent started in a repository
   * nested inside the workspace reads its project settings from that
   * repository and never sees the workspace's.
   */
  readonly homeFiles: (workspace: string) => Readonly<Record<string, string>>;
}
