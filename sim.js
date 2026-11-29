// Headless tetris for NN training. 10x22 board (rows 0-1 hidden). 1-ply hard-drop placement, 7-bag.
const W=10,H=22;
const BASE={I:[[0,1],[1,1],[2,1],[3,1]],O:[[1,0],[2,0],[1,1],[2,1]],T:[[1,0],[0,1],[1,1],[2,1]],S:[[1,0],[2,0],[0,1],[1,1]],Z:[[0,0],[1,0],[1,1],[2,1]],J:[[0,0],[0,1],[1,1],[2,1]],L:[[2,0],[0,1],[1,1],[2,1]]};
const SH={};
for(const t in BASE){const seen=new Set,list=[];let c=BASE[t];for(let r=0;r<4;r++){const mx=Math.min(...c.map(a=>a[0])),my=Math.min(...c.map(a=>a[1]));const n=c.map(([x,y])=>[x-mx,y-my]).sort((a,b)=>a[1]-b[1]||a[0]-b[0]);const k=n.join(';');if(!seen.has(k)){seen.add(k);list.push({cs:n,w:Math.max(...n.map(a=>a[0]))+1})}c=c.map(([x,y])=>[-y,x])}SH[t]=list}
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function* pieces(seed){const r=rng(seed);while(true){const b=[...'IOTSZJL'];for(let i=6;i>0;i--){const j=r()*(i+1)|0;[b[i],b[j]]=[b[j],b[i]]}yield*b}}
const FULL=(1<<W)-1;
// enumerate placements: returns list of {rows(after clear), n, dead}
function place(rows,t){const out=[];for(const s of SH[t]){for(let x=0;x+s.w<=W;x++){
  let y=0;const col=(y)=>{for(const[dx,dy]of s.cs){const Y=y+dy;if(Y>=H||rows[Y]>>(x+dx)&1)return true}return false};
  if(col(0)){continue}
  while(!col(y+1))y++;
  let dead=false;const nr=rows.slice();for(const[dx,dy]of s.cs){if(y+dy<2)dead=true;nr[y+dy]|=1<<(x+dx)}
  let n=0;const k=[];for(let i=0;i<H;i++){if(nr[i]===FULL)n++;else k.push(nr[i])}
  while(k.length<H)k.unshift(0);
  out.push({rows:k,n,dead})}}return out}
function heights(rows,h){for(let c=0;c<W;c++){let j=0;while(j<H&&!(rows[j]>>c&1))j++;h[c]=H-j}}
function holesOf(rows){let holes=0;for(let c=0;c<W;c++){let seen=false;for(let j=0;j<H;j++){if(rows[j]>>c&1)seen=true;else if(seen)holes++}}return holes}
// NN features (26): 10 heights, 9 diffs, holes, maxh, n/4, n==4, row transitions
const NIN=26;
function feats(rows,n,f){const h=new Float64Array(W);heights(rows,h);for(let c=0;c<W;c++)f[c]=h[c]/10;for(let c=1;c<W;c++)f[9+c]=(h[c]-h[c-1])/5;
 let mh=0;for(let c=0;c<W;c++)if(h[c]>mh)mh=h[c];f[19]=holesOf(rows)/5;f[20]=mh/10;f[21]=n/4;f[22]=n===4?1:0;
 let tr=0;for(let j=0;j<H;j++){const r=rows[j];if(!r)continue;tr+=(r&1?0:1)+((r>>(W-1))&1?0:1);for(let c=1;c<W;c++)if(((r>>c)&1)!==((r>>(c-1))&1))tr++}
 f[23]=tr/30;let wl=0;for(let c=0;c<W;c++){const l=c?h[c-1]:20,r=c<W-1?h[c+1]:20,d=Math.min(l,r)-h[c];if(d>1)wl+=d}f[24]=wl/10;f[25]=1;return f}
function makeNN(w,HID){const f=new Float64Array(NIN),hh=new Float64Array(HID);
 return(rows,n)=>{feats(rows,n,f);let o=w[NIN*HID+2*HID];for(let k=0;k<HID;k++){let s=w[NIN*HID+k];for(let i=0;i<NIN;i++)s+=w[k*NIN+i]*f[i];o+=w[NIN*HID+HID+k]*Math.tanh(s)}return o}}
// original game heuristic (level 1-3 cpuMove)
function heur(rows,n){const h=new Float64Array(W);heights(rows,h);let sum=0,mx=0,bump=0;for(let c=0;c<W;c++){sum+=h[c];if(h[c]>mx)mx=h[c]}for(let c=1;c<W;c++)bump+=Math.abs(h[c]-h[c-1]);return -.51*sum+(n===4?5:n*(mx>12?2:.5))-.7*holesOf(rows)-.18*bump}
function play(evalFn,seed,cap,gE){const gr=rng(seed*7+1);const g=pieces(seed);let rows=new Array(H).fill(0),lines=0,tet=0,p=0,b2b=0,att=0,cmb=-1;
 for(;p<cap;p++){if(gE&&p%gE===gE-1){rows=rows.slice(1);rows.push(FULL^(1<<(gr()*W|0)));if(rows[0]|rows[1])break}const t=g.next().value;const cands=place(rows,t);let best=-1e18,bc=null;for(const c of cands){if(c.dead)continue;const s=evalFn(c.rows,c.n);if(s>best){best=s;bc=c}}
  if(!bc)break;rows=bc.rows;lines+=bc.n;if(bc.n===4)tet++;
  if(bc.n){cmb++;att+=[0,0,1,2,4][bc.n]+(bc.n===4&&b2b?1:0)+Math.max(0,cmb>0?Math.floor(cmb/2):0);b2b=bc.n===4?1:0}else cmb=-1}
 return{pieces:p,lines,tet,att,alive:p>=cap}}
module.exports={W,H,SH,play,makeNN,heur,NIN,pieces,place,feats};
