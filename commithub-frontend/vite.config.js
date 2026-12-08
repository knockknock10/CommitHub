import process from 'node:process'
import { defineConfig } from 'vite'

const base = process.env.VITE_BASE_PATH || "/CommitHub/"
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
  base
})
