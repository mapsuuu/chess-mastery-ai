import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/** Writes a service worker that stores every app file, so the app also opens with no internet and no server. */
function offline(): Plugin {
  return {
    name: 'offline', apply: 'build',
    closeBundle() {
      const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
      const files = walk('dist').filter((f) => !/sw\.js$|\.map$/.test(f)).sort()
      const hash = createHash('sha256')
      for (const f of files) hash.update(f).update(readFileSync(f))
      const urls = ['./', ...files.map((f) => relative('dist', f).replaceAll('\\', '/')).filter((f) => f !== 'index.html')]
      writeFileSync('dist/sw.js', readFileSync('scripts/sw.template.js', 'utf8').replace('__NAME__', `chess-mastery-${hash.digest('hex').slice(0, 12)}`).replace('__FILES__', JSON.stringify(urls)))
    },
  }
}
export default defineConfig({ base: './', plugins: [react(), offline()], build: { target: 'es2023', chunkSizeWarningLimit: 900 }, server: { proxy: { '/api': 'http://127.0.0.1:4310' } }, test: { include: ['tests/*.test.ts'], testTimeout: 60000 } } as Parameters<typeof defineConfig>[0])
