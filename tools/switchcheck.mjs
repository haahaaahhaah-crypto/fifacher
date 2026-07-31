// Presses the switch key repeatedly and records who is actually selected.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page = await b.newPage();
await page.goto('http://localhost:8017/index.html?cam=broadcast&t=8&seed=7&live=1',{waitUntil:'networkidle0',timeout:60000});
await page.waitForFunction('window.__SHOT_READY === true',{timeout:60000});
const who = () => page.evaluate(()=>{const p=window.__APP.match.controlledPlayer;return p?p.name:null;});
const seq=[await who()];
for (let i=0;i<8;i++){
  await page.keyboard.press('KeyQ');
  await new Promise(r=>setTimeout(r,700));
  seq.push(await who());
}
console.log('selection after each Q:', JSON.stringify(seq));
console.log('distinct players reached:', new Set(seq.filter(Boolean)).size);
await b.close();
