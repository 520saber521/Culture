import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { exhibits, disc, film } from '../../../../apps/web/src/data/atlas/xuzhouPavilion.js'

const suite = new URL('../../../../apps/web/src/data/atlas/xuzhouPavilion.test.mjs', import.meta.url)
const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', fileURLToPath(suite)], {
  encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined }
})
if (run.error) throw run.error
const ok = run.stdout.match(/^# pass (\d+)/m)?.[1]
const failed = run.stdout.match(/^# fail (\d+)/m)?.[1]
if (run.status !== 0 || !ok || ok === '0' || failed !== '0') {
  console.error(run.stdout, run.stderr)
  process.exit(1)
}
console.log('xuzhouPavilion.test.mjs    通过 ' + ok + ' 项    失败 ' + failed + ' 项')
const images = [{ label: '玉璧', media: disc }, ...exhibits.flatMap(e =>
  e.views.map(v => ({ label: e.title + ' / ' + v.name, media: v.media })))]
for (const e of exhibits) console.log(e.title + '  →  ' + e.atlas.query.item + '    画室提示词含“' + e.title + '”')
console.log('展馆图片 ' + images.length + ' 张    短片照片 ' + film.photos.length + ' 张')
function missing(rows) {
  return rows.filter(r => !r.media.credit?.trim()).map(r => r.label + ' 缺少 credit')
}
const errors = missing([...images, ...film.photos.map(p => ({ label: p.id, media: p }))])
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else console.log('署名检查通过')
if (process.argv.includes('--demo')) {
  const sample = structuredClone(images.slice(1))
  sample[0].media.credit = ''
  const reports = missing(sample)
  console.log('模拟漏署名（内存副本）    ' + reports.join('、'))
  if (reports.length !== 1 || !images[1].media.credit) process.exitCode = 1
}
