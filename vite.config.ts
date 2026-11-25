import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:3000';

  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    // 5174 so it runs next to the public site (5173). The API is reached through the proxy, on
    // this origin, so the session cookie (set for localhost) is shared with the public site.
    server: { port: 5174, proxy: { '/api': { target: apiTarget, changeOrigin: true } } },
    preview: { port: 4174, proxy: { '/api': { target: apiTarget, changeOrigin: true } } },
    test: { include: ['tests/**/*.test.ts'], environment: 'node' },
  };
});
