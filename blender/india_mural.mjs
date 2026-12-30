// The welcome painted on the plastered house: node blender/india_mural.mjs blender
import { chromium } from 'playwright'
const out=process.argv[2],W=2140,H=2260,m=400,Y=z=>H-z*m // wall: 5.35 m wide, 5.65 m to the top of the gable; windows u .87-1.7 and 3.44-4.22, z .95-2.3
const F=`font-family="Nirmala UI" font-weight="700"`
const T=(s,x,y,sz,f,st,sw,anchor='middle')=>`<text x="${x}" y="${y}" font-size="${sz}" text-anchor="${anchor}" ${F} fill="${f}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round" paint-order="stroke">${s}</text>`
const petal=(x,y,a,l,w,f)=>`<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0C${w} ${-l*.35} ${w*.7} ${-l*.8} 0 ${-l}C${-w*.7} ${-l*.8} ${-w} ${-l*.35} 0 0Z" fill="${f}" stroke="#6d1a12" stroke-width="5"/>`
const lotus=(x,y,s)=>[-78,78,-52,52,-26,26,0].map(a=>petal(x,y,a,150*s,46*s,Math.abs(a)>60?'#c8415a':Math.abs(a)>30?'#d9607a':'#e98a9c')).join('')
const R='#8e1f14',G='#d99a1e'
let kal=`<g transform="translate(1040 ${Y(.62)})"><path d="M-70 0h140l-22 -34h-96z" fill="${R}"/><path d="M-60 -34C-190 -110 -170 -260 -62 -290L-74 -330H74L62 -290C170 -260 190 -110 60 -34Z" fill="${G}" stroke="${R}" stroke-width="9"/><path d="M-148 -170H148M-140 -200H140" stroke="${R}" stroke-width="10"/>${[-100,-50,0,50,100].map(x=>`<circle cx="${x}" cy="-132" r="13" fill="${R}"/>`).join('')}${[-64,-38,-14,14,38,64].map(a=>`<path transform="translate(0 -326) rotate(${a})" d="M0 0C34 -50 26 -120 0 -156C-26 -120 -34 -50 0 0Z" fill="#3f6b2c" stroke="#24401a" stroke-width="5"/>`).join('')}<ellipse cx="0" cy="-420" rx="52" ry="66" fill="#8a4a22" stroke="${R}" stroke-width="7"/></g>`
const dots=(x0,x1,y,n,c,r)=>Array.from({length:n},(_,i)=>`<circle cx="${x0+(x1-x0)*i/(n-1)}" cy="${y}" r="${r}" fill="${c}"/>`).join('')
const arc=(s,cy,sz,f,st,sw)=>`<path id="p" d="M280 ${cy}Q1070 ${cy-330} 1860 ${cy}" fill="none"/><text ${F} font-size="${sz}" text-anchor="middle" fill="${f}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round" paint-order="stroke"><textPath href="#p" startOffset="50%">${s}</textPath></text>`
const A=lotus(1070,Y(4.42),1.05)+T('अतिथि देवो भव',1070,Y(3.22),262,R,'#f0d9a0',26)+`<path d="M300 ${Y(2.92)}Q685 ${Y(2.92)-50} 1070 ${Y(2.92)}T1840 ${Y(2.92)}" fill="none" stroke="${G}" stroke-width="14"/>`+T('शुभ',150,Y(1.75),135,R,'#f0d9a0',14)+T('लाभ',1960,Y(1.75),135,R,'#f0d9a0',14)+kal
const b=await chromium.launch(),p=await b.newPage({viewport:{width:W,height:H}})
for(const [n,s] of Object.entries({A})){await p.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${s}</svg>`);await p.screenshot({path:`${out}/india_mural.png`,omitBackground:true})}
await b.close()
