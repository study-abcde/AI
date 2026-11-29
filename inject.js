// Usage: node inject.js index.html state/champion.json [out.html]
// Replaces the NN weights (const NNW0=[...]) in index.html with a trained champion.
const fs=require('fs');const [,,html,wf,out]=process.argv;
const w=JSON.parse(fs.readFileSync(wf));if(w.length!==257)throw new Error('expected 257 weights, got '+w.length);
let s=fs.readFileSync(html,'utf8');const re=/const NNW0=\[[^\]]*\]/;if(!re.test(s))throw new Error('NNW0 not found in '+html);
s=s.replace(re,'const NNW0='+JSON.stringify(w));fs.writeFileSync(out||html,s);console.log('injected ->',out||html);
