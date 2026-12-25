import { defineConfig } from 'vite';
import pwa from './pwa-plugin.js';

// Relative base, so the build works under https://<user>.github.io/<repo>/ or any other path.
export default defineConfig({ plugins: [pwa()], base: './' });
