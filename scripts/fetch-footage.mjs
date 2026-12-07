import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Fetches Creative Commons stadium footage from Wikimedia Commons and encodes
// scroll-scrubbable cuts (short GOP, no audio) into public/video.
// Wikimedia's robot policy needs a contactable User-Agent:
//   FOOTAGE_CONTACT=you@example.org node scripts/fetch-footage.mjs
const contact = process.env.FOOTAGE_CONTACT
const cache = process.env.FOOTAGE_CACHE ?? join(tmpdir(), 'concourse-footage')
const out = 'public/video'

const clips = [
  {
    id: 'empty-bowl', file: 'unc.webm', title: 'UNC chapel hill kenan football stadium aerial',
    page: 'https://commons.wikimedia.org/wiki/File:UNC_chapel_hill_kenan_football_stadium_aerial.webm',
    url: 'https://upload.wikimedia.org/wikipedia/commons/9/98/UNC_chapel_hill_kenan_football_stadium_aerial.webm',
    author: 'CramBetter.com', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    description: 'Drone rising over the empty home stand of Kenan Memorial Stadium, Chapel Hill.',
    trim: [0, 5.5], grade: 'eq=contrast=1.04:saturation=0.92,colorbalance=rs=.02:bs=-.03',
  },
  {
    id: 'full-stand', file: 'samp.ogg', title: 'UC Sampdoria fans',
    page: 'https://commons.wikimedia.org/wiki/File:UC_Sampdoria_fans.ogg',
    url: 'https://upload.wikimedia.org/wikipedia/commons/e/e4/UC_Sampdoria_fans.ogg',
    author: 'Superchilum', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    description: 'A full stand of supporters waving flags before a match at the Stadio Luigi Ferraris, Genoa.',
    trim: [4, 14], grade: 'eq=contrast=1.05:saturation=0.95,colorbalance=rs=.02:bs=-.02',
  },
]

const run = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' })
const probe = (file) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0',
  '-show_entries', 'stream=width,height', '-show_entries', 'format=duration', '-of', 'json', file]).toString())

await mkdir(cache, { recursive: true })
await mkdir(out, { recursive: true })
const credits = []
for (const clip of clips) {
  const source = join(cache, clip.file)
  if (!existsSync(source)) {
    if (!contact) throw new Error('Set FOOTAGE_CONTACT to an email or URL for the Wikimedia User-Agent.')
    console.log(`Downloading ${clip.title}…`)
    const response = await fetch(clip.url, { headers: { 'User-Agent': `ConcourseStadiumPrototype/1.0 (${contact})` } })
    if (!response.ok) throw new Error(`${response.status} for ${clip.url}`)
    await writeFile(source, Buffer.from(await response.arrayBuffer()))
  }
  const [start, end] = clip.trim
  const cut = ['-ss', String(start), '-t', String(end - start), '-i', source, '-an']
  // Keyframes every 6 frames keep seeking smooth while scroll scrubs the clip.
  const h264 = ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-g', '8', '-keyint_min', '8', '-sc_threshold', '0', '-movflags', '+faststart', '-tune', 'film']
  for (const [suffix, width, crf] of [['', 1440, 31], ['-mobile', 854, 31]]) {
    run([...cut, '-vf', `${clip.grade},scale=${width}:-2:flags=lanczos,fps=24`, ...h264, '-crf', String(crf), join(out, `${clip.id}${suffix}.mp4`)])
  }
  run([...cut, '-vf', `${clip.grade},scale=1440:-2:flags=lanczos`, '-frames:v', '1', '-q:v', '6', join(out, `${clip.id}.jpg`)])
  const info = probe(join(out, `${clip.id}.mp4`))
  credits.push({
    id: clip.id, title: clip.title, description: clip.description, author: clip.author,
    license: clip.license, licenseUrl: clip.licenseUrl, sourceUrl: clip.page,
    files: { mp4: `/video/${clip.id}.mp4`, mp4Mobile: `/video/${clip.id}-mobile.mp4`, poster: `/video/${clip.id}.jpg` },
    width: info.streams[0].width, height: info.streams[0].height, duration: Number(info.format.duration), trim: { start, end },
  })
  console.log(`Encoded ${clip.id}`)
}
await writeFile(join(out, 'credits.json'), JSON.stringify(credits, null, 2) + '\n')
await writeFile(join(out, 'CREDITS.txt'), credits.map(c =>
  `"${c.title}" by ${c.author}, ${c.license} (${c.licenseUrl}), ${c.sourceUrl}. Modifications: trimmed ${c.trim.start}–${c.trim.end} s, audio removed, scaled, re-encoded and colour-graded.`,
).join('\n') + '\n')
