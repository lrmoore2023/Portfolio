import { defineConfig } from 'vite'

export default defineConfig({
  // relative base so the built site works from any static host or subpath
  base: './',
  build: {
    rollupOptions: {
      // index.html is the site; gate.html is the password landing page the
      // worker serves to signed-out visitors
      input: { main: 'index.html', gate: 'gate.html' },
      output: {
        manualChunks: {
          three: ['three'],
          gsap: ['gsap', 'lenis'],
        },
      },
    },
  },
})
