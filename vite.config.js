import adapterStatic from '@sveltejs/adapter-static';
import adapterVercel from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

const isCapacitor = process.env.BUILD_TARGET === 'capacitor';
const adapter = isCapacitor
  ? adapterStatic({ fallback: '200.html', strict: false })
  : adapterVercel();

export default defineConfig({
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
