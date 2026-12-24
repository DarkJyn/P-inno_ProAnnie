const L=require('./live4.json'),T=require('./turn.json');
for(const x of L){if(typeof x=='string'){console.log(x);continue}console.log(`\nA ${x.question} turns=${x.turns} tools=${x.tools} low=${x.low} high=${x.high} steps=${JSON.stringify(x.steps)} followed=${x.followed} first=${x.told.firstMs}ms ${x.told.sec}s quiz=${x.quiz?.firstMs} praise=${x.praise?.firstMs}\n  "${x.told.text}"\n  Q:"${x.quiz?.text}" ${x.closed}`)}
const md=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
const bad=T.routes.filter(r=>r.got!==r.want);console.log(`\nB router ${T.routes.length-bad.length}/${T.routes.length} ms=${md(T.routes.map(r=>r.ms))} max=${Math.max(...T.routes.map(r=>r.ms))} usd=${(T.routes.reduce((a,r)=>a+r.usd,0)/T.routes.length).toFixed(6)}`,bad.map(r=>`${r.say}: ${r.want}→${r.got} (${r.model} ${r.err})`));
for(const w of T.writes)console.log(`B ${w.q} plan=${w.plan} ${w.err||''} stage=${w.stage} gaps=${w.gaps} quiz=${w.quizMode} aligned=${w.aligned} seg1=${w.seg1} ms=${w.ms} in=${w.in} out=${w.out} usd=${w.usd.toFixed(5)} review=${JSON.stringify(w.review)} ${w.reviewMs}ms ${w.reviewUsd.toFixed(5)}`);
for(const w of T.writes.slice(0,3))console.log(JSON.stringify(w.script).slice(0,1500));
console.log(T.follows);
