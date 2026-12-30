import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { verify, zipRoom } from './scripts/room.mjs'

const manifest = 'parti.room.json'
const room = JSON.parse(readFileSync(manifest))
const sdk = '@parti/worker-sdk'

export default {
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, emptyOutDir: true },
  plugins: [
    room.packageMode === 'blob' && viteSingleFile(),
    {
      name: 'parti-room',
      async buildStart() {
        this.addWatchFile(resolve(manifest))
        this.addWatchFile(resolve('public'))
        const source = readFileSync(manifest, 'utf8')
        const current = JSON.parse(source)
        if (current.packageMode !== room.packageMode) this.error('切换 packageMode 后请重启 npm run dev')
        this.emitFile({ type: 'asset', fileName: manifest, source })
        const worker = await build({
          entryPoints: ['game/worker.ts'],
          bundle: true, write: false, metafile: true,
          format: 'esm', target: 'es2022', external: [sdk], minify: false,
        })
        for (const path of Object.keys(worker.metafile.inputs)) this.addWatchFile(resolve(path))
        const code = worker.outputFiles[0].text.replace(
          /export\s*\{\s*([\w$]+)\s+as\s+default\s*\};?\s*$/, 'export default $1;\n',
        )
        this.emitFile({ type: 'asset', fileName: current.entry.worker, source: code })
      },
      writeBundle() {
        if (this.meta.watchMode) {
          verify()
          zipRoom()
        }
      },
    },
  ],
}
