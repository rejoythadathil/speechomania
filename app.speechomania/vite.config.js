import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

const ASSETS = fileURLToPath(new URL('./src/assets', import.meta.url))
const PICTURE = /src\/assets\/(sprites|thumbs|scenes|people)\/[^/]+\.webp$/

const version = (path) => createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 10)

export default defineConfig(({ mode }) => {
  const pictures = loadEnv(mode, process.cwd()).VITE_PICTURES_URL
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: { port: 5173, strictPort: true },
    build: {
      assetsInlineLimit: (file) =>
        file.endsWith('.svg') || PICTURE.test(file) ? false : undefined,
      rollupOptions: {
        output: {
          assetFileNames: ({ originalFileNames }) => {
            const folder = PICTURE.exec(originalFileNames[0] ?? '')?.[1]
            return folder ? `pictures/${folder}/[name][extname]` : 'assets/[name]-[hash][extname]'
          }
        }
      }
    },
    experimental: {
      renderBuiltUrl: (file) =>
        pictures && file.startsWith('pictures/')
          ? `${pictures}/${file.slice(9)}?v=${version(`${ASSETS}/${file.slice(9)}`)}`
          : undefined
    }
  }
})
