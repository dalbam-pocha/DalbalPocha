import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const srv=spawn(process.execPath,['server/pocha.cjs'],{cwd:root,env:{...process.env,PORT:process.env.PORT||'0'},stdio:['inherit','pipe','inherit']});
let opened=false;
srv.stdout.on('data',chunk=>{process.stdout.write(chunk);const match=String(chunk).match(/http:\/\/localhost:(\d+)/);
 if(!opened&&match&&process.platform==='win32'){opened=true;spawn('rundll32.exe',['url.dll,FileProtocolHandler','http://localhost:'+match[1]],{stdio:'ignore',windowsHide:true}).unref();}});
process.on('SIGINT',()=>srv.kill());srv.on('exit',c=>process.exit(c||0));

