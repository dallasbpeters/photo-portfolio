import numpy as np, wave, sys
SR=44100; BPM=120; BEAT=60/BPM; BAR=4*BEAT; NB=26; TOTAL=NB*BAR
N=int(SR*(TOTAL+4)); dry=np.zeros((N,2)); wet=np.zeros((N,2))
rng=np.random.default_rng(11)
def put(buf,sig,t,g=1.0,pan=0.0):
    i=int(t*SR); j=min(N,i+len(sig)); s=sig[:j-i]*g
    buf[i:j,0]+=s*(1-pan); buf[i:j,1]+=s*(1+pan)
def env(n,a,d):
    t=np.arange(n)/SR; e=np.exp(-t/d)
    if a>0: e*=np.minimum(1,t/a)
    return e
mtof=lambda m:440*2**((m-69)/12)
def lp(x,k=0.08):  # cheap lowpass: moving average via cumsum
    w=max(1,int(1/k)); c=np.cumsum(np.concatenate([[0],x])); y=(c[w:]-c[:-w])/w
    return np.concatenate([y,np.zeros(w-1)])
prog=[(38,[50,53,57,64]),(34,[50,53,58,62]),(41,[48,53,57,60]),(36,[48,52,55,62])]
def intensity(bar):
    return {0:0.3,1:0.45,2:0.55,3:0.6}.get(bar,1.0)
for b in range(NB):
    t0=b*BAR; root,ch=prog[b%4]
    # pad
    n=int(BAR*SR)+int(0.8*SR); t=np.arange(n)/SR
    pg=0.045 if b<23 else 0.055*max(0.0,(NB-b)/3)
    for m in ch:
        f=mtof(m); s=np.sin(2*np.pi*f*t)+0.6*np.sin(2*np.pi*f*1.003*t+1)+0.3*np.sin(2*np.pi*f*2*t)
        e=np.minimum(1,t/1.2)*np.minimum(1,np.maximum(0,(n/SR-t)/0.8))
        put(wet,s*e,t0,pg*(0.6 if b<2 else 1),pan=((m%5)-2)*0.15)
    # sub drone
    if b>=2:
        s=np.sin(2*np.pi*mtof(root-12)*t)*np.minimum(1,t/0.5)*np.minimum(1,np.maximum(0,(n/SR-t)/0.6))
        put(dry,s,t0,0.12 if b<23 else 0.1*max(0,(NB-b)/3))
    # piano-like motif: 8th notes, sparse early, fuller later
    motif=[0,2,1,3,2,1,3,0]
    notes=sorted(ch)+[ch[0]+12]
    for k in range(8):
        if b<4 and k%2: continue
        if 11<=b<13 and k%4: continue
        m=notes[motif[(k+b)%8]%len(notes)]+12
        nn=int(1.6*SR); tt=np.arange(nn)/SR; f=mtof(m)
        s=(np.sin(2*np.pi*f*tt)+0.4*np.sin(2*np.pi*2*f*tt)*np.exp(-tt/0.3)+0.15*np.sin(2*np.pi*3*f*tt)*np.exp(-tt/0.15))*env(nn,0.003,0.55)
        g=0.05 if b<23 else 0.05*max(0,(NB-b)/3)
        put(wet,s,t0+k*BEAT/2,g,pan=0.35*(1 if k%2 else -1)); put(dry,s,t0+k*BEAT/2,g*0.5)
    # rhythm
    for k in range(4):
        bt=t0+k*BEAT
        if 4<=b<23 and k in (0,2) and not (11<=b<13 and k==2):
            nn=int(0.5*SR); tt=np.arange(nn)/SR
            fq=40+70*np.exp(-tt/0.05); s=np.sin(2*np.pi*np.cumsum(fq)/SR)*env(nn,0.002,0.22)
            put(dry,s,bt,0.55 if b>=13 else 0.4)
        if 8<=b<23 and k in (1,3) and not (11<=b<13):
            nn=int(0.4*SR); x=rng.standard_normal(nn); x=x-lp(x,0.2)
            put(wet,x*env(nn,0.001,0.09),bt,0.06); put(dry,x*env(nn,0.001,0.06),bt,0.05)
        if 6<=b<23:
            for h in range(2 if b<13 else 4):
                nn=int(0.05*SR); x=rng.standard_normal(nn); x=np.diff(np.concatenate([[0],x]))
                put(dry,x*env(nn,0,0.012),bt+h*BEAT/(2 if b<13 else 4),0.025 if h%2 else 0.04,pan=0.4)
# whooshes into chapter cuts
for cb in [4,6,8,11,13,16,18,19,21,23]:
    L=1.0; nn=int(L*SR); tt=np.arange(nn)/SR; x=rng.standard_normal(nn)
    x=x-lp(x,0.05); e=(tt/L)**3
    put(wet,x*e,cb*BAR-L,0.07 if cb!=23 else 0.11)
# shimmer lift bars 18-20
nn=int(2*BAR*SR); tt=np.arange(nn)/SR
sh=sum(np.sin(2*np.pi*mtof(m)*tt) for m in [74,77,81,86])*(tt/tt[-1])**2*0.25
put(wet,sh,21*BAR,0.08)
# impacts: logo chapter and end card
def impact(g):
    nn=int(4*SR); tt=np.arange(nn)/SR
    boom=np.sin(2*np.pi*np.cumsum(32+50*np.exp(-tt/0.12))/SR)*env(nn,0.002,1.0)
    return boom
put(dry,impact(1),13*BAR,0.35); put(dry,impact(1),16*BAR,0.3); put(dry,impact(1),23*BAR,0.5)
put(wet,impact(1),23*BAR,0.2)
# reverb (FFT convolution, 3s IR)
irn=int(3*SR); it=np.arange(irn)/SR
ir=np.stack([rng.standard_normal(irn)*np.exp(-it/0.9),rng.standard_normal(irn)*np.exp(-it/0.9)],1)
ir[:,0]=lp(ir[:,0],0.25); ir[:,1]=lp(ir[:,1],0.25); ir/=np.sqrt((ir**2).sum(0))
L=N+irn; nfft=1<<(L-1).bit_length()
rev=np.stack([np.fft.irfft(np.fft.rfft(wet[:,c],nfft)*np.fft.rfft(ir[:,c],nfft),nfft)[:N] for c in range(2)],1)
out=dry+wet*0.5+rev*0.9
out=out[:int(TOTAL*SR)]
fo=int(1.0*SR); out[-fo:]*=np.linspace(1,0,fo)[:,None]
out=np.tanh(out*1.5); out/=np.max(np.abs(out))*1.1
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((out*32767).astype(np.int16).tobytes()); w.close()
