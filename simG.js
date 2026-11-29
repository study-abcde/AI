// simG: sim2 + garbage environment (game rules) + 2 extra features (pending garbage, cheese rows) => NIN=30
const S=require('./sim.js'),s2=require('./sim2.js');const {W,H}=S;const FULL=1023,CEN=0x78;
const NIN=30,pc=x=>{let c=0;while(x){x&=x-1;c++}return c};
function makeNNG(w,HID,ref){const f=new Float64Array(NIN),tf=new Float64Array(28);
 return(rows,n)=>{S.feats(rows,n,f);f[25]=1;s2.tslot(rows,f);let ch=0;for(let j=0;j<H;j++)if(pc(rows[j])===9)ch++;f[28]=ref.v/4;f[29]=Math.min(ch,6)/6;
  let o=w[NIN*HID+2*HID];for(let k=0;k<HID;k++){let s=w[NIN*HID+k];for(let i=0;i<NIN;i++)s+=w[k*NIN+i]*f[i];o+=w[NIN*HID+HID+k]*Math.tanh(s)}return o}}
function bestMove(rows,hold,seq,idx,evalFn,B,D,lam){let beam=[{rows,hold,idx,acc:0,first:null,sc:0}];const lim=idx+5;
 for(let d=0;d<D;d++){const nb=[];for(const s of beam){if(s.idx>lim)continue;const cur=seq[s.idx];
   for(const mv of[0,1]){let t,nh,ni;if(!mv){t=cur;nh=s.hold;ni=s.idx+1}else if(s.hold){t=s.hold;nh=cur;ni=s.idx+1}else{if(s.idx+1>lim)continue;t=seq[s.idx+1];nh=cur;ni=s.idx+2}
    if(mv&&s.hold&&s.hold===cur)continue;
    for(const c of s2.place2(s.rows,t)){if(c.dead)continue;const a=c.n?[0,0,1,2,4][c.n]+(c.ts===2?[0,2,2,2][c.n]:c.ts===1?[0,1,1,0][c.n]:0):0,acc=s.acc+lam*a;
     nb.push({rows:c.rows,hold:nh,idx:ni,acc,first:s.first||{hd:!!mv,t,rows:c.rows,n:c.n,ts:c.ts},sc:acc+evalFn(c.rows,c.n)})}}}
  if(!nb.length)break;nb.sort((a,b)=>b.sc-a.sc);beam=nb.slice(0,B)}
 return beam[0]&&beam[0].first}
// q: probability per piece that the opponent sends garbage (1 line, 30%: 2 lines)
function playG(evalFn,ref,seed,cap,o){const B=o.B,D=o.D,lam=o.lam,q=o.q||0;const gen=S.pieces(seed),seq=[];for(let i=0;i<cap+12;i++)seq.push(gen.next().value);
 let ga=seed*7+1;const gr=()=>{ga=(ga*1664525+1013904223)>>>0;return ga/4294967296};
 let rows=new Array(H).fill(0),hold='',idx=0,lines=0,tet=0,tsp=0,att=0,b2b=0,cmb=-1,p=0,pend=0,gc=0,recv=0,dug=0;
 for(;p<cap;p++){ref.v=pend;const m=bestMove(rows,hold,seq,idx,evalFn,B,D,lam);if(!m)break;const cur=seq[idx];
  if(m.hd){if(hold){hold=cur;idx+=1}else{hold=cur;idx+=2}}else idx+=1;
  rows=m.rows;lines+=m.n;if(m.n===4)tet++;if(m.ts&&m.n)tsp++;let a=0;
  if(m.n){cmb++;const hd=m.n===4||m.ts>0;a=s2.atk(m.n,m.ts,hd&&b2b>0,cmb);if(hd)b2b++;else b2b=0;if(rows.every(r=>!r))a=10;att+=a;const c=Math.min(a,pend);pend-=c}else cmb=-1;
  if(!m.n&&pend>0){let dead=false;for(let i=0;i<pend;i++){if(i===0||gr()<.3)gc=gr()*W|0;const out=rows.shift();if(out&CEN)dead=true;rows.push(FULL^(1<<gc))}recv+=pend;pend=0;if(dead||(rows[1]&CEN))break}
  if(q&&gr()<q)pend+=gr()<.3?2:1}
 return{pieces:p,lines,tet,tsp,att,recv,alive:p>=cap}}
module.exports={makeNNG,playG,NIN,bestMove};
