import { readFileSync } from 'node:fs'
import { defineConfig, normalizePath } from 'vite'
import { packGeometry } from './src/data/atlas/geometryCodec.js'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

const waterSource = fileURLToPath(new URL('./src/data/atlas/water-geometry.json', import.meta.url))
const waterImporter = normalizePath(fileURLToPath(new URL('./src/data/atlas/water.js', import.meta.url)))
const waterEntryId = '\0atlas-water-geometry'
const waterPartPrefix = `${waterEntryId}-part-`
const waterPartLimit = 10 * 1024 * 1024

// Keep coordinate arrays out of the bundler's JavaScript syntax tree.
function parseJsonAtRuntime(json) {
  return `/* @__PURE__ */ JSON.parse(${JSON.stringify(json)})`
}

function packedModule(value) {
  const { tree, bytes } = packGeometry(value)
  return `import { unpackGeometry } from '@/data/atlas/geometryCodec.js';
    export default unpackGeometry(${parseJsonAtRuntime(JSON.stringify(tree))}, "${Buffer.from(bytes).toString('base64')}");`
}

function splitAtlasWaterGeometry() {
  let modules

  return {
    name: 'split-atlas-water-geometry',
    apply: 'build',
    enforce: 'pre',
    buildStart() {
      modules = undefined
      this.addWatchFile(waterSource)
    },
    resolveId(source, importer) {
      if (source.startsWith(waterPartPrefix)) return source
      if (source === './water-geometry.json' && importer && normalizePath(importer) === waterImporter) {
        return waterEntryId
      }
    },
    load(id) {
      if (id === waterEntryId) {
        const { water, ...geometry } = JSON.parse(readFileSync(waterSource, 'utf8'))
        const parts = []
        let current = []
        let size = 2

        for (const body of water) {
          const encoded = JSON.stringify(body)
          const bytes = Buffer.byteLength(encoded)
          if (bytes + 2 > waterPartLimit) {
            this.error(`Water geometry for ${body.id} exceeds the chunk budget.`)
          }
          if (current.length && size + bytes + 1 > waterPartLimit) {
            parts.push(current)
            current = []
            size = 2
          }
          size += bytes + Number(current.length > 0)
          current.push(body)
        }
        if (current.length) parts.push(current)

        modules = new Map(parts.map((part, index) => [
          `${waterPartPrefix}${index + 1}`,
          packedModule(part),
        ]))
        const base = `${waterPartPrefix}base`
        const imports = [...modules.keys()].map((key, index) =>
          `import part${index} from ${JSON.stringify(key)};`)
        modules.set(base, packedModule(geometry))
        const batches = parts.map((_, index) => `...part${index}`).join(',')

        return `${imports.join('\n')}\nimport geometry from ${JSON.stringify(base)}; export default { ...geometry, water: [${batches}] };`
      }
      return modules?.get(id)
    },
  }
}

export default defineConfig({
  plugins: [vue(), splitAtlasWaterGeometry()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    host: true,
    port: 3000,
  },
  optimizeDeps: {
    include: [
      'element-plus',
      'element-plus/es/components/avatar/style/css',
      'element-plus/es/components/button/style/css',
      'element-plus/es/components/dialog/style/css',
      'element-plus/es/components/drawer/style/css',
      'element-plus/es/components/dropdown/style/css',
      'element-plus/es/components/form/style/css',
      'element-plus/es/components/input/style/css',
      'element-plus/es/components/message/style/css',
      'element-plus/es/components/message-box/style/css',
      'element-plus/es/components/select/style/css',
      '@tiptap/vue-3',
      '@tiptap/starter-kit',
    ],
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.startsWith(waterPartPrefix)) {
            return `atlas-water-${id.slice(waterPartPrefix.length)}`
          }
        },
      },
    },
  },
  base: '/'
})
