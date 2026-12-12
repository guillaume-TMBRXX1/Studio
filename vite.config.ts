import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // host: true → le site est aussi joignable depuis un téléphone sur le même Wi-Fi.
  server: { port: 5180, host: true },
  preview: { port: 4180, host: true },
})
