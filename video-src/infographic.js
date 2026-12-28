const {chromium}=require('playwright'),fs=require('fs');(async()=>{const b=await chromium.launch(),p=await(await b.newContext({viewport:{width:1080,height:1350},deviceScaleFactor:2,ignoreHTTPSErrors:true})).newPage();p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('file://'+__dirname+'/video.html');await p.evaluate(()=>ready);
const qr='data:image/svg+xml;base64,'+fs.readFileSync('qr.svg').toString('base64'),shot='data:image/jpeg;base64,'+fs.readFileSync('shots/ans.jpg').toString('base64');
await p.evaluate(async({qr,shot})=>{
 const W=1080,H=1350,t=.75,O=(x,y,s,f,txt,a='middle',sw=14)=>T(x,y,s,f,txt,a,`stroke="${K}" stroke-width="${sw}" paint-order="stroke" stroke-linejoin="round"`);
 let s=DEF+`<rect width="${W}" height="${H}" fill="url(#sky)"/>`+sunny(950,110,t,.95)+cloud(20,300,.9)+cloud(560,262,.7);
 s+=`<path d="M0 640q200-90 460-30t620-40v200H0z" fill="#b9e5c0"/><path d="M0 700q300-50 1080 0v120H0z" fill="#8fd49a"/>`;
 // พาดหัว
 s+=O(50,112,76,'#fff','โซลาร์ หรือมิเตอร์ TOU','start')+O(50,214,84,'#ffd94a','แบบไหนคุ้มกว่า?','start');
 s+=pill(350,246,600,68,'#1b7a43','แอป “โซลาร์คุ้มไหม” ตอบแค่ 3 ข้อ',36);
 // ตัวละคร
 s+=G(28,356,.63,who('yai',t,{L:'chin'}))+G(216,334,.65,who('mali',t+.2,{mood:'happy',L:'down',R:'up'}))+G(420,334,.67,who('sun',t+.1,{talk:1,mood:'happy',L:'hip',R:'up'}));
 // มือถือ
 s+=`<g transform="translate(690 268)"><rect width="340" height="600" rx="40" fill="#2c2024"/><clipPath id="cp"><rect x="13" y="13" width="314" height="600" rx="28"/></clipPath><g clip-path="url(#cp)"><image href="${shot}" x="13" y="-128" width="314"/></g></g>`;
 // 3 ข้อ
 s+=`<rect y="714" width="${W}" height="${H-714}" fill="#fffaf0"/><path d="M0 714h${W}" stroke="${K}" stroke-width="6"/>`;
 const q=[['จะติดที่ไหน','บ้าน อาคาร โรงงาน'],['ค่าไฟเดือนละเท่าไร','ดูจากบิลใบเดียว'],['กลางวันใช้ไฟแค่ไหน','แตะรูปที่ใกล้เคียง']];
 s+=q.map(([a,c],i)=>G(196+i*344,802,1,R(-160,-58,320,128,'#ffd94a',26,6)+`<circle cx="-138" cy="-52" r="30" fill="#259c6d" stroke="${K}" stroke-width="5"/>`+T(-138,-38,38,'#fff',i+1)+T(6,2,33,K,a)+T(6,46,28,'#6b4a1c',c))).join('');
 // ตัวอย่าง
 s+=T(540,926,42,K,'ตัวอย่างจากแอป ลดค่าไฟได้เดือนละเท่าไร');
 const e=[['บ้านค่าไฟ 6,000','ใช้ไฟกลางคืนมาก','TOU ลดราว 900 บาท','เริ่มจาก TOU ก่อน','#2a62ad'],['บ้านค่าไฟ 6,000','เปิดแอร์กลางวัน','โซลาร์ลดราว 2,200 บาท','โซลาร์เป็นหลัก','#1b7a43'],['บ้านค่าไฟ 1,500','เปิดแอร์กลางวัน','TOU แพงขึ้น 140 บาท','อย่าเพิ่งเปลี่ยน','#b42318']];
 s+=e.map(([a,c,d,v,col],i)=>G(196+i*344,1026,1,R(-160,-74,320,196,'#fff',24,5)+T(0,-32,31,K,a)+T(0,4,28,'#6b5a60',c)+T(0,46,27,K,d)+`<path d="M-157.5 64h315v32q0 23.500-23.500 23.500h-268q-23.500 0-23.500-23.500z" fill="${col}"/>`+T(0,104,33,'#fff',v))).join('');
 // ท้าย
 s+=`<rect y="1170" width="${W}" height="180" fill="#1b7a43"/><path d="M0 1170h${W}" stroke="${K}" stroke-width="6"/>`;
 s+=T(40,1228,47,'#ffd94a','พัฒนาเองโดย นายศุภเดช นิยมทอง','start')+T(40,1286,44,'#fff','ลองฟรี solar-pt2.vercel.app','start')+T(40,1330,26,'#e3f5ea','ผลประเมินเบื้องต้น ก่อนลงทุนจริงต้องให้วิศวกรสำรวจ · © 2569','start');
 s+=R(892,1186,150,150,'#fff',14,5)+`<image href="${qr}" x="907" y="1201" width="120" height="120"/>`;
 document.body.style.cssText='width:1080px;height:1350px;background:#fff';document.body.innerHTML=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${s}</svg>`;await Promise.all([...document.querySelectorAll('image')].map(i=>{const m=new Image();m.src=i.getAttribute('href');return m.decode()}));},{qr,shot});
await p.waitForTimeout(300);await p.screenshot({path:'../pr/facebook-infographic.png'});await b.close()})()
