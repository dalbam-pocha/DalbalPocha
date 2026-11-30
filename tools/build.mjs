import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
await build({absWorkingDir:process.cwd(),entryPoints:['src/main.js'],outfile:'client/game.js',bundle:true,minify:true,format:'esm',target:'es2022',legalComments:'eof'});
await build({absWorkingDir:process.cwd(),entryPoints:['server/index.mjs'],outfile:'server/pocha.cjs',bundle:true,minify:false,platform:'node',format:'cjs',target:'node22',external:['bufferutil','utf-8-validate'],legalComments:'eof'});

