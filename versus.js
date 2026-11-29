// Two-player match simulator (self-play). Each side: 7-bag, hold, next5 beam search with the NN evaluator, garbage exchange by game rules.
const S=require('./sim.js'),s2=require('./sim2.js'),G=require('./simG.js');
const W=10,H=22,FULL=1023,CEN=0x78,HID=8;
function side(seed,w){const ref={v:0};return{gen:S.pieces(seed),seq:[],ref,ev:G.makeNNG(w,HID,ref),rows:new Array(H).fill(0),hold:'',idx:0,pend:0,b2b:0,cmb:-1,gc:0,att:0,dead:false,ga:(seed*7+1)>>>0,p:0}}
const rnd=s=>{s.ga=(s.ga*1664525+1013904223)>>>0;return s.ga/4294967296};
function step(s,o,cfg){while(s.seq.length<s.idx+8)s.seq.push(s.gen.next().value);s.ref.v=s.pend;
 const m=G.bestMove(s.rows,s.hold,s.seq,s.idx,s.ev,cfg.B,cfg.D,1);if(!m){s.dead=true;return}
 const cur=s.seq[s.idx];if(m.hd){if(s.hold){s.hold=cur;s.idx+=1}else{s.hold=cur;s.idx+=2}}else s.idx+=1;
 s.rows=m.rows;s.p++;let a=0;
 if(m.n){s.cmb++;const hd=m.n===4||m.ts>0;a=s2.atk(m.n,m.ts,hd&&s.b2b>0,s.cmb);if(hd)s.b2b++;else s.b2b=0;if(s.rows.every(r=>!r))a=10;s.att+=a;const c=Math.min(a,s.pend);s.pend-=c;o.pend+=a-c}else s.cmb=-1;
 if(!m.n&&s.pend>0){const k=Math.min(s.pend,20);for(let i=0;i<k;i++){if(i===0||rnd(s)<.3)s.gc=rnd(s)*W|0;const out=s.rows.shift();if(out&CEN)s.dead=true;s.rows.push(FULL^(1<<s.gc))}s.pend=0;if(s.rows[1]&CEN)s.dead=true}}
// score for A in [0,1]: win 1, loss 0, draw 0.5 (+- attack margin)
function match(wA,wB,seed,cfg){const A=side(seed,wA),B=side(seed+977,wB),cap=cfg.cap||120;
 for(let t=0;t<cap;t++){step(A,B,cfg);if(A.dead)return{score:0,att:[A.att,B.att],p:t};step(B,A,cfg);if(B.dead)return{score:1,att:[A.att,B.att],p:t}}
 const mg=Math.max(-1,Math.min(1,(A.att-B.att)/40));return{score:.5+.25*mg,att:[A.att,B.att],p:cap,draw:true}}
// candidate vs list of opponents; roles alternate so neither side is favoured
function evalCandidate(w,opps,seeds,cfg){let tot=0;for(let j=0;j<opps.length;j++){const r=j%2?1-match(opps[j],w,seeds[j],cfg).score:match(w,opps[j],seeds[j],cfg).score;tot+=r}return tot/opps.length}
module.exports={match,evalCandidate,HID};
