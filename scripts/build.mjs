import {build} from 'vite'
import {readFile,writeFile} from 'node:fs/promises'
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
await writeFile('Pine Valley.html',page+'\n<!--\n'+licenses.join('\n')+'\n-->\n')
