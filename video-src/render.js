// node render.js frames 1.5,20  |  node render.js chunk <i> <n>
const {chromium}=require('playwright'),{spawn}=require('child_process'),fs=require('fs');(async()=>{
const [m,a,b]=process.argv.slice(2),br=await chromium.launch(),p=await (await br.newContext({viewport:{width:1920,height:1080},ignoreHTTPSErrors:true})).newPage();
p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('file://'+__dirname+'/video.html');if(!await p.evaluate(()=>ready))throw Error('ฟอนต์ไม่พร้อม');
if(m==='frames'){for(const t of a.split(',')){await p.evaluate(t=>seek(t),+t);await p.screenshot({path:`f_${t}.jpg`,type:'jpeg',quality:80})}}
else{const N=Math.round(JSON.parse(fs.readFileSync('total.json')).total*30),i=+a,n=+b,f0=Math.floor(N*i/n),f1=Math.floor(N*(i+1)/n);
const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-threads','1',`part${i}.mp4`],{stdio:['pipe','inherit','inherit']});
const c=await p.context().newCDPSession(p);for(let f=f0;f<f1;f++){await p.evaluate(t=>seek(t),f/30);const s=await c.send('Page.captureScreenshot',{format:'jpeg',quality:92,optimizeForSpeed:true});if(!ff.stdin.write(Buffer.from(s.data,'base64')))await new Promise(r=>ff.stdin.once('drain',r))}
ff.stdin.end();await new Promise(r=>ff.on('close',r));console.log('part',i,f1-f0)}
await br.close()})()
