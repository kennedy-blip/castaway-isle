import adapterStatic from '@sveltejs/adapter-static';
import adapterVercel from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

const buildTarget = process.env.BUILD_TARGET || '';
const isCapacitor = buildTarget === 'capacitor';
const isDesktop = buildTarget === 'desktop';
const isStaticBuild = isCapacitor || isDesktop;
const requestedCacheVersion = process.env.VITE_APP_CACHE_VERSION || process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || `build-${Date.now().toString(36)}`;
const appCacheVersion = requestedCacheVersion.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80) || 'build';
const adapter = isStaticBuild
  ? adapterStatic({ fallback: '200.html', strict: false })
  : adapterVercel();

export default defineConfig({
  define: {
    __APP_CACHE_VERSION__: JSON.stringify(appCacheVersion),
    __IS_CAPACITOR_BUILD__: JSON.stringify(isCapacitor),
    __IS_DESKTOP_BUILD__: JSON.stringify(isDesktop)
  },
  plugins: [sveltekit({
    adapter,
    preprocess: vitePreprocess(),
    files: { assets: 'public' }
  })],
  server: {
    host: '0.0.0.0',
    allowedHosts: true
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true
  },
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'three-vendor', test: /node_modules[\\/]three[\\/]/ }]
        }
      }
    }
  }
});
