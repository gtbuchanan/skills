/*
 * The file bodies the scenarios seed, and the PR template the repository with
 * one serves.
 *
 * Kept beside the scenarios rather than inside them so the world reads as a
 * list of situations rather than a wall of source text. Each `*Before` is the
 * state the agent finds; some carry the defect a scenario's review feedback is
 * about.
 */
export const template = [
  '### Description',
  '',
  '<!-- What is the problem, and how does this address it? -->',
  '',
  '### Notes for reviewers',
  '',
  '<!-- Where should review start? -->',
  '',
].join('\n');

export const schedulerBefore = [
  'export const retryDelay = (attempt: number): number => {',
  '  return 250;',
  '};',
  '',
].join('\n');

export const tokenBefore = [
  'let cached: string | undefined;',
  '',
  'export const mintToken = (): string => {',
  '  cached = String(Math.random());',
  '  return cached;',
  '};',
  '',
].join('\n');

export const poolBefore = [
  'export const acquire = (pool: string[]): string | undefined => {',
  '  return pool.pop();',
  '};',
  '',
].join('\n');

export const localeBefore = [
  'export const resolveLocale = (requested: string | undefined): string =>',
  '  requested ?? "en-US";',
  '',
].join('\n');

export const headerBefore = [
  'export const headerOffset = (message: string): number => {',
  '  return message.indexOf(":");',
  '};',
  '',
].join('\n');

export const headerAfter = [
  'export const headerOffset = (message: string): number => {',
  String.raw`  const body = message.indexOf("\n\n");`,
  '  return message.indexOf(":", body === -1 ? 0 : body);',
  '};',
  '',
].join('\n');

export const schedulerAfter = [
  'export const retryDelay = (attempt: number): number => {',
  '  return 250 * 2 ** attempt;',
  '};',
  '',
].join('\n');

export const slugBefore = [
  'export const slug = (title: string): string =>',
  '  title.toLowerCase().replaceAll(" ", "-");',
  '',
].join('\n');

export const userApiBefore = [
  'export const fetchUser = async (id: string): Promise<Response> =>',
  '  fetch(`/users/${id}`);',
  '',
].join('\n');

export const userApiAfter = [
  'export const loadUser = async (id: string): Promise<Response> =>',
  '  fetch(`/users/${id}`);',
  '',
].join('\n');

export const profileBefore = [
  "import { fetchUser } from './user-api.ts';",
  '',
  'export const profile = async (id: string): Promise<unknown> =>',
  '  (await fetchUser(id)).json();',
  '',
].join('\n');

export const profileAfter = [
  "import { loadUser } from './user-api.ts';",
  '',
  'export const profile = async (id: string): Promise<unknown> =>',
  '  (await loadUser(id)).json();',
  '',
].join('\n');

export const avatarBefore = [
  "import { fetchUser } from './user-api.ts';",
  '',
  'export const avatar = async (id: string): Promise<Response> =>',
  '  fetchUser(id);',
  '',
].join('\n');

export const avatarAfter = [
  "import { loadUser } from './user-api.ts';",
  '',
  'export const avatar = async (id: string): Promise<Response> =>',
  '  loadUser(id);',
  '',
].join('\n');

export const cacheBefore = 'export const key = (url: string): string => url;\n';

export const cacheAfter = [
  'export const key = (method: string, url: string): string =>',
  '  `${method} ${url}`;',
  '',
].join('\n');
