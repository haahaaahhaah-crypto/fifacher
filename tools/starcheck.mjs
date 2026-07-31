import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page = await b.newPage();
const errs=[]; page.on('pageerror',e=>errs.push(String(e)));
await page.goto('http://localhost:8017/index.html?cam=broadcast&t=0.5&seed=7',{waitUntil:'networkidle0',timeout:60000});
await page.waitForFunction('window.__SHOT_READY === true',{timeout:60000});
const r = await page.evaluate((secs)=>{
  const {match, ball, teams} = window.__APP;
  const DT=1/120; const ev=[];
  match.onEvent((t,d)=>ev.push({t, clock:Math.round(match.state.clockSec), n:d&&d.number}));
  const star = (teams.players||[]).find(p=>p&&p.star);
  let starTouches=0, starTicks=0, ballAtStar=0;
  let prevCtrl=null;
  for(let i=0;i<Math.round(secs/DT);i++){
    match.update(DT); teams.update(DT); ball.update(DT);
    const c = ball.controlledBy;
    if (c===star){ starTicks++; if(prevCtrl!==star) starTouches++; }
    prevCtrl=c;
    if (Math.hypot(ball.pos.x-star.pos.x, ball.pos.z-star.pos.z)<3) ballAtStar++;
  }
  const counts={}; for(const e of ev) counts[e.t]=(counts[e.t]||0)+1;
  return { score: match.state.score, counts, goals: ev.filter(e=>e.t==='goal'),
           starTouches, starPossessionSec: +(starTicks*DT).toFixed(1),
           starName: star.name, starNum: star.number,
           secondsBallNearStar: +(ballAtStar*DT).toFixed(1) };
}, 300);
console.log(JSON.stringify(r,null,2));
console.log('errors', errs.slice(0,2));
await b.close();
