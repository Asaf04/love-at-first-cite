import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from https://<user>.github.io/love-at-first-cite/
export default defineConfig({
  base: '/love-at-first-cite/',
  plugins: [react()],
});
