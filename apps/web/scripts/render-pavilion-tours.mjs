// Offline asset build. Run with Node 22, FFmpeg with drawtext and Chinese fonts.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pavilions } from '../src/data/atlas/pavilions.js'
import { pavilionShots } from '../src/data/atlas/pavilionShots.js'

const root = fileURLToPath(new URL('../public/', import.meta.url))
const fonts = process.env.PAVILION_FONTS || 'C:/Windows/Fonts'
for (const name of ['simkai.ttf', 'simhei.ttf']) {
  if (!existsSync(join(fonts, name))) throw new Error('Missing font: ' + name)
}

function render(city, shots) {
  if (shots.length !== 4) throw new Error('Expected four shots for ' + city.id)
  const output = join(root, city.video)
  const inputs = []
  const filters = []
  const labels = []
  for (const [i, { media, title, illustrated }] of shots.entries()) {
    if (!illustrated && !media.licenseUrl) throw new Error('Check image rights for ' + media.src)
    inputs.push('-i', join(root, media.src))
    // Keep illustrated subjects, performances and the map still. Move only over landscape and object photos.
    const still = illustrated || media.entryId.endsWith('-opera') || media.entryId.endsWith('-huaiju') || media.entryId.endsWith('-sea-salt')
    // Keep the top of the stage headdress, combs and teapot lid inside the widescreen frame.
    const focus = { 'yancheng-huaiju': 0.06, 'changzhou-combs': 0.1, 'wuxi-zisha': 0.23 }[media.entryId] ?? 0.5
    const scale = still ? 1280 : 3200
    const origin = i % 2 ? '1.052-on*0.0005' : '1+on*0.0005'
    const zoom = still ? '1' : origin
    filters.push('[' + i + ':v]scale=' + scale + ':' + scale * 9 / 16 +
      ':force_original_aspect_ratio=increase,crop=' + scale + ':' + scale * 9 / 16 +
      ':y=(ih-oh)*' + focus +
      ",setsar=1,zoompan=z='" + zoom + "':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=104:s=1280x720:fps=24,format=yuv444p[" + (i ? 'cut' : 'v') + i + ']')
    if (i) filters.push('[v' + (i - 1) + '][cut' + i + ']xfade=duration=0.333333:offset=' + i * 4 + '[v' + i + ']')
    const start = i * 4
    const fade = "alpha='min(1,min((t-" + start + ")*4,(" + (start + 4) + "-t)*4))':enable='between(t," + start + ',' + (start + 4) + ")'"
    const line = city.name + '  /  0' + (i + 1) + (illustrated ? '  ·  示意插画' : '')
    labels.push("drawtext=fontfile=simhei.ttf:text='" + line + "':x=76:y=480:fontsize=34:fontcolor=0xF5DFB4:" + fade,
      "drawtext=fontfile=simkai.ttf:text='" + title + "':x=70:y=538:fontsize=80:fontcolor=0xFFFAEE:" + fade)
  }
  filters.push('gradients=s=1280x720:r=24:c0=0x071516@0:c1=0x071516@0.92:x0=0:y0=260:x1=0:y1=700:speed=0:d=16[shade]',
    '[v3][shade]overlay=shortest=1,drawbox=x=39:y=486:w=6:h=126:color=0xBD233F:t=fill,' + labels.join(',') + ',format=yuv420p[out]')
  mkdirSync(dirname(output), { recursive: true })
  const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inputs,
    '-filter_complex_threads', '4', '-filter_complex', filters.join(';'), '-map', '[out]',
    '-t', '16', '-an', '-c:v', 'libx264', '-threads', '4', '-crf', '22', '-preset', 'fast',
    '-metadata', 'title=' + city.filmTitle, '-movflags', '+faststart', output],
    { cwd: fonts, stdio: 'inherit', windowsHide: true })
  if (result.status !== 0) throw result.error || new Error('Render failed: ' + city.id)
  console.log(city.id + ' ready')
}

const selected = process.argv.slice(2)
for (const city of Object.values(pavilions)) {
  if (city.id !== 'xuzhou' && (!selected.length || selected.includes(city.id))) render(city, pavilionShots(city.id))
}
