import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vite = the tool that runs the React app in development and bundles it for production.
export default defineConfig({
  plugins: [react()],
})
