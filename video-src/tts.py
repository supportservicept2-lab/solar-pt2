import asyncio,edge_tts,subprocess,json,os
from lines import L
V={'sun':('th-TH-NiwatNeural','-3%','+0Hz'),'mali':('en-US-EmmaMultilingualNeural','-2%','+8Hz'),'yai':('en-US-AvaMultilingualNeural','-3%','-8Hz')}
sem=asyncio.Semaphore(1)
async def one(i,who,say,*_):
    v,r,p=V[who]
    async with sem:
        for k in range(5 if not (os.path.exists(f'audio/{i}.mp3') and os.path.getsize(f'audio/{i}.mp3')>3000) else 0):
            try: await edge_tts.Communicate(say,v,rate=r,pitch=p).save(f'audio/{i}.mp3'); break
            except Exception as e:
                if k==4: raise
                await asyncio.sleep(2+3*k)
    # ตัดความเงียบหัวท้าย
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'audio/{i}.mp3','-af','silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse','-ar','48000','-ac','1',f'audio/{i}.wav'],check=True)
async def main(): await asyncio.gather(*(one(*x) for x in L))
asyncio.run(main())
import wave
d={x[0]:wave.open(f'audio/{x[0]}.wav').getnframes()/48000 for x in L}
print(round(sum(d.values()),1),len(d),{k:round(v,1) for k,v in d.items()}); json.dump(d,open('dur.json','w'))
