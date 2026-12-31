// Checks the "% together" score against bands that should score badly. Usage: node tools/test-score.mjs
import {EXAMPLES} from "../shared/examples.js";import {report,makePart} from "../shared/score.js";
const f=(n,r)=>console.log(n.padEnd(34),String(r.together).padStart(3),"| pocket",r.pocket,"listen",r.listening,"own",r.own_ideas,"contrast",r.contrast,"|",r.issues.map(x=>x.problem).join(" ").slice(0,170));
const g=(s)=>[...s.groove].map(c=>/x/i.test(c)?"1":".").join(" ");
let seed=5;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const rot=(b,k)=>{const a=b.split(" ");return [...a.slice(k),...a.slice(0,k)].join(" ")};
const all={real:[],copy:[],flat:[],shift:[],swap:[]};
for(const [q,s] of EXAMPLES.entries()){const r=report(s);all.real.push(r.together);f(s.title,r);if(s.after){const a=report(s.after);f("  after rehearsal",a);}
 const mk=(fn)=>{const o={...s,parts:{}};for(const k of ["drums","bass","guitar","keys"]){const p=makePart(k,{sections:s.sections.map((x,i)=>({name:x.name,...fn(k,x,i)}))},o,{name:k});if(!p.ok)throw k+p.reason;o.parts[k]=p.part;}return o;};
 const dr=(x)=>({bars:[{kick:x.groove,snare:"....x.......x..."}]});
 const c=report(mk((k,x)=>k==="drums"?dr(x):{bars:[g(x)]}));all.copy.push(c.together);f("  everyone copies groove",c);
 const fl=report(mk((k)=>k==="drums"?dr(s.sections[0]):{bars:[g(s.sections[0])]}));all.flat.push(fl.together);f("  same bar all song",fl);
 let sh=0;for(let t=0;t<30;t++){sh+=report({...s,parts:Object.fromEntries(Object.entries(s.parts).map(([k,p])=>[k,k==="drums"?p:{...p,sections:p.sections.map(x=>{const n=1+Math.floor(rnd()*15);return x.bars?{...x,bars:x.bars.map(b=>rot(b,n))}:x})}]))}).together;}all.shift.push(Math.round(sh/30));console.log("  parts shifted at random (avg)    ",Math.round(sh/30));
 const o=EXAMPLES[(q+1)%EXAMPLES.length],mix={...s,parts:{}};for(const k in s.parts){const from=k==="drums"||k==="keys"?s:o;const p=from.parts[k];mix.parts[k]={...p,songId:s.id,sections:s.sections.map((x,i)=>p.sections[i%p.sections.length])};}const m=report(mix);all.swap.push(m.together);f("  bass+guitar from another song",m);}
for(const k in all)console.log(k,all[k].join(" "),"mean",Math.round(all[k].reduce((a,b)=>a+b)/all[k].length));

const avg = (l) => l.reduce((a, b) => a + b, 0) / l.length, low = Math.min(...all.real);
if (low <= Math.max(...all.copy, ...all.flat, ...all.shift)) { console.error("FAIL: a bad band scored as well as a real song."); process.exit(1); }
console.log(`PASS: every real song (${low} or more) beats copied (${Math.round(avg(all.copy))}), repeated (${Math.round(avg(all.flat))}) and shifted (${Math.round(avg(all.shift))}) parts.`);
