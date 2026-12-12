import {homedir} from 'node:os';
const libs=homedir()+'/workspace/tools-libs/node_modules';
export default {base:'./',resolve:{alias:{echarts:libs+'/echarts',gsap:libs+'/gsap'}},
build:{outDir:'dist',chunkSizeWarningLimit:1200}};
