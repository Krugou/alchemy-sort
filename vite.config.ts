import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vite';
import pwa from './pwa-plugin.js';

/** The newest release tag, which semantic-release makes just before the site is built. */
function version(): string {
  try {
    return execFileSync('git', ['describe', '--tags', '--abbrev=0', '--match', 'v*'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().slice(1);
  } catch {
    return 'dev';
  }
}

// Relative base, so the build works under https://<user>.github.io/<repo>/ or any other path.
export default defineConfig({ plugins: [pwa()], base: './', define: { __VERSION__: JSON.stringify(version()) } });
