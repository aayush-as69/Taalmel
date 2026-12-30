// Create a standalone file for offline use and a static deep-link entry.
// Both use the production bundle, including the same validated recording.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
const shipped = [
  '@fontsource-variable/inter',
  '@fontsource-variable/manrope',
  '@fontsource/ibm-plex-mono',
  '@fontsource/noto-sans-devanagari',
  'lucide-react',
  'react',
  'react-dom',
  'scheduler',
]
const notices = (
  await Promise.all(
    shipped.map(
      async (name) => name + '\n\n' + (await readFile('node_modules/' + name + '/LICENSE', 'utf8')),
    ),
  )
).join('\n\n')
await writeFile('dist/THIRD-PARTY-NOTICES.txt', notices)
const source = (path) => readFile(`dist/${path}`, 'utf8')
const page = await source('index.html')
await mkdir('dist/lab/last-ticket/v1', { recursive: true })
await writeFile('dist/lab/last-ticket/v1/index.html', page)
await writeFile('dist/404.html', page)
const js = page.match(/<script[^>]+src="\/([^"]+)"[^>]*><\/script>/)
const style = page.match(/<link[^>]+href="\/(assets\/[^"]+\.css)"[^>]*>/)
if (!js || !style) throw Error('Expected one JS and one CSS entry point')
const inline = async (path, type) =>
  `data:${type};base64,${(await readFile(`dist/${path}`)).toString('base64')}`
let css = await source(style[1])
const types = { woff: 'font/woff', woff2: 'font/woff2', webp: 'image/webp' }
for (const [full, path] of [...css.matchAll(/url\(["']?\/(assets\/[^"')]+)["']?\)/g)]) {
  const type = types[path.split('.').at(-1)]
  if (!type) throw Error(`Unsupported offline asset ${path}`)
  css = css.replaceAll(full, `url(${await inline(path, type)})`)
}
const recording = (await source('traces/last-ticket-v1.json')).replaceAll('<', '\\u003c')
const script = (await source(js[1])).replaceAll('</script', '<\\/script')
const html = page
  .replace(js[0], '')
  .replace(style[0], () => `<style>${css}</style>`)
  .replace('/mark.svg', await inline('mark.svg', 'image/svg+xml'))
  .replace(
    '</body>',
    () =>
      `<script type="text/plain" id="third-party-notices">${notices.replaceAll('</script', '<\\/script')}</script><script id="recording" type="application/json">${recording}</script><script type="module">${script}</script></body>`,
  )
await mkdir('portable', { recursive: true })
await writeFile('portable/Taalmel.html', html)
console.log('Offline player written to portable/Taalmel.html')
for (const path of [
  'labs',
  'simulation',
  'challenge/last-ticket/v1',
  'teach',
  'classroom',
  ...['transfers', 'inventory', 'delivery', 'sqlite-wal'].flatMap((id) =>
    ['lab', 'challenge'].map((p) => p + '/' + id + '/v1'),
  ),
]) {
  await mkdir('dist/' + path, { recursive: true })
  await writeFile('dist/' + path + '/index.html', page)
}
