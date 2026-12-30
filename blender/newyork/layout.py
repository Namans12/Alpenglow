# True-to-scale sketch of the New York view (East 66th and York, looking south-west, then mirrored). Draws layout2.png.
from math import *; import random; from PIL import Image, ImageDraw
LA,LO,EYE,YAW,HF,HOR=40.7640,-73.9560,162,radians(214),58,.44
W,H=1344,756; S=2; f=.5*W*S/tan(radians(HF/2))
def xy(a,b): return (b-LO)*84300,(a-LA)*111200
def cam(p): x,y=p; return x*cos(YAW)-y*sin(YAW), x*sin(YAW)+y*cos(YAW)
def pr(p,z):
    r,d=cam(p); d=max(d,30); return W*S/2+f*r/d, H*S*HOR+f*(EYE-z)/d
im=Image.new('RGB',(W*S,H*S),(150,175,205)); g=ImageDraw.Draw(im)
g.rectangle([0,H*S*HOR,W*S,H*S],fill=(120,118,112))
def clip(P,n=40):
    P=[cam(p) for p in P]; o=[]
    for a,b in zip(P,P[1:]+P[:1]):
        if a[1]>=n:o.append(a)
        if (a[1]>=n)!=(b[1]>=n): t=(n-a[1])/(b[1]-a[1]); o.append((a[0]+t*(b[0]-a[0]),n))
    return [(W*S/2+f*r/d,H*S*HOR+f*EYE/d) for r,d in o]
MAN=[(40.7850,-73.9400),(40.7750,-73.9425),(40.7707,-73.9475),(40.7655,-73.9522),(40.7605,-73.9572),(40.7580,-73.9585),(40.7540,-73.9625),(40.7480,-73.9680),(40.7430,-73.9712),(40.7360,-73.9740),(40.7280,-73.9715),(40.7190,-73.9735),(40.7135,-73.9755),(40.7100,-73.9790),(40.7095,-73.9920),(40.7050,-74.0020),(40.7010,-74.0140)]
QNS=[(40.6950,-73.9990),(40.7045,-73.9900),(40.7050,-73.9750),(40.7130,-73.9690),(40.7220,-73.9620),(40.7370,-73.9620),(40.7440,-73.9590),(40.7530,-73.9510),(40.7600,-73.9440),(40.7720,-73.9360),(40.7850,-73.9300)]
ISL=[(40.7495,-73.9615),(40.7555,-73.9560),(40.7640,-73.9490),(40.7720,-73.9405),(40.7715,-73.9395),(40.7630,-73.9470),(40.7545,-73.9545)]
g.polygon(clip([xy(*p) for p in MAN+QNS]),fill=(70,105,140)); g.polygon(clip([xy(*p) for p in ISL]),fill=(112,120,104))
def inside(p,P):
    c=False
    for (x1,y1),(x2,y2) in zip(P,P[1:]+P[:1]):
        if (y1>p[1])!=(y2>p[1]) and p[0]<(x2-x1)*(p[1]-y1)/(y2-y1)+x1: c=not c
    return c
WAT=[xy(*p) for p in MAN+QNS]; random.seed(4); T=radians(29); B=[]
def box(p,w,d,h,c,n=''): B.append((p,w,d,h,c,n))
AV=-52                                   # metres from the terrace to the middle of the avenue it looks along
for i in range(-75,6):
    for m in range(-14,9):
        for k in range(4):                # four plots across each block, two deep
            for e in (0,1):
                u=AV+m*215+15+23+k*46.5; v=i*80+e*31; p=(u*cos(T)+v*sin(T),-u*sin(T)+v*cos(T)); r,d=cam(p)
                if d<150 or abs(r)>d*.75 or inside(p,WAT) or any(inside((p[0]+a,p[1]),WAT) for a in(-40,40)): continue
                near=min(abs(u-AV),abs(u-AV-215))<45 and d<1500
                h=random.choice([15,18,22,28,34,42]) if d<1000 or d>3300 else random.choice([20,30,45,60,80,105,130])
                if near: h=min(h,38)
                elif 300<d<1000 and random.random()<.05: h=random.choice([90,110,130])
                if d<1100 and r<-.08*d: h=min(h,32)
                c=random.randint(140,178); box(p,43,29,h,(c,c-5,c-14))
L=[('Empire State',40.7484,-73.9857,60,443,(235,190,90)),('Chrysler',40.7516,-73.9755,32,319,(225,225,235)),('One Vanderbilt',40.7530,-73.9786,50,427,(110,150,180)),('270 Park',40.7558,-73.9755,60,423,(140,105,70)),('Sutton Tower',40.7585,-73.9617,26,259,(205,190,165)),('Trump World',40.7524,-73.9680,30,262,(90,70,50)),('One WTC',40.7130,-74.0132,60,541,(150,185,215))]
for n,a,b,w,h,c in L: box(xy(a,b),w,w,h,c,n)
def draw(b):
    p,w,d,h,c,n=b; C=[(p[0]+a*cos(T)+e*sin(T),p[1]-a*sin(T)+e*cos(T)) for a,e in((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2))]
    if min(cam(q)[1] for q in C)<60: return
    F=sorted(range(4),key=lambda i:-sum(hypot(*C[k]) for k in(i,(i+1)%4)))
    for m,i in enumerate(F[2:]):
        a,e=C[i],C[(i+1)%4]; s=.72 if (i%2) else 1; g.polygon([pr(a,0),pr(e,0),pr(e,h),pr(a,h)],fill=tuple(int(x*s) for x in c))
    if h<EYE: g.polygon([pr(q,h) for q in C],fill=tuple(int(x*.6) for x in c))
    if n in('Empire State','Chrysler'): pass
