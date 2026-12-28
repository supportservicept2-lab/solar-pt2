// จับภาพหน้าจอจริงของแอปทั้งหน้า พร้อมตำแหน่งองค์ประกอบ (หน่วย CSS px ของหน้า)
const {chromium}=require('playwright'),fs=require('fs');fs.mkdirSync('shots',{recursive:true});(async()=>{
const b=await chromium.launch(),x=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2.5,ignoreHTTPSErrors:true,permissions:['clipboard-write','clipboard-read']}),p=await x.newPage(),out={};
p.on('pageerror',e=>console.log('ERR',e.message));
const U='http://localhost:8123/index.html';
const snap=async(name,boxes)=>{await p.evaluate(()=>document.activeElement.blur());await p.mouse.move(0,0);await p.waitForTimeout(350);const o=await p.evaluate(bx=>{const o={};for(const k in bx){const n=document.querySelector(bx[k]);if(!n)continue;const e=n.getBoundingClientRect();o[k]=[e.left,e.top+scrollY,e.width,e.height]}return o},boxes);
 await p.screenshot({path:`shots/${name}.jpg`,type:'jpeg',quality:90,fullPage:true});out[name]={h:await p.evaluate(()=>document.documentElement.scrollHeight),boxes:o}};
const Q={chips:'#chips',c5:'[data-bill="5000"]',bill:'#bill',prov:'#prov',next:'#next'},A={mine:'#mine',m2:'#mine [data-go="2"]',v:'#verdict',k:'#kpi',strip:'#strip',tou:'#tou',touH:'#touH',rows:'#touRows',best:'.opt.on',more:'#touMore',rq:'#roofQ',roof:'#roof',quote:'[data-open=dQuote]',todo:'[data-open=dTodo]',share:'#share',p0:'.panel',pg:'#dGraph',pp:'#dPay',pm:'#dMemo'};
await p.goto(U);await p.waitForTimeout(1200);await snap('q1',{home:'[data-type=home]',b:'[data-type=building]',f:'[data-type=factory]'});
await p.click('[data-type=home]');await snap('q2',Q);await p.click('[data-bill="5000"]');await snap('q2c',Q);
for(const[i,v]of['6','60','600','6,000'].entries()){await p.fill('#bill',v);await snap('t'+(i+1),Q)}
await p.selectOption('#prov','นครราชสีมา');await snap('q2p',Q);await p.click('#next');
await snap('q3',{o:'[data-p=homeAc]',all:'#profile'});await p.click('[data-p=homeAc]');await snap('ans',A);
console.log((await p.innerText('#s4')).slice(0,900));
await p.fill('#roof','20');await snap('ansr',A);console.log('หลังคา 20:',await p.innerText('#verdict'));await p.fill('#roof','');
await p.click('#share');await p.waitForTimeout(300);await snap('shared',{share:'#share',s:'#shared'});console.log(await p.innerText('#shared'),'|',await p.evaluate(()=>navigator.clipboard.readText()));
await p.click('#touMore');await p.waitForTimeout(400);await snap('tou',{h:'#dTou',l1:'#touList li:nth-child(1)',l2:'#touList li:nth-child(2)'});await p.click('#dTou>summary');
 await p.click('[data-open=dQuote]');await p.fill('#q0k','5');await p.fill('#q0p','149,000');await snap('qa',{k:'#q0k',p:'#q0p',c:'#q0c',h:'#dQuote'});await p.fill('#q0c','8,500');await snap('qb',{k:'#q0k',p:'#q0p',c:'#q0c',f:'#qo0 .flag',h:'#dQuote'});await p.click('#dQuote>summary');
await p.click('[data-open=dTodo]');await snap('todo',{h:'#dTodo',a:'#todo li'});await p.click('#dTodo>summary');
await p.click('#dMore>summary');await p.click('#dUse>summary');for(const[i,v]of[1240,1310,1490,1560,1480,1390,1340,1330,1300,1290,1210,1190].entries())await p.fill('#mo'+i,String(v));await snap('use',{m:'#months'});
await p.click('#dMore>summary');await p.click('#dSrc>summary');await snap('src',{h:'#dSrc',s:'#src'});
await p.click('#reset');await p.click('[data-type=building]');await p.click('[data-bill="1200000"]');await snap('bq',{c:'[data-bill="1200000"]',chips:'#chips'});await p.click('#next');await p.click('[data-p=hospital]');await snap('bans',A);
fs.writeFileSync('shots.js','window.SHOTS='+JSON.stringify(out));await b.close()})()
