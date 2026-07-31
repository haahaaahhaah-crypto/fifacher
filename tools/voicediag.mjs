// End-to-end in a real browser: real click, real game loop, real speech engine.
// Patches speak() on the live object (rather than replacing speechSynthesis,
// which is a read-only accessor) so we see exactly what the module queues.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:false,args:['--use-angle=metal']});
const page = await b.newPage();
await page.setViewport({width:1280,height:720});
await page.evaluateOnNewDocument(() => {
  window.__spoken = [];
  const install = () => {
    const s = window.speechSynthesis;
    if (!s || s.__patched) return;
    const orig = s.speak.bind(s);
    s.speak = (u) => { window.__spoken.push(u.text); return orig(u); };
    s.__patched = true;
  };
  install();
});
await page.goto('http://localhost:8017/index.html?live=1',{waitUntil:'networkidle0',timeout:60000});
await new Promise(r=>setTimeout(r,2500));
await page.mouse.click(640, 400);                 // real user gesture
const sample = [];
for (let i=0;i<30;i++){
  await new Promise(r=>setTimeout(r,1000));
  sample.push(await page.evaluate(()=>{
    const p = window.__APP.match.controlledPlayer;
    return p ? (p.star ? 'SUPER#'+p.number : p.name) : null;
  }));
}
const out = await page.evaluate(()=>({spoken:window.__spoken, dbg:window.__APP.commentary.debug()}));
const superTicks = sample.filter(s=>s&&s.startsWith('SUPER')).length;
console.log(JSON.stringify({
  secondsSampled: sample.length, secondsWithSuperSelected: superTicks,
  selection: sample, spoken: out.spoken, debug: out.dbg }, null, 2));
await b.close();
