import {build} from 'vite'
import {createHash} from 'node:crypto'
import {cp,mkdir,readFile,readdir,writeFile} from 'node:fs/promises'
const result=await build({
  build:{write:false,assetsInlineLimit:10000000,chunkSizeWarningLimit:12000,cssCodeSplit:false,modulePreload:false}
})
const outputs=(Array.isArray(result)?result[0]:result).output
const js=outputs.find(a=>a.type==='chunk').code
const css=outputs.find(a=>a.fileName.endsWith('.css')).source
// The tab icon goes inside the page too, so it also shows offline.
const icon=outputs.find(a=>a.fileName.endsWith('.svg'))
const html=outputs.find(a=>a.fileName==='index.html').source.replace('/'+icon.fileName,()=>'data:image/svg+xml;base64,'+Buffer.from(icon.source).toString('base64'))
const page=html.replace(/<script[^>]*src=[^>]*><\/script>/,'').replace(/<link [^>]*stylesheet[^>]*>/,()=>'<style>'+css+'</style>').replace('</body>',()=>'<script type="module">'+js.replaceAll('</script','<\\/script')+'</script></body>')
const licenses=await Promise.all(['three','@fontsource/nunito','@fontsource/fredoka'].map(
  async pkg=>pkg+'\n'+await readFile('node_modules/'+pkg+'/LICENSE','utf8')
))
const game=page+'\n<!--\n'+licenses.join('\n')+'\n-->\n'
// The same game under the name web hosts open first. Upload this folder.
await mkdir('dist',{recursive:true})
// Icons and the share picture, which other sites fetch by address.
await cp('public','dist',{recursive:true})
// Offline play. Any change to the game or its icons gives a new version, which
// browsers notice and fetch.
const hash=createHash('sha256').update(game)
const offline=await readFile('src/offline.js','utf8')
hash.update(offline)
for(const file of (await readdir('public')).sort())hash.update(await readFile('public/'+file))
await save('dist/index.html',game)
await save('dist/sw.js',offline.replace('__VERSION__',hash.digest('hex').slice(0,12)))
// A file opened from disk cannot be installed, so it goes without the app details.
await save('Station Master.html',game.replace(/ *<link rel="manifest"[^>]*>\r?\n/,''))

// Windows refuses to overwrite a file while another program is reading it, so wait a little.
async function save(path,text){
  for(let tries=20;;tries--){
    try{
      await writeFile(path,text)
      console.log('Saved '+path)
      return
    }catch(e){
      if(!['UNKNOWN','EBUSY','EPERM','EACCES'].includes(e.code))throw e
      if(!tries){
        console.error('Could not save '+path+' because another program is using it. Close it there and build again.')
        process.exitCode=1
        return
      }
      await new Promise(r=>setTimeout(r,250))
    }
  }
}
