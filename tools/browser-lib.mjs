import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
export async function browser(options={}){const choices=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
 const executablePath=choices.find(p=>p&&existsSync(p));return chromium.launch({executablePath,headless:process.env.SHOW_BROWSER!=='1',args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'],...options});}

