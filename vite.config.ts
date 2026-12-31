import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/** O GitHub Pages serve em /apex/; em outro lugar, a raiz. */
const base = process.env.BASE ?? '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: 'auto',
      includeAssets: ['icone.svg'],
      manifest: {
        name: 'APEX', short_name: 'APEX', lang: 'pt-BR',
        description: 'Treino pessoal para a vida real',
        display: 'standalone', orientation: 'portrait', start_url: base, scope: base, id: base,
        background_color: '#0c0d0c', theme_color: '#0c0d0c',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,jpg}'], navigateFallback: `${base}index.html` },
    }),
  ],
});
