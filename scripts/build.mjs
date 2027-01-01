import {build} from 'vite'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
const result=await build({
  build:{write:false,assetsInlineLimit:10000000,chunkSizeWarningLimit:12000,cssCodeSplit:false,modulePreload:false}
})
const outputs=(Array.isArray(result)?result[0]:result).output
const js=outputs.find(a=>a.type==='chunk').code
const css=outputs.find(a=>a.fileName.endsWith('.css')).source
const html=outputs.find(a=>a.fileName==='index.html').source
const page=html.replace(/<script[^>]*src=[^>]*><\/script>/,'').replace(/<link [^>]*stylesheet[^>]*>/,()=>'<style>'+css+'</style>').replace('</body>',()=>'<script type="module">'+js.replaceAll('</script','<\\/script')+'</script></body>')
const licenses=await Promise.all(['three','@fontsource/nunito','@fontsource/fredoka'].map(
  async pkg=>pkg+'\n'+await readFile('node_modules/'+pkg+'/LICENSE','utf8')
))
const game=page+'\n<!--\n'+licenses.join('\n')+'\n-->\n'
// The same game under the name web hosts open first. Upload this folder.
await mkdir('dist',{recursive:true})
await save('dist/index.html')
await save('Pine Valley.html')

// Windows refuses to overwrite a file while another program is reading it, so wait a little.
async function save(path){
  for(let tries=20;;tries--){
    try{
      await writeFile(path,game)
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
