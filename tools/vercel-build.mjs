// Vercel 빌드: 클라이언트를 다시 번들하고 정적 배포본을 public/에 모은다.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
await import('./build.mjs');
fs.rmSync('public',{recursive:true,force:true});
fs.cpSync('client','public',{recursive:true});
fs.mkdirSync('public/licenses');
for(const f of ['EastSeaDokdo-OFL.txt','GowunDodum-OFL.txt','Three-MIT.txt','ws-MIT.txt'])fs.copyFileSync('docs/'+f,'public/licenses/'+f);
console.log('public/ ready');
