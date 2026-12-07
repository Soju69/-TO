import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'

const files = new URL('../preview/',import.meta.url)
const target = new URL('../public/studio-app/',import.meta.url)
await mkdir(target,{recursive:true})
await cp(new URL('assets/',files),new URL('assets/',target),{recursive:true})
const html = await readFile(new URL('index.html',files),'utf8')
const head = html.split('<head>')[1].split('</head>')[0]
  .replace(/<title>[^<]*<\/title>/g,'')
  .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,'')
  .replace(/<meta (?:name="description"|property="og:[^"]*")[^>]*>/g,'')
  .replace(/<link rel="(?:canonical|manifest)"[^>]*>/g,'')
  .replaceAll('./assets/','/studio-app/assets/')
  .replaceAll('./icon-192.png','/icon-192.png')
await writeFile(new URL('head.html',target),head)
