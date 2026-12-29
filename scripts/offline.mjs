import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

// Only precache static build output. Auth redirects, API calls and user data stay out.
const files = readdirSync('dist', {recursive:true, withFileTypes:true})
  .filter(entry=>entry.isFile())
  .map(entry=>(entry.parentPath+'/'+entry.name).replaceAll('\\','/').slice(4))
  .filter(path=>/\.(js|css|html|webmanifest|png|svg|mp3|woff2)$/.test(path) && path!=='/sw.js')
  .sort()
const base=process.env.PAGES_BASE || '/'
const worker=readFileSync('scripts/service-worker.mjs','utf8')
const hash=createHash('sha256').update(worker)
for(const file of files) hash.update(file).update(readFileSync('dist'+file))
writeFileSync('dist/sw.js',`const prefix="focusflow:"+self.registration.scope+":"
const version=prefix+"${hash.digest('hex').slice(0,16)}"
const files=${JSON.stringify(files)}
${worker}`)
if(base!=='/'){
  const {mkdirSync,copyFileSync}=await import('node:fs')
  copyFileSync('dist/index.html','dist/404.html')
  for(const route of ['login','register','app','app/tasks','app/focus','app/habits','app/calendar','app/analytics','app/eisenhower','app/notes','app/settings']){
    mkdirSync('dist/'+route,{recursive:true})
    copyFileSync('dist/index.html','dist/'+route+'/index.html')
  }
}
