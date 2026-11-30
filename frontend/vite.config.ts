import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

const backendTarget = process.env.BACKEND_URL || 'http://127.0.0.1:8080';

export default defineConfig(({ isSsrBuild }) => ({
	plugins: [tailwindcss(), sveltekit()],
	build: {
		rollupOptions: isSsrBuild
			? undefined
			: {
					output: {
						manualChunks(id) {
							if (id.includes('node_modules/three')) return 'three-vendor';
						}
					}
				}
	},
	server: {
		proxy: {
			'/api': {
				target: backendTarget,
				changeOrigin: true
			},
			'/ws': {
				target: backendTarget.replace(/^http/, 'ws'),
				ws: true
			}
		}
	}
}));
