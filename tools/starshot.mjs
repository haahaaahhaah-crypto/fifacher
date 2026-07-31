// Forces the star to shoot from several distances and reports whether each
// attempt ends in a goal. Waits for open play before each attempt — firing
// during a goal celebration or a kickoff would be ignored and look like a miss.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page = await b.newPage();
const errs=[]; page.on('pageerror',e=>errs.push(String(e)));
await page.goto('http://localhost:8017/index.html?cam=broadcast&t=0.5&seed=7',{waitUntil:'networkidle0',timeout:60000});
await page.waitForFunction('window.__SHOT_READY === true',{timeout:60000});
const r = await page.evaluate(()=>{
  const {match, ball, teams} = window.__APP;
  const DT=1/120;
  const star=(teams.players||[]).find(p=>p&&p.star);
  const idle=()=>match.setUserInput({moveVec:{x:0,z:0},magnitude:0,active:false});
  const step=()=>{ match.update(DT); teams.update(DT); ball.update(DT); };
  const settle=(sec)=>{ for(let i=0;i<Math.round(sec/DT);i++){ idle(); step(); } };
  const waitPlay=(maxSec)=>{ let n=0; while(match.state.phase!=='play' && n<maxSec/DT){ idle(); step(); n++; } return match.state.phase==='play'; };
  const out=[];
  for (const dist of [6,10,16,22,28,35,45,55]) {
    if(!waitPlay(20)) { out.push({distance:dist, goal:null, note:'never reached open play'}); continue; }
    settle(0.6);
    const before = match.state.score.home;
    const gx = match.state.attackDirHome * 52.5;
    const px = gx - match.state.attackDirHome*dist;
    star.pos.set(px,0,(Math.random()*0-0)+2); star.vel.set(0,0,0);
    ball.place(px + match.state.attackDirHome*0.4, 2);
    ball.controlledBy = star; match.controlledPlayer = star;
    for (let i=0;i<8;i++){ idle(); step(); }
    match.setUserInput({moveVec:{x:0,z:0},magnitude:0,active:false,shootPressed:true});
    match.update(DT);
    let scored=false;
    for(let i=0;i<Math.round(5/DT);i++){ idle(); step(); if(match.state.score.home>before){scored=true;break;} }
    out.push({distance:dist, goal:scored});
  }
  return {results: out, finalScore: match.state.score};
});
console.log(JSON.stringify(r,null,2));
if (errs.length) console.log('errors', errs.slice(0,2));
await b.close();
