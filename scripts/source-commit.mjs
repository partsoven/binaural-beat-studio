// SPDX-License-Identifier: GPL-2.0-only
import { execFileSync } from 'node:child_process';

export const SOURCE_REPOSITORY = (process.env.SOURCE_REPOSITORY
  || 'https://github.com/partsoven/binaural-beat-studio').replace(/\/$/, '');

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

// Publishing adds an empty commit that only exists locally. Walk back to the
// first commit with an identical file tree: the same source, and pushable
// before the publish happens.
export function sourceCommit() {
  let sha = git('rev-parse', 'HEAD');
  const tree = git('rev-parse', 'HEAD^{tree}');
  for (;;) {
    try {
      if (git('rev-parse', `${sha}^^{tree}`) !== tree) return sha;
      sha = git('rev-parse', `${sha}^`);
    } catch { return sha; } // root commit or shallow clone
  }
}
