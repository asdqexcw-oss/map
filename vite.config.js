import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({
    plugins: [
        react(),
        VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['globe.svg'],
            manifest: {
                name: 'Карта путешественника',
                short_name: 'Карта',
                description: 'Личная интерактивная карта путешествий',
                theme_color: '#0f172a',
                background_color: '#0b1020',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                lang: 'ru',
                icons: [
                    { src: '/globe.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
                ],
            },
            workbox: {
                globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
                runtimeCaching: [
                    {
                        urlPattern: /^https:\/\/[abcd]\.basemaps\.cartocdn\.com\/.*$/,
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'carto-tiles',
                            expiration: { maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 30 },
                        },
                    },
                    {
                        urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*$/,
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'osm-tiles',
                            expiration: { maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 30 },
                        },
                    },
                    {
                        urlPattern: /^https:\/\/server\.arcgisonline\.com\/.*$/,
                        handler: 'CacheFirst',
                        options: {
                            cacheName: 'arcgis-tiles',
                            expiration: { maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 30 },
                        },
                    },
                    {
                        urlPattern: /^https:\/\/nominatim\.openstreetmap\.org\/.*$/,
                        handler: 'NetworkFirst',
                        options: {
                            cacheName: 'nominatim',
                            networkTimeoutSeconds: 5,
                            expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 7 },
                        },
                    },
                ],
            },
        }),
    ],
    server: {
        port: 5173,
        open: true,
    },
});
