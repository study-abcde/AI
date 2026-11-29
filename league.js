// Self-play league trainer. Usage: node league.js [--minutes 60] [--dir state] [--workers N] [--pop 12] [--k 6]
// Resumes from <dir>/state.json. Writes <dir>/champion.json (weights, 257 numbers), <dir>/history.csv.
const {Worker,isMainThread,parentPort}=require('worker_threads');const fs=require('fs'),path=require('path'),os=require('os');
const V=require('./versus.js');
if(!isMainThread){parentPort.on('message',t=>{parentPort.postMessage({id:t.id,sc:V.evalCandidate(t.w,t.opps,t.seeds,t.cfg)})})}
else main();
function arg(n,d){const i=process.argv.indexOf('--'+n);return i>=0?process.argv[i+1]:d}
async function main(){
 const MIN=+arg('minutes',60),DIR=arg('dir','state'),NW=+arg('workers',Math.max(1,Math.min(8,os.cpus().length))),POP=+arg('pop',12),K=+arg('k',6),CFG={B:3,D:3,cap:120};
 fs.mkdirSync(DIR,{recursive:true});const SP=path.join(DIR,'state.json');
 const baseline=JSON.parse(fs.readFileSync(path.join(DIR,'baseline.json')));const NP=baseline.length;
 let st=fs.existsSync(SP)?JSON.parse(fs.readFileSync(SP)):{gen:0,mean:baseline.slice(),sd:new Array(NP).fill(.15),champion:baseline.slice(),champGen:0,hof:[],rng:12345};
 let seed=st.rng>>>0;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 const gauss=()=>{let u=0;while(!u)u=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rnd())};
 const workers=Array.from({length:NW},()=>new Worker(__filename));let nid=0;
 const runAll=tasks=>new Promise(res=>{const out=new Array(tasks.length);let next=0,done=0;
  const feed=w=>{if(next>=tasks.length)return;const i=next++;const id=++nid;const h=m=>{if(m.id!==id)return;w.off('message',h);out[i]=m.sc;done++;if(done===tasks.length)res(out);else feed(w)};w.on('message',h);w.postMessage({id,...tasks[i]})};
  workers.forEach(feed)});
 const t0=Date.now(),log=(...a)=>console.log(new Date().toISOString().slice(11,19),...a);
 const hist=path.join(DIR,'history.csv');if(!fs.existsSync(hist))fs.writeFileSync(hist,'time,gen,fit_mean,vs_baseline,vs_champion,champion_gen\n');
 log('start gen',st.gen,'workers',NW,'pop',POP,'k',K);
 const pickHof=()=>st.hof.length?st.hof[rnd()*st.hof.length|0]:st.champion;
 while((Date.now()-t0)/60000<MIN){
  const g=st.gen,seeds=Array.from({length:K},(_,j)=>g*100+j+1);
  const cands=[st.mean.slice()];for(let i=0;i<POP;i++)cands.push(st.mean.map((m,k)=>m+st.sd[k]*gauss()));
  // fixed opponent list for this generation (same for every candidate): 2 from population, 2 hall-of-fame, baseline, champion
  const opps=[cands[1+(rnd()*POP|0)],cands[1+(rnd()*POP|0)],pickHof(),pickHof(),baseline,st.champion].slice(0,K);while(opps.length<K)opps.push(pickHof());
  const scores=await runAll(cands.map(w=>({w,opps:opps.map(o=>o===w?baseline:o),seeds,cfg:CFG})));
  const order=cands.map((w,i)=>i).sort((a,b)=>scores[b]-scores[a]),E=Math.max(3,Math.round(cands.length/4)),el=order.slice(0,E);
  for(let k=0;k<NP;k++){let m=0;for(const i of el)m+=cands[i][k];m/=E;let v=0;for(const i of el)v+=(cands[i][k]-m)**2;st.mean[k]=m;st.sd[k]=Math.max(.02,Math.min(.4,Math.sqrt(v/E)))}
  st.gen++;let vb='',vc='';
  if(st.gen%5===0){ // gate: current mean vs champion and vs baseline (16 matches each, roles alternate)
   const gs=Array.from({length:16},(_,j)=>900000+st.gen*50+j),half=8;
   const R=await runAll([{w:st.mean,opps:Array(16).fill(st.champion),seeds:gs,cfg:CFG},{w:st.mean,opps:Array(16).fill(baseline),seeds:gs,cfg:CFG}]);
   vc=R[0].toFixed(3);vb=R[1].toFixed(3);
   if(R[0]>=.6){st.hof.push(st.champion);if(st.hof.length>10)st.hof.shift();st.champion=st.mean.slice();st.champGen=st.gen;log('NEW CHAMPION at gen',st.gen,'vs old',vc,'vs baseline',vb);
    fs.writeFileSync(path.join(DIR,'champion.json'),JSON.stringify(st.champion.map(x=>+x.toFixed(3))))}}
  if(st.gen%10===0){st.hof.push(st.mean.slice());if(st.hof.length>10)st.hof.shift()}
  st.rng=seed;fs.writeFileSync(SP+'.tmp',JSON.stringify(st));fs.renameSync(SP+'.tmp',SP);
  const fm=scores.reduce((a,b)=>a+b)/scores.length;fs.appendFileSync(hist,[((Date.now()-t0)/1000|0),st.gen,fm.toFixed(3),vb,vc,st.champGen].join(',')+'\n');
  log('gen',st.gen,'fit',fm.toFixed(3),'best',scores[order[0]].toFixed(3),vb?('| gate vs champ '+vc+' vs base '+vb):'')}
 if(!fs.existsSync(path.join(DIR,'champion.json')))fs.writeFileSync(path.join(DIR,'champion.json'),JSON.stringify(st.champion.map(x=>+x.toFixed(3))));
 log('done at gen',st.gen);workers.forEach(w=>w.terminate())}
