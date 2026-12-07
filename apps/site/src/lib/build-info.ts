import { execFileSync } from 'node:child_process';

export interface BuildInfo {
  number: string | undefined;
  commit: string | undefined;
  builtAt: Date;
}

type Env = Readonly<Record<string, string | undefined>>;

function gitCommit(): string | undefined {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    // Builds from a tarball have no git history; the colophon just leaves the commit out.
    return undefined;
  }
}

export function getBuildInfo(env: Env, now = new Date(), readCommit = gitCommit): BuildInfo {
  return {
    number: env.GITHUB_RUN_NUMBER,
    commit: env.GITHUB_SHA ?? env.WORKERS_CI_COMMIT_SHA ?? readCommit(),
    builtAt: now,
  };
}
