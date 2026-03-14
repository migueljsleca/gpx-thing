import { sveltekit } from '@sveltejs/kit/vite';
import { enhancedImages } from '@sveltejs/enhanced-img';
import { defineConfig } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    ssr: {
        noExternal: ['gpx'],
    },
    server: {
        watch: {
            ignored: ['**/static/local-library/**'],
        },
    },
    plugins: [
        nodePolyfills({
            globals: {
                Buffer: true,
            },
        }),
        enhancedImages(),
        tailwindcss(),
        sveltekit(),
    ],
});
