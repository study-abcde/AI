// sim2: sim.js + T-spin placements (ported from game cpuCands/spinIn/atk) + T-slot features + hold/next5 beam search
const S=require('./sim.js');const {W,H}=S;const FULL=1023;
const CT=[0,0,1,1,2,2,3,3,4,4,4,5];
const atk=(n,ts,bb,cb)=>{if(!n)return 0;let a=ts===2?[0,2,4,6][n]:ts===1?[0,1,2,2][n]:[0,0,1,2,4][n];if(bb)a++;return a+CT[Math.min(cb,11)]};
const KJ={'01':[[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],'10':[[0,0],[1,0],[1,-1],[0,2],[1,2]],'12':[[0,0],[1,0],[1,-1],[0,2],[1,2]],'21':[[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],'23':[[0,0],[1,0],[1,1],[0,-2],[1,-2]],'32':[[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],'30':[[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],'03':[[0,0],[1,0],[1,1],[0,-2],[1,-2]]};
const TSF=[[0,1],[1,3],[2,3],[0,2]];
let m=[[0,1,0],[1,1,1],[0,0,0]];const TR=[];
for(let r=0;r<4;r++){const cs=[];m.forEach((row,j)=>row.forEach((v,i)=>v&&cs.push([i,j])));TR.push(cs);m=m.map((_,r2)=>m.map((_,c)=>m[2-c][r2]))}
const fitsT=(rows,r,x,y)=>{for(const[dx,dy]of TR[r]){const X=x+dx,Y=y+dy;if(X<0||X>=W||Y<0||Y>=H||(rows[Y]>>X&1))return false}return true};
const straightT=(rows,r,x,y)=>{for(let yy=0;yy<=y;yy++)if(!fitsT(rows,r,x,yy))return false;return true};
function spinIn(rows,r,x,y){for(const d of[1,3]){const r0=(r-d+4)%4,kk=KJ[''+r0+r];for(let i=0;i<kk.length;i++){const x0=x-kk[i][0],y0=y+kk[i][1];if(!fitsT(rows,r0,x0,y0))continue;if(!straightT(rows,r0,x0,y0))continue;let first=true;for(let j=0;j<i;j++)if(fitsT(rows,r,x0+kk[j][0],y0-kk[j][1])){first=false;break}if(first)return{kick:i}}}return null}
const corner=(rows,x,y)=>{const c=(i,j)=>{const X=x+i,Y=y+j;return X<0||X>=W||Y>=H||(Y>=0&&(rows[Y]>>X&1))?1:0};return[c(0,0),c(2,0),c(0,2),c(2,2)]};
function lock(rows,cells){let dead=false;const nr=rows.slice();for(const[X,Y]of cells){if(Y<2)dead=true;nr[Y]|=1<<X}let n=0;const k=[];for(let i=0;i<H;i++){if(nr[i]===FULL)n++;else k.push(nr[i])}while(k.length<H)k.unshift(0);return{rows:k,n,dead}}
function place2(rows,t){if(t!=='T'){return S.place(rows,t).map(c=>({...c,ts:0}))}
 const out=[];for(let r=0;r<4;r++)for(let x=-2;x<W;x++)for(let y=0;y<H;y++){if(!fitsT(rows,r,x,y)||fitsT(rows,r,x,y+1))continue;const st=straightT(rows,r,x,y);const sp=spinIn(rows,r,x,y);if(!st&&!sp)continue;let ts=0;if(sp){const cs=corner(rows,x,y);if(cs[0]+cs[1]+cs[2]+cs[3]>=3)ts=TSF[r].every(i=>cs[i])||sp.kick===4?2:1}
  const L=lock(rows,TR[r].map(([dx,dy])=>[x+dx,y+dy]));out.push({...L,ts})}return out}
// features: base 26 + T-slot (2)
const NIN=28;
function tslot(rows,f){let best=0,cnt=0;for(let r=0;r<4;r++)for(let x=-1;x<W-1;x++)for(let y=0;y<H;y++){if(!fitsT(rows,r,x,y))continue;if(fitsT(rows,r,x,y+1))break;const cs=corner(rows,x,y);if(cs[0]+cs[1]+cs[2]+cs[3]<3)continue;let n=0;const ys=new Set(TR[r].map(a=>y+a[1]));for(const Y of ys){let row=rows[Y];for(const[dx,dy]of TR[r])if(y+dy===Y)row|=1<<(x+dx);if(row===FULL)n++}cnt++;if(n>best)best=n}f[26]=best>=2?best/3:0;f[27]=Math.min(cnt,4)/4}
function makeNN2(w,HID){const f=new Float64Array(NIN);return(rows,n)=>{S.feats(rows,n,f);f[25]=1;tslot(rows,f);let o=w[NIN*HID+2*HID];for(let k=0;k<HID;k++){let s=w[NIN*HID+k];for(let i=0;i<NIN;i++)s+=w[k*NIN+i]*f[i];o+=w[NIN*HID+HID+k]*Math.tanh(s)}return o}}
// beam search with hold; attack reward includes T-spin
function bestMove(rows,hold,seq,idx,evalFn,B,D,lam,b2b0,cmb0){let beam=[{rows,hold,idx,acc:0,first:null,sc:0}];const lim=idx+5;
 for(let d=0;d<D;d++){const nb=[];for(const s of beam){if(s.idx>lim)continue;const cur=seq[s.idx];
   for(const mv of[0,1]){let t,nh,ni;if(!mv){t=cur;nh=s.hold;ni=s.idx+1}else if(s.hold){t=s.hold;nh=cur;ni=s.idx+1}else{if(s.idx+1>lim)continue;t=seq[s.idx+1];nh=cur;ni=s.idx+2}
    if(mv&&s.hold&&s.hold===cur)continue;
    for(const c of place2(s.rows,t)){if(c.dead)continue;const hd=c.n===4||c.ts>0;const a=c.n?[0,0,1,2,4][c.n]+(c.ts===2?[0,2,2,2][c.n]:c.ts===1?[0,1,1,0][c.n]:0):0;const acc=s.acc+lam*a;
     nb.push({rows:c.rows,hold:nh,idx:ni,acc,first:s.first||{hd:!!mv,t,rows:c.rows,n:c.n,ts:c.ts},sc:acc+evalFn(c.rows,c.n)})}}}
  if(!nb.length)break;nb.sort((a,b)=>b.sc-a.sc);beam=nb.slice(0,B)}
 return beam[0]&&beam[0].first}
function playLA(evalFn,seed,cap,o){const B=o.B,D=o.D,lam=o.lam,gE=o.gE||0;const gen=S.pieces(seed),seq=[];for(let i=0;i<cap+12;i++)seq.push(gen.next().value);
 let ga=seed*7+1;const gr=()=>{ga=(ga*1664525+1013904223)>>>0;return ga/4294967296};
 let rows=new Array(H).fill(0),hold='',idx=0,lines=0,tet=0,tsp=0,att=0,b2b=0,cmb=-1,p=0;
 for(;p<cap;p++){if(gE&&p%gE===gE-1){rows=rows.slice(1);rows.push(FULL^(1<<(gr()*W|0)));if(rows[0]|rows[1])break}
  const m=bestMove(rows,hold,seq,idx,evalFn,B,D,lam);if(!m)break;const cur=seq[idx];
  if(m.hd){if(hold){hold=cur;idx+=1}else{hold=cur;idx+=2}}else idx+=1;
  rows=m.rows;lines+=m.n;if(m.n===4)tet++;if(m.ts&&m.n)tsp++;
  if(m.n){cmb++;const hd=m.n===4||m.ts>0;let a=atk(m.n,m.ts,hd&&b2b>0,cmb);if(hd)b2b++;else b2b=0;if(rows.every(r=>!r))a=10;att+=a}else cmb=-1}
 return{pieces:p,lines,tet,tsp,att,alive:p>=cap}}
module.exports={place2,makeNN2,playLA,NIN,TR,fitsT,tslot,atk};
