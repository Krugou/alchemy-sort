import { defineConfig } from 'vite';

// Relative base, so the build works under https://<user>.github.io/<repo>/ or any other path.
export default defineConfig({ base: './' });