def bridge():
    t=[xy(40.7587,-73.9600),xy(40.7580,-73.9583),xy(40.7567,-73.9546),xy(40.7560,-73.9529),xy(40.7545,-73.9490)]
    c=(95,80,72); q=[]
    for a,b in zip(t,t[1:]):
        for k in range(16):
            s=k/16; m=(a[0]+s*(b[0]-a[0]),a[1]+s*(b[1]-a[1])); q.append((m,48+50*abs(2*s-1)**1.6 if a!=t[0] and b!=t[-1] else 48+50*((s if a==t[0] else 1-s)**1.6)))
    for (a,h),(b,k) in zip(q,q[1:]):
        g.line([pr(a,40),pr(b,40)],fill=c,width=9); g.line([pr(a,h),pr(b,k)],fill=c,width=6); g.line([pr(a,40),pr(b,k)],fill=c,width=3); g.line([pr(b,40),pr(b,k)],fill=c,width=3)
    for p in t[1:4]: x,y=pr(p,0); X,Y=pr(p,107); g.rectangle([x-10,Y,x+10,y],fill=c)
bd=hypot(*xy(40.7580,-73.9583)); done=False
for b in sorted(B,key=lambda b:-hypot(*b[0])):
    if not done and hypot(*b[0])<bd-30: bridge(); done=True
    draw(b)
if not done: bridge()
# spires
for n,a,b,h0,h in(('e',40.7484,-73.9857,443,443),):
    pass
im=im.transpose(Image.FLIP_LEFT_RIGHT); g=ImageDraw.Draw(im)
# terrace: deck, glass rail, planters, table
fl=2.4
def P(r,d,z): return W*S/2+f*r/d,H*S*HOR+f*(fl-z)/d
R=[(-6.6,3),(-5.24,10.5),(4.66,10.5),(6.2,3)]      # railing: straight in front, turning back at both edges of the picture
g.polygon([P(r,d,0) for r,d in R]+[],fill=(72,74,80))
for a,b in zip(R,R[1:]): g.line([P(*a,1.08),P(*b,1.08)],fill=(30,30,34),width=5); g.line([P(*b,0),P(*b,1.08)],fill=(30,30,34),width=4)
def prism(Q,z0,z1,c):
    n=len(Q); F=sorted(range(n),key=lambda i:-sum(hypot(*Q[k]) for k in(i,(i+1)%n)))
    for i in F: a,b=Q[i],Q[(i+1)%n]; g.polygon([P(*a,z0),P(*b,z0),P(*b,z1),P(*a,z1)],fill=tuple(int(x*(.62+.2*(i%2))) for x in c))
    g.polygon([P(*q,z1) for q in Q],fill=c)
def rect(x,y,w,d,t): return [(x+a*cos(t)-b*sin(t),y+a*sin(t)+b*cos(t)) for a,b in((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2))]
for x,y,t in((-3.95,10.0,0),(-1.85,10.0,0)): prism(rect(x,y,1.95,.5,t),0,.62,(60,62,70)); prism(rect(x,y,1.85,.42,t),.62,1.04,(196,92,130))
TX,TY=-2.75,7.6
def chair(x,y,t):      # t: the way it faces
    fx,fy=cos(t),sin(t)
    for a in(-.24,.24):
        for b in(-.24,.24): q=(x+a*fx-b*fy,y+a*fy+b*fx); g.line([P(*q,0),P(*q,.45)],fill=(38,38,42),width=5)
    seat=rect(x,y,.52,.52,t); back=rect(x-.26*fx,y-.26*fy,.05,.52,t)
    prism(back,.46,.92,(150,110,75)); prism(seat,.42,.47,(165,122,84))
chair(TX-.52,TY+.09,-.18)      # pushed in
top=[P(TX+.62*cos(a/20*pi),TY+.62*sin(a/20*pi),.74) for a in range(40)]
g.line([P(TX,TY,0),P(TX,TY,.74)],fill=(38,38,42),width=14); g.ellipse([P(TX-.3,TY,0)[0],P(TX,TY,0)[1]-9,P(TX+.3,TY,0)[0],P(TX,TY,0)[1]+9],fill=(38,38,42))
g.polygon(top,fill=(212,207,198))
for a in(-.22,.2): x,y=P(TX+a,TY-.08,.74); g.rectangle([x-8,y-20,x+8,y],fill=(245,245,240))
chair(TX+1.0,TY-.18,pi-.18)
im=im.resize((W,H),3); im.save('layout2.png')
for n,a,b,w,h,c in L: x,y=pr(xy(a,b),h); print(n,'across %.0f%% (mirrored)  top at %.0f%% of height'%(100-x/S/W*100,y/S/H*100))
for n,a,b in(('bridge Manhattan tower',40.7580,-73.9583),('bridge island tower',40.7567,-73.9546)): x,y=pr(xy(a,b),107); print(n,'across %.0f%% top %.0f%% foot %.0f%%'%(100-x/S/W*100,y/S/H*100,pr(xy(a,b),0)[1]/S/H*100))
