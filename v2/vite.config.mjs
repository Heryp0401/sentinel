import {homedir} from 'node:os';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const libs=homedir()+'/workspace/tools-libs/node_modules';
const hash=createHash('sha256');
for(const f of ['src/main.ts','src/style.css','index.html'])hash.update(readFileSync(new URL(f,import.meta.url)));
const BUILD_HASH=hash.digest('hex').slice(0,10);
console.log('BUILD_HASH',BUILD_HASH);
export default {base:'./',define:{__BUILD_HASH__:JSON.stringify(BUILD_HASH)},
resolve:{alias:{echarts:libs+'/echarts',gsap:libs+'/gsap'}},
build:{outDir:'dist',chunkSizeWarningLimit:1200}};
