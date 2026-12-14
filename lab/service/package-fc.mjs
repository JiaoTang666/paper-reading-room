import {build} from 'esbuild'
import {createRequire} from 'node:module'
const {zipSync}=createRequire(import.meta.url)('../../vendor/fflate-0.8.3.min.js')
import {writeFile,mkdir} from 'node:fs/promises'
const {outputFiles:[file]}=await build({entryPoints:['service/fc.mjs'],bundle:true,platform:'node',external:['proxy-agent'],banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},format:'esm',target:'node20',write:false})
await mkdir('node_modules/.cache/guanlan',{recursive:true})
await writeFile('node_modules/.cache/guanlan/guanlan-fc.zip',zipSync({'index.mjs':file.contents}))
