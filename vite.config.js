import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
export default defineConfig(({mode})=>({
  base:'./',
  resolve:{alias:mode==='crazygames'?[{find:'./platform.js',replacement:fileURLToPath(new URL('./src/platform-basic.js',import.meta.url))}]:[]},
  build:{chunkSizeWarningLimit:1600,sourcemap:false},
  plugins:mode==='poki'?[{
    name:'poki-sdk',
    transformIndexHtml(html){return {html,tags:[{tag:'script',attrs:{src:'https://game-cdn.poki.com/scripts/v2/poki-sdk.js',defer:true},injectTo:'head'}]};}
  }]:[]
}));
