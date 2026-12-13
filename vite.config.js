import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
export default defineConfig(({mode})=>({
  base:'./',
  resolve:{alias:['crazygames','crazygames-rewarded'].includes(mode)?[{
    find:'./platform.js',
    replacement:fileURLToPath(new URL(mode==='crazygames'?'./src/platform-basic.js':'./src/platform-crazygames.js',import.meta.url))
  }]:[]},
  build:{chunkSizeWarningLimit:1600,sourcemap:false},
  plugins:mode==='crazygames-rewarded'?[{
    name:'crazygames-sdk',
    transformIndexHtml(html){return {html,tags:[{tag:'script',attrs:{src:'https://sdk.crazygames.com/crazygames-sdk-v3.js',defer:true},injectTo:'head-prepend'}]};}
  }]:mode==='poki'?[{
    name:'poki-sdk',
    transformIndexHtml(html){return {html,tags:[{tag:'script',attrs:{src:'https://game-cdn.poki.com/scripts/v2/poki-sdk.js',defer:true},injectTo:'head'}]};}
  }]:[]
}));
