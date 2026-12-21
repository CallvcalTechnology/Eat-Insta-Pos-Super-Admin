/**
 * Which build of the admin this is, shown at the foot of the sidebar so a screenshot says
 * what was running. next.config.ts fills these in at build time: the version from
 * package.json, the commit from GIT_SHA (the deploy workflow passes github.sha through the
 * Dockerfile) or, on a developer's machine, from `git rev-parse`.
 */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? '';
export const BUILD_SHA = process.env.NEXT_PUBLIC_BUILD_SHA ?? '';

/** "v0.1.0 · 9a522ce", or as much of it as is known. */
export function buildLabel(version: string = APP_VERSION, sha: string = BUILD_SHA): string {
  const parts = [version ? `v${version}` : '', sha.slice(0, 7)].filter(Boolean);
  return parts.join(' · ');
}
