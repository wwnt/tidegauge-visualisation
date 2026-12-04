import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vuetify from 'vite-plugin-vuetify';

export default defineConfig({
  base: './',
  plugins: [
    vue(),
    vuetify({ autoImport: true }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 8080,
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:7100',
        changeOrigin: true,
        ws: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  build: {
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'echarts',
              test: /[\\/]node_modules[\\/](echarts|zrender)[\\/]/,
              priority: 30,
            },
            {
              name: 'echarts-gl',
              test: /[\\/]node_modules[\\/](echarts-gl|world-atlas|topojson-client)[\\/]/,
              priority: 20,
            },
            {
              name: 'vuetify',
              test: /[\\/]node_modules[\\/]vuetify[\\/]/,
              priority: 10,
            },
            {
              name: 'leaflet',
              test: /[\\/]node_modules[\\/]leaflet[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
});
