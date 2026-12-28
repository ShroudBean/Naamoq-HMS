import { readFileSync, writeFileSync } from 'node:fs'
const read = path => readFileSync('dist/'+path,'utf8')
const html = read('index.html')
  .replace(/<script [^>]*src="\/([^"]+)"[^>]*><\/script>/, (_,file) => '<script type="module">'+read(file).replaceAll(/<\/script/gi,'<\\/script')+'</script>')
  .replace(/<link [^>]*href="\/([^"]+\.css)"[^>]*>/, (_,file) => '<style>'+read(file)+'</style>')
if (html.includes('/assets/') || !html.includes('<style>') || !html.includes('<script type="module">')) throw Error('External files remain')
writeFileSync('Naamoq-HMS.html',html)
