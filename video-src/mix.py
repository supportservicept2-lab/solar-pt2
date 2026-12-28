# สร้างเส้นเวลา ผสมเสียงบรรยาย ดนตรีเบา ๆ และเสียงเปลี่ยนฉาก
import json,wave,numpy as np
from lines import L
SR=48000; d=json.load(open('dur.json')); TL=[];t=0.35;at={}
for i,(k,who,say,th,en) in enumerate(L):
    s=0 if i==0 else t; lead=.35 if k[0]=='c' else (.35 if i==0 else .12)
    st=s+lead; at[k]=st; e=st+d[k]+(.55 if k[0]=='c' else .38)
    e+={'a2':.35,'b2':.35,'b3':.35,'e2':.35,'f3':.35,'h1':1.3,'m1':1,'m2':.9,'m3':.9,'m4':.7}.get(k,0)
    TL.append(dict(id=k,s=round(s,3),e=round(e,3),th=th,en=en)); t=e
TL.append(dict(id='z1',s=round(t,3),e=round(t+3.2,3),th='',en=''));t+=3.2
N=int(np.ceil(t*30))/30; TL[-1]['e']=N
json.dump(dict(total=N),open('total.json','w')); open('timeline.js','w').write('window.TL='+json.dumps(TL,ensure_ascii=False))
v=np.zeros(int(N*SR)+SR)
for k in at:
    w=np.frombuffer(wave.open(f'audio/{k}.wav').readframes(10**9),np.int16)/32768; w=w/np.sqrt((w[abs(w)>.02]**2).mean())*.13; o=int(at[k]*SR); v[o:o+len(w)]+=w
m=np.zeros_like(v)
def note(o,f,l,a,dec):
    n=int(l*SR); x=np.arange(n)/SR; s=(np.sin(2*np.pi*f*x)+.35*np.sin(4*np.pi*f*x)*np.exp(-x*6)+.12*np.sin(6*np.pi*f*x)*np.exp(-x*9))*np.exp(-x*dec)*a; s[:240]*=np.linspace(0,1,240); i=int(o*SR); e=min(len(m),i+n)
    if i<len(m): m[i:e]+=s[:e-i]
hz=lambda n:440*2**((n-69)/12); ch=[(60,64,67,72),(57,60,64,69),(65,69,72,77),(67,71,74,79)]; b=60/104
mel=[76,None,79,76,74,None,72,None, 72,None,76,74,72,None,69,None, 77,None,81,79,77,None,76,None, 74,None,79,77,74,71,74,None]
for bar in range(int(N/(4*b))+1):
    c=ch[bar%4]; o=bar*4*b; note(o,hz(c[0]-12),1.2,.5,2.5); note(o+2*b,hz(c[2]-24),1.2,.4,2.5)
    for j in range(8): note(o+j*b/2,hz(c[[0,2,1,3,2,1,3,2][j]]),.6,.2,6)
    if bar//4%2==1:
        for j in range(8):
            q=mel[(bar%4)*8+j]
            if q: note(o+j*b/2,hz(q),.9,.2,4)
env=np.convolve(np.abs(v)[::480],np.ones(40)/40,'same'); g=np.interp(np.arange(len(v)),np.arange(len(env))*480,1-.45*np.clip(env/.05,0,1)); m=m/np.abs(m).max()*.1*g
m[int((N-1.6)*SR):]*=np.linspace(1,0,len(m)-int((N-1.6)*SR))
for x in TL:
    if x['id'][0]=='c':
        for j,f in enumerate((72,76,79,84)):
            save=m; note(x['s']+.05+j*.07,hz(f),.5,.05,7)
y=np.clip(v+m,-.98,.98)[:int(N*SR)]
w=wave.open('mix.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((y*32767).astype(np.int16).tobytes());w.close()
print('ความยาว',N,[ (x['id'],x['s']) for x in TL])
