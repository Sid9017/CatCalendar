from pathlib import Path
from math import sin,cos,pi
from random import Random
from html import escape
import colorsys, re
HEX=re.compile(r'#[0-9a-fA-F]{6}\b')
def _remap(m):
 c=m.group(0); r,g_,b=(int(c[i:i+2],16)/255 for i in (1,3,5)); h,l,s=colorsys.rgb_to_hls(r,g_,b); hd=h*360
 if l>=.9: return '#ffffff' if l>.965 else '#f8f7f3'
 if l<.32 or s<.1: H,S,L=30/360,.05,(l*.62 if l<.32 else l)
 elif (hd<16 or hd>330) and s>.28: H,S,L=5/360,min(.7,s),l*.95
 elif hd<70: H,S,L=28/360,s*.42,l+(1-l)*.22
 else: H,S,L=205/360,s*.3,l+(1-l)*.18
 return '#%02x%02x%02x'%tuple(round(v*255) for v in colorsys.hls_to_rgb(H,L,S))
def INK(t):return HEX.sub(_remap,t)
def wash(body):return f'<g filter="url(#wash)">{body}</g>'
D=Path(__file__).resolve().parents[1]; E=D/'export'; W=D/'web'
def path(d,fill='none',s='#514939',w=3,extra=''):return f'<path d="{d}" fill="{fill}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" {extra}/>'
def ell(x,y,a,b,c,s='none',w=2):return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{c}" stroke="{s}" stroke-width="{w}"/>'
def text(x,y,s,size=20,c='#273f40',anchor='start'):return f'<text x="{x}" y="{y}" fill="{c}" font-family="Songti SC, PingFang SC, serif" font-size="{size}" text-anchor="{anchor}">{escape(s)}</text>'
def g(body,t='',attr=''):return f'<g transform="{t}" {attr}>{body}</g>'
def use(id,x=0,y=0,k=1,rot=0,attr=''):return f'<use href="#{id}" xlink:href="#{id}" transform="translate({x} {y}) rotate({rot}) scale({k})" {attr}/>'
def sym(id,body):return f'<g id="{id}">{body}</g>'
ink='#534735'; ginger='#d69149'; ivory='#f9e7c6'; blue='#36536c'; plum='#b46571'; gold='#c98c40'; jade='#537a70'
def grad(id,stops,rad=False):
 t='radialGradient' if rad else 'linearGradient'; return f'<{t} id="{id}">'+''.join(f'<stop offset="{i/(len(stops)-1)}" stop-color="{c}"/>' for i,c in enumerate(stops))+f'</{t}>'

INKC='rgb(40,37,33)'; SIE='rgb(214,152,92)'; SIE2='rgb(158,98,56)'; PINK='rgb(238,160,156)'; AMB='rgb(224,170,66)'; FUR='rgb(255,253,249)'
def _P(pts):return ' '.join(f'{x:.1f} {y:.1f}' for x,y in pts)
def fluffy(pts,amp,seed,closed=True,cheek=None):
 r=Random(seed); n=len(pts); cx=sum(x for x,_ in pts)/n; cy=sum(y for _,y in pts)/n
 d=f'M{pts[0][0]:.1f} {pts[0][1]:.1f}'; tips=[]
 rng=range(n if closed else n-1)
 for k in rng:
  x1,y1=pts[k]; x2,y2=pts[(k+1)%n]; mx,my=(x1+x2)/2,(y1+y2)/2; dx,dy=x2-x1,y2-y1; L=(dx*dx+dy*dy)**.5 or 1; nx,ny=dy/L,-dx/L
  if nx*(mx-cx)+ny*(my-cy)<0:nx,ny=-nx,-ny
  a=amp*(.7+.7*r.random())*(cheek(mx,my) if cheek else 1)
  tx,ty=mx+nx*a,my+ny*a; d+=f' Q{tx:.1f} {ty:.1f} {x2:.1f} {y2:.1f}'; tips.append((tx,ty,nx,ny))
 return (d+'Z' if closed else d),tips
def hairs(tips,seed,c=INKC,op=.28,w=.8,inner=None):
 r=Random(seed); d=''
 for tx,ty,nx,ny in tips:
  for _ in range(2):
   L=3+r.random()*4; j=r.uniform(-.6,.6); ax,ay=nx*cos(j)-ny*sin(j),nx*sin(j)+ny*cos(j)
   bx,by=tx-nx*(2+r.random()*4),ty-ny*(2+r.random()*4); d+=f'M{bx:.1f} {by:.1f} q{-ay*2:.1f} {ax*2:.1f} {ax*L:.1f} {ay*L:.1f}'
 out=f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" opacity="{op}"/>'
 if inner:
  d=''
  for tx,ty,nx,ny in tips:
   for k in range(3):
    dd=10+r.random()*16; bx,by=tx-nx*dd+r.uniform(-4,4),ty-ny*dd+r.uniform(-4,4); L=4+r.random()*5; d+=f'M{bx:.1f} {by:.1f} l{nx*L:.1f} {ny*L:.1f}'
  out+=f'<path d="{d}" fill="none" stroke="{inner}" stroke-width=".9" stroke-linecap="round" opacity=".32"/>'
 return out
def taper(x,y,ang,L,wd):
 dx,dy=cos(ang),sin(ang); nx,ny=-dy,dx; x2,y2=x+dx*L,y+dy*L; mx,my=(x+x2)/2,(y+y2)/2
 return f'M{x:.1f} {y:.1f} Q{mx+nx*wd:.1f} {my+ny*wd:.1f} {x2:.1f} {y2:.1f} Q{mx-nx*wd*.5:.1f} {my-ny*wd*.5:.1f} {x:.1f} {y:.1f}Z'
def wetg(body,clip=None,op=1):
 b=f'<g filter="url(#wet)" opacity="{op}">{body}</g>'
 return f'<g clip-path="url(#{clip})">{b}</g>' if clip else b
def fp(d,c,op=1):return f'<path d="{d}" fill="{c}" opacity="{op}"/>'
def outline(d,w=3.2):return f'<path d="{d}" fill="none" stroke="{INKC}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="170 5 80 4 120 6" filter="url(#dry)"/>'
def head_pts(n=46):
 out=[]
 for k in range(n):
  a=2*pi*k/n; sa=sin(a); out.append((106*cos(a)*(1+.1*max(0,sa)),-8+84*sa+ (8*max(0,sa)**3)))
 return out
def newcat():
 hd,ht=fluffy(head_pts(),7,11,cheek=lambda x,y:1.9 if abs(x)>85 and y>-10 else 1)
 ears=''
 for sgn in (-1,1):
  ed,et=fluffy([(sgn*96,-34),(sgn*92,-92),(sgn*78,-120),(sgn*58,-96),(sgn*32,-78)],4,20+sgn,closed=False)
  ears+=fp(ed+'Z',FUR)+wetg(fp(taper(sgn*82,-48,-pi/2+sgn*(-.12),58,13),PINK,.75))+wetg(fp(f'M{sgn*96} -40 L{sgn*84} -112 L{sgn*60} -92Z',SIE,.55))+outline(ed,3)+hairs(et,30+sgn)
 bd,bt=fluffy([(-104,178),(-104,130),(-92,96),(-66,70),(66,70),(92,96),(104,130),(104,178)],8,5,closed=False)
 body=fp(bd+'Z',FUR)+wetg(fp('M-110 90 Q-60 110 -70 180 L-120 180Z M110 90 Q60 110 70 180 L120 180Z',SIE,.6)+fp(taper(-100,120,.35,40,7)+taper(-104,146,.3,38,7)+taper(100,120,pi-.35,40,7)+taper(104,146,pi-.3,38,7),SIE2,.7),'catbody')+outline(bd,3.4)+hairs(bt,6,inner=SIE2)
 face=fp(hd,FUR)+wetg(fp('M-80 -60 Q0 -110 80 -60 Q50 -30 0 -40 Q-50 -30 -80 -60Z',SIE,.55)+fp('M-120 -20 Q-80 -10 -84 50 L-130 60Z M120 -24 Q86 -12 92 40 L130 50Z',SIE,.5)+fp(taper(-20,-86,1.25,32,6)+taper(0,-90,pi/2,34,6)+taper(20,-86,pi-1.25,32,6)+taper(-112,6,.12,30,6)+taper(-112,22,.02,26,5)+taper(112,6,pi-.12,30,6)+taper(112,22,pi-.02,26,5),SIE2,.75),'cathead')
 face+=hairs(ht,12,inner=SIE2)+outline(hd,3.4)
 for x in (-40,40):
  face+=ell(x,5,22,23,'#ffffff',INKC,1.4)+ell(x+2,7,17,17,AMB)+f'<circle cx="{x+2}" cy="{7}" r="17" fill="none" stroke="{SIE2}" stroke-width="1.4"/>'+ell(x+3,8,7.5,11,INKC)+ell(x-4,-1,5,5,'#ffffff')+ell(x+9,15,2.2,2.2,'#ffffff')
  face+=f'<ellipse cx="{x}" cy="5" rx="32" ry="30" fill="rgba(200,215,225,.12)" stroke="{INKC}" stroke-width="3.6" filter="url(#dry)"/>'+path(f'M{x-22} -10 q8 -12 18 -13',s='#ffffff',w=3)
 face+=path('M-8 4 Q0 -4 8 4',s=INKC,w=3.4)+path('M-72 0 l-16 -6 M72 0 l16 -6',s=INKC,w=3)
 face+=wetg(ell(-66,40,15,7,PINK)+ell(66,40,15,7,PINK),op=.6)+path('M-7 30 Q0 25 7 30 Q5 35 0 37 Q-5 35 -7 30Z',PINK,INKC,1.2)+path('M0 37 Q-1 45 -9 43 M0 37 Q2 45 10 42',s=INKC,w=1.8)
 face+=f'<path d="M-74 34 l-46 -8 M-72 42 l-48 4 M74 34 l46 -8 M72 42 l48 4" stroke="{INKC}" stroke-width="1.1" opacity=".7" fill="none"/>'
 scarf=wetg(fp('M-84 66 Q0 96 84 66 L80 92 Q0 118 -80 92Z M18 98 L40 140 L16 136 L4 104Z','#5f7484',.85))+path('M-84 66 Q0 96 84 66 L80 92 Q0 118 -80 92Z M18 98 L40 140 L16 136 L4 104Z',s=INKC,w=2.2)+path('M-56 86 Q-20 98 6 96 M30 92 Q52 88 66 80',s='#c9d2d8',w=2)
 clips=f'<clipPath id="cathead"><path d="{hd}"/></clipPath><clipPath id="catbody"><path d="{bd}Z"/></clipPath>'
 return clips, ears+body+face+scarf
def pawshape(L):
 pts=[(-38,-L),(-39,-L*.66),(-40,-L*.33)]
 for k in range(13):a=pi-pi*k/12;pts.append((42*cos(a),-34+40*sin(a)))
 pts+=[(40,-L*.33),(39,-L*.66),(38,-L)]
 return pts
def newpaw(L,tag):
 d,t=fluffy(pawshape(L),5,40+L,closed=False)
 b=fp(d+'Z',FUR)+wetg(fp(''.join(taper(-44,-L+k*44+20,.18,50,8) for k in range(max(1,int((L-60)/44)))),SIE,.55),f'clip{tag}')+outline(d,3)+hairs(t,41+L,inner=SIE2)
 b+=path('M-14 4 q-3 -8 -1 -15 M14 4 q3 -8 1 -15',s=INKC,w=2)
 return f'<clipPath id="clip{tag}"><path d="{d}Z"/></clipPath>',b
def mkdefs():
 z=grad('fur',['#e2c7a8','#f3e6d6','#fbf6ef'])+grad('bg',['#ffffff','#ffffff','#f6f6f3'])+grad('mat',['#d3d6d2','#eceeeb','#dadcd8'])+grad('orbG',['#f8ebea','#c2c1df','#9a8fbc','#686c91'],True)+grad('brass',['#a07139','#f0cc78','#c39649'])
 r=Random(47); grain=''.join(ell(r.randrange(100),r.randrange(100),r.randrange(1,4),.6,r.choice(['#fff8d9','#453e2e'])) for _ in range(100)); z+=f'<pattern id="grain" width="100" height="100" patternUnits="userSpaceOnUse"><g opacity=".07">{grain}</g></pattern>'
 z+='<filter id="wash" x="-2%" y="-2%" width="104%" height="104%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.6" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="3.4" result="b"/><feColorMatrix in="b" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 .55 0" result="h"/><feBlend in="d" in2="h" mode="multiply"/></filter>'
 z+='<filter id="cloud" x="-40%" y="-40%" width="180%" height="180%"><feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="4" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="55" xChannelSelector="R" yChannelSelector="B" result="d"/><feGaussianBlur in="d" stdDeviation="24"/></filter>'
 cp,pb=newpaw(95,'paw'); cl,lb=newpaw(330,'long'); cc,cb=newcat(); z+=cp+cl+cc+sym('paw',pb)
 z+='<filter id="wet" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="2.2"/></filter><filter id="dry" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="1" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G"/></filter>'
 z+=sym('banner',path('M-16 30 L-17 -64 M-30 -56 L32 -56',s='#66503c',w=5)+path('M-26 -54 Q0 -50 27 -55 L24 9 11 4 0 14 -10 4 -24 10Z','#c06a56',ink,2)+path('M-19 -47 L20 -47 18 -2 7 -6 0 3 -7 -6 -18 1Z','#f0d397','none')+path('M-7 -26 Q5 -46 13 -30 Q18 -20 0 -16 Q-13 -17 -7 -26Z',blue,'none')+ell(2,-28,5,5,'#f5ddad')+path('M-26 10 l-2 7 m52 -9 l3 7',s=gold,w=3))
 z+=sym('bell',path('M-5 -30 Q-6 -45 -2 -50 Q5 -54 7 -45 L5 -29Z','#805239',ink,2)+ell(0,13,6,8,gold,ink)+path('M-25 10 Q-15 -1 -14 -16 Q-14 -30 0 -32 Q15 -32 17 -15 Q17 -2 27 9 Q8 21 -25 10Z','url(#brass)',ink,3)+path('M-20 7 Q0 14 21 7 M-8 -15 Q-7 -21 -3 -23',s='#fbde98',w=3))
 z+=sym('orb',ell(0,17,26,9,'#745244',ink)+path('M-25 10 Q0 18 25 10 L20 20 Q0 28 -22 20Z','#947048',ink,2)+ell(0,-11,31,31,'url(#orbG)',ink,2.8)+path('M-20 -20 Q-14 -35 -3 -34 M3 6 Q12 7 18 -3',s='#faf0e8',w=3.5)+ell(9,-21,2.2,2.2,'#fff1ce'))
 z+=sym('cat',cb)
 coin=ell(0,0,21,19,'url(#brass)',ink,2)+ell(0,0,17,15,'none','#947543',1.5)+path('M-5 -5 h10 v10 h-10Z','#7c8e79',ink,2)+path('M-14 -4 l2 7 M10 -9 l4 6 M2 11 l4 -2',s='#f4d67f',w=2); z+=sym('coin',coin)
 z+=sym('coinB',ell(0,0,21,19,'#9a6a3c',ink,2)+ell(0,0,17,15,'none','#6f4b2c',1.5)+path('M-5 -5 h10 v10 h-10Z','#7c8e79',ink,2)+path('M-13 6 q4 6 10 6 M7 -12 q6 3 7 9',s='#d6a865',w=2))
 z+=sym('longpaw',lb)
 seal='';
 for i,(x,y,c) in enumerate([(-26,-8,'#b76a57'),(-8,-14,'#8fa29a'),(11,-12,'#c5ac70'),(29,-7,'#71859b')]):seal+=g(path('M-8 17 l-1 -33 10 -4 8 4 v33 l-9 4Z',c,ink,2)+path('M-9 -16 l10 4 8 -4 M1 -12 v31',s=ink,w=1.4),f'translate({x} {y})')
 z+=sym('seal',seal)+sym('cash',use('coin',-12,-15,.85,-16)+use('coin',18,0,.85,10)+use('coin',-14,15,.85,8)); branch=path('M-37 24 Q-6 3 32 -27 M-14 10 Q-15 -2 -12 -14 M5 -7 L23 -4',s='#715343',w=4)
 for x,y in [(-11,-12),(3,-6),(23,-6),(29,-24),(-25,13)]:
  for j in range(5):branch+=ell(x+5*cos(j*2*pi/5),y+5*sin(j*2*pi/5),4.8,4.8,plum)
  branch+=ell(x,y,2.3,2.3,'#f2cc78')
 z+=sym('branch',branch); square=path('M-32 -32 h64 v64 h-64Z','#c59a63',ink,2.5)+path('M-26 -26 h52 v52 h-52Z','#e2c89c',ink,1.8)+path('M-9 -26 v52 M9 -26 v52 M-26 -9 h52 M-26 9 h52',s=ink,w=1.4)
 for j,(x,y) in enumerate([(a,b) for a in [-17,0,17] for b in [-17,0,17]]):square+=path(f'M{x-4} {y+2} l4 -5 4 6',s=[blue,plum,ink][j%3],w=2.5)
 z+=sym('square',square)+sym('sky',path('M-16 29 Q-3 26 -3 12 h6 q0 14 15 16Z','#b7894c',ink,2)+ell(0,-7,25,25,'none',ink,4)+ell(0,-7,24,24,'none','#d2a34c',3)+g(ell(0,0,32,9,'none','#bc8c43',4),'translate(0 -7) rotate(-27)')+g(ell(0,0,9,26,'none','#d4ac62',3),'translate(0 -7) rotate(-23)')+ell(0,-7,5,5,blue))
 card=path('M-15 -25 h30 v50 h-30Z','#445c78',ink,2)+path('M-11 -21 h22 v42 h-22Z','none','#d7bc90',1.4)+path('M0 -12 L3 -3 9 0 3 3 0 12 -3 3 -9 0 -3 -3Z','#dfc58d','none'); z+=sym('card',card)+sym('cards',use('card',-10,1,1,-14)+use('card',1,0,1,1)+use('card',10,2,1,14))
 z+=sym('cup',ell(6,5,26,24,'#759587')+ell(0,0,23,23,'#b9c7b4','#607d72',2)+ell(0,0,18,18,'#caa266','#73968a',2)+path('M-12 -11 q7 -6 17 -4',s='#f6dfaa',w=2)); return '<defs>'+z+'</defs>'
DEFS=INK(mkdefs()); modes=['四柱','六爻','梅花','奇门','星盘','塔罗']; props=['banner']*4+['bell','orb']; objs=['seal','cash','branch','square','sky','cards']; pos=[(132,185),(309,184),(477,190),(140,327),(312,326),(484,323)]
def rect(x,y,w,h,c):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>'
def grain():return rect(0,0,640,480,'url(#grain)')
def pool(spots,op=.1):return g(''.join(ell(*q) for q in spots),'',f'filter="url(#cloud)" opacity="{op}"')
def tabletop():return rect(0,0,640,480,'#ffffff')+pool([(40,10,200,60,'#3e4341'),(640,480,230,90,'#3a3f3d'),(0,470,110,60,'#50544f')],.11)+path('M-10 26 Q180 38 350 20 T650 14',s='#4f514d',w=5,extra='opacity=".22"')+use('cup',60,70,.83)+path('M488 24 Q545 18 604 27 l-1 64 q-52 8 -111 2Z','#e5d1a3','#9f9676',1.6)+path('M495 31 q50 -5 101 1 M498 85 q45 5 97 -1',s='#bb9873',w=1.4)
def face(i):
 p=props[i]; bg=rect(0,0,640,480,'#ffffff')+pool([(320,230,210,150,'#555a58')],.1)
 for x in [40,85,525,570]:bg+=path(f'M{x} 0 q6 68 -13 106',s='#bf9b86',w=3)
 return bg+use('cat',320,212,1.5)+path('M0 403 Q290 382 640 403 V480 H0Z','url(#mat)',ink,2)+use('cup',127,423,.78)+use(p,452,300,1.4, -8 if i<4 else 0)+use('paw',450,352,.66,-150)+use('paw',232,418,.7,-6)+grain()
def angle(i):return rect(0,0,640,480,'#ffffff')+pool([(315,70,230,110,'#555a58')],.09)+use('cat',315,41,1.37)+path('M80 130 Q335 117 554 134 L696 480 H-66Z','url(#mat)',ink,3)+use('cup',112,181,.75)+path('M455 139 l78 3 9 37 -83 1Z','#e5d1a3','#9f9676',1.6)+''.join(use(o,148+j%3*157,246+j//3*104,1+j//3*.2,-8+j*3) for j,o in enumerate(objs))+use(props[i],484,155,.76, -46 if i<4 else 0)+use('paw',472,146,.72,-29)+grain()
def stationary(i):return use(props[i],552,65,.78,-62 if i<4 else 0)
def table(i,phase='idle',old=None):
 b=tabletop();
 for j,(x,y) in enumerate(pos):
  if j==i:b+=ell(x,y+14,66,31,'#c7ccb0')+path(f'M{x-56} {y+23} q48 23 108 -1',s='#f5db95',w=4)
  b+=use(objs[j],x,y,1.44 if j==i else 1.18,(j-2)*2)
 cn=g(stationary(i),'','class="arrive"')+(g(use(old,552,65,.78,-62 if old=='banner' else 0),'','class="leave"') if old else '') if phase=='change' else stationary(i)
 return b+cn+(g(use('longpaw',540,56,.74,15),'','class="swap"') if phase=='change' else '')+grain()
def lines(vals,x,y,sc=1,dots=True):
 b='';
 for j,v in enumerate(vals):
  yy=-j*16; c=plum if dots and v in [6,9] else blue;b+=path(f'M-42 {yy} h84' if v%2 else f'M-42 {yy} h33 m18 0 h33',s=c,w=6)
  if dots and v in [6,9]:b+=ell(52,yy,3,3,'#edc489',plum,1)
 return g(b,f'translate({x} {y}) scale({sc})')
def focus(i,phase=0,vals=None):
 p=phase;b=tabletop()+stationary(i); b+=ell(317,284,183,111,'#819f90')+ell(315,274,184,111,'#e7d7b3','#927f68',3)+ell(315,274,172,100,'none','#d1b995',2)
 if i==1:
  if p==0:b+=use('cash',313,262,1.6)+use('longpaw',258,300,1,-34)+use('longpaw',372,298,1,31)
  elif p==1:
   for j,(x,y) in enumerate([(236,176),(310,128),(394,187)]):b+=path(f'M{x-10} {y+85} q15 -33 14 -58',s='#ad9f7b',w=2)+g(g(use('coin' if j!=1 else 'coinB',0,0,1.12,j*41-24),'',f'class="fly" style="animation-delay:{j*.12}s"'),f'translate({x} {y})')
  elif p==3:
   b+=g(lines([7,8,9,7,6,8],0,0,1.25),'translate(232 335)')+g(lines([7,8,8,7,7,8],0,0,1.25,False),'translate(400 335)')+path('M303 360 q20 -8 40 0 l-8 -6 m8 6 l-8 5',s=plum,w=3)
   for j,x in enumerate([268,316,364]):b+=use('coin' if j else 'coinB',x,206,.75,j*20)
  else:
   v=(vals or [7])[-1]; faces={6:'ccc',7:'Bcc',8:'BBc',9:'BBB'}[v]
   for j,x in enumerate([222,307,393]):b+=use('coinB' if faces[j]=='B' else 'coin',x,252+9*(j%2),1.0,j*16)
  if p!=3:b+=lines((vals if vals is not None else []),88,407,.94)
 elif i==0:
  for j in range(4):
   x=203+j*69;y=285+6*sin(j);h=[63,95,83,72][j] if p else 38;c=['#a87465','#7b928e','#dbb26c','#8492a5'][j]; b+=path(f'M{x-22} {y} v-{h} l35 -10 12 9 v{h} l-34 11Z',c,ink,2.6)+path(f'M{x-22} {y-h} l13 10 34 -11 M{x-9} {y-h+10} v{h}',s=ink,w=2)+text(x+6,y-h*.4,'壬戊癸丁'[j],22,'#fff2cd','middle')
 elif i==2:
  b+=use('branch',314,158,2);gs=[[8,8,8,8,8,7],[8]*6,[8,7,8,8,8,7]]
  for j in range(3 if p else 1):
   x=210+j*75 if p else 275;y=231+j*6; b+=path(f'M{x} {y} l71 -7 4 105 -69 8Z',['#e3bfac','#ecd5ae','#e8c4a0'][j],ink,2)+lines(gs[j],x+38,y+85,.59)
 elif i==3:
  for j in range(3 if p else 1):b+=g(use('square',0,0,2.65,j*3),f'translate(315 {281-j*28}) scale(1 .74) rotate(-6)',f'opacity="{1 if j==0 else .82}"')
 elif i==4:b+=use('sky',310,255,3.6,9 if p else -10)
 elif i==5:
  if not p:b+=use('cards',270,262,1.8,-12)+use('cards',375,235,1.8,7)+use('paw',361,207,.8,12)
  else:
   for j in range(3):
    x=209+j*104;b+=g(path('M-39 -63 h78 v126 h-78Z','#f1deb6',ink,2.5)+path('M-33 -57 h66 v113 h-66Z','none','#a68a62',1.5)+[use('branch',0,0,.76),use('sky',0,0,.85),use('cup',0,0,.86)][j],f'translate({x} {264-9*(j%2)}) rotate({(j-1)*5})')
 return b+grain()

def tt(x,y,s,size=18,c='#3d4a4a',anchor='start'):return f'<text x="{x}" y="{y}" fill="{c}" font-family="Courier Prime, Courier New, monospace" font-size="{size}" text-anchor="{anchor}">{escape(s)}</text>'
def slip(x,y,w,h,rows,rot=-3):
 b=path(f'M0 0 h{w} l-3 {h} h-{w-6}Z','#f4e6c4','#9f8a68',1.6)
 for k,(t,mono) in enumerate(rows):b+=(tt if mono else text)(14,28+k*26,t,17 if mono else 18)
 return g(b,f'translate({x} {y}) rotate({rot})')
def dish():return ell(317,284,183,111,'#819f90')+ell(315,274,184,111,'#e7d7b3','#927f68',3)+ell(315,274,172,100,'none','#d1b995',2)
SIGNS=[c+'\ufe0e' for c in '♈♉♊♋♌♍♎♏♐♑♒♓']
def zodiac(cx,cy,r,houses='ok',moon2=False):
 b=ell(cx,cy,r+18,(r+18)*.62,'#c9a35a',ink,2.5)+ell(cx,cy,r,r*.62,'#efe0bd',ink,2)+ell(cx,cy,r*.62,r*.62*.62,'none','#a88b5c',1.5)
 for k in range(12):
  a=k*pi/6; b+=path(f'M{cx+r*cos(a):.1f} {cy+r*.62*sin(a):.1f} L{cx+(r+18)*cos(a):.1f} {cy+(r+18)*.62*sin(a):.1f}',s=ink,w=1.5)
  a2=a+pi/12; b+=f'<text x="{cx+(r+9)*cos(a2):.1f}" y="{cy+(r+9)*.62*sin(a2)+5:.1f}" font-size="13" text-anchor="middle" fill="#5a3b20">{SIGNS[k]}</text>'
 for k in range(12):
  a=k*pi/6+.2+.05*sin(k*3)
  if houses=='ok':b+=path(f'M{cx+r*.62*cos(a):.1f} {cy+r*.384*sin(a):.1f} L{cx+r*cos(a):.1f} {cy+r*.62*sin(a):.1f}',s=blue,w=1.6)
  elif houses=='broken' and cos(a)<0.2:b+=path(f'M{cx+r*.62*cos(a):.1f} {cy+r*.384*sin(a):.1f} l{12*cos(a)} {8*sin(a)} m6 4 L{cx+r*cos(a):.1f} {cy+r*.62*sin(a):.1f}',s='#b2483a',w=2,extra='stroke-dasharray="5 5"')
  elif houses=='porph':b+=path(f'M{cx+r*.62*cos(a+.1):.1f} {cy+r*.384*sin(a+.1):.1f} L{cx+r*cos(a+.1):.1f} {cy+r*.62*sin(a+.1):.1f}',s='#c98c40',w=2.2)
 if houses=='ok':b+=path(f'M{cx-r-30} {cy+6} L{cx+r+30} {cy-6}',s=plum,w=2.5)+path(f'M{cx+14} {cy-r*.62-26} L{cx-10} {cy+r*.62+26}',s=plum,w=2.5)
 sun=(cx+r*.8*cos(4.0),cy+r*.5*sin(4.0)); b+=ell(*sun,9,9,'#e9b44c',ink,1.5)+ell(*sun,2,2,ink)
 for a,op in ([(1.95,1),(2.35,1)] if moon2 else [(1.95,1)]):
  x,y=cx+r*.8*cos(a),cy+r*.5*sin(a); b+=g(path('M6 -9 a10 10 0 1 0 0 18 a7 7 0 1 1 0 -18Z','#f5f0de',ink,1.5),f'translate({x:.1f} {y:.1f})',f'opacity="{op}"')
 if moon2:
  b+=path(f'M{cx+r*.8*cos(1.95)-12:.1f} {cy+r*.5*sin(1.95)+18:.1f} Q{cx+r*.8*cos(2.15):.1f} {cy+r*.5*sin(2.15)+40:.1f} {cx+r*.8*cos(2.35)+12:.1f} {cy+r*.5*sin(2.35)+18:.1f}',s=plum,w=2.5,extra='stroke-dasharray="4 5"')
 return b
def tarotback(x,y,rot=0,k=1):return use('card',x,y,k,rot)
def tarotface(kind,x,y,rot=0,rev=False):
 b=path('M-39 -63 h78 v126 h-78Z','#f1deb6',ink,2.5)+path('M-33 -57 h66 v113 h-66Z','none','#a68a62',1.5)
 if kind=='star':b+=path('M0 -40 L6 -24 22 -22 9 -12 13 4 0 -5 -13 4 -9 -12 -22 -22 -6 -24Z','#e8c25c',ink,1.5)+path('M-28 30 q14 -8 28 0 t28 0 M-28 40 q14 -8 28 0 t28 0',s=blue,w=3)+ell(-12,14,6,4,blue)
 if kind=='cup':b+=path('M-18 -24 h36 q0 26 -18 30 q-18 -4 -18 -30Z','#d8a64a',ink,2)+path('M0 6 v18 M-12 26 h24',s=ink,w=3)+path('M-8 -36 q8 -10 16 0',s=blue,w=3)
 if kind=='sword':b+=''.join(path(f'M{-24+k*10} -40 v58',s='#7f8a92',w=3) for k in range(6))+path('M-30 30 q30 14 60 0 l-6 14 h-48Z','#8a6b45',ink,1.5)
 return g(b,f'translate({x} {y}) rotate({rot+(180 if rev else 0)})')
def west(i):
 b=tabletop()+stationary(4 if i<3 else 5)+dish()
 if i==0:
  m=path('M-110 -75 h220 v150 h-220Z','#e9dcb6',ink,2)+path('M-110 -20 q40 -30 70 0 t70 10 t70 -25 M-60 75 q10 -50 40 -60 q30 10 20 60',s='#7d9a8c',w=2.5)+path('M-110 -30 h220 M-110 20 h220 M-40 -75 v150 M40 -75 v150',s='#c4b28e',w=1)
  b+=g(m,'translate(255 270) rotate(-4)')+ell(268,262,6,6,plum,ink,1.5)+path('M268 262 v-22',s=ink,w=2)+g(use('longpaw',275,250,.8,-8),'','class="poke"')
  b+=slip(400,175,186,138,[('格林尼治',False),('51°27′N 0°03′E',True),('2000-01-01 12:00',True),('UTC+0',True)],3)
 elif i==1:b+=zodiac(315,270,150,'none',True)+slip(455,385,160,86,[('生时未知',False),('不显宫位',False)],-3)
 elif i==2:b+=zodiac(315,270,150,'porph')+slip(440,350,175,112,[('75°N',True),('Placidus 失效',False),('改用 Porphyry',False)],3)+g(use('longpaw',575,352,.7,18),'','class="poke"')
 elif i==3:
  for k in range(9):b+=g(tarotback(0,-70,0,1.8),f'translate(315 330) rotate({-48+k*12})')
  b+=g(use('longpaw',420,250,.9,28),'','class="poke"')+tt(118,410,'78',30,'#36536c')
 elif i==4:
  b+=tarotback(250,280,-6,2)+tarotback(252,284,-6,2)+g(tarotback(380,240,8,2)+tarotback(383,236,8,2),'','class="lift"')+g(use('longpaw',390,190,.9,14),'','class="lift"')
  for k,lab in enumerate(['现况','阻力','下一步']):b+=path(f'M{160+k*155-28} 370 h56 v8 h-56Z','none','#927f68',1.5)+text(160+k*155,404,lab,16,'#5a6a60','middle')
 elif i==5:
  b+=tarotface('star',190,268,-4)+g(tarotface('cup',315,262,2,True),'','class="flip"')+tarotback(440,268,5,2.3)+tt(560,420,'76',30,'#36536c')
 return b+grain()
BR='子丑寅卯辰巳午未申酉戌亥'
def east(i):
 b=tabletop()+stationary(0)+dish()
 if i==0:
  b+=ell(300,270,140,86,'#d9c39a',ink,2.5)+ell(300,270,104,64,'#ecdcb8',ink,1.5)
  for k in range(12):
   a=k*pi/6-pi/2;b+=text(300+122*cos(a),270+76*sin(a)+7,BR[k],18,'#5a3b20' if k!=8 else '#b2483a','middle')
  a=8*pi/6-pi/2-.08;b+=path(f'M300 270 L{300+96*cos(a):.1f} {270+60*sin(a):.1f}',s=plum,w=4)+ell(300,270,7,7,ink)+g(use('longpaw',360,205,.8,-20),'','class="poke"')
  b+=slip(442,300,170,112,[('民用 16:00',True),('校正 15:52',True),('北京',False)],-3)
 elif i==1:
  for k,gz in enumerate(['丙午','庚子','丙辰','丙申']):
   x=196+k*80; b+=path(f'M{x-28} 268 h56 v62 h-56Z','none','#b2483a',3)+text(x,292,gz[0],22,'#b2483a','middle')+text(x,320,gz[1],22,'#b2483a','middle')
   b+=g(path(f'M{x-20} 210 v-70 l22 -8 18 8 v70 l-20 8Z',['#a87465','#7b928e','#dbb26c','#8492a5'][k],ink,2.4),'',f'class="lift" style="animation-delay:{k*.15}s"')
 elif i==2:
  for k,(vals,name,lab) in enumerate([([9,8,7,7,7,8],'泽火革','主'),([8,7,7,7,7,7],'天风姤','互'),([8,8,7,7,7,8],'泽山咸','变')]):
   x=205+k*112; b+=g(path('M-46 -78 h92 l-4 160 h-86Z',['#e3bfac','#ecd5ae','#e8c4a0'][k],ink,2)+text(0,-50,lab,20,'#7a5a40','middle')+lines(vals,0,40,.7,k==0)+text(0,72,name,18,'#273f40','middle'),f'translate({x} 272) rotate({(k-1)*4})',f'class="unfold" style="animation-delay:{k*.25}s"')
 elif i==3:
  b+=path('M150 385 A180 70 0 0 1 480 385',s='#7a5a40',w=3)+path('M330 316 v18',s='#b2483a',w=4)+text(330,306,'大雪',16,'#b2483a','middle')+tt(330,360,'10:53',14,'#b2483a','middle')
  b+=ell(352,318,10,10,'#f4d67f',ink,2)+g(use('longpaw',360,318,.6,75),'','class="poke"')
  b+=g(use('square',0,0,1.6),'translate(225 205)','opacity=".35"')+text(225,278,'阴遁捌局',16,'#6a6a60','middle')+g(use('square',0,0,1.9),'translate(405 200)')+text(405,284,'阴遁柒局',18,'#273f40','middle')
  b+=slip(468,330,150,60,[('12-07 10:55',True)],-2)
 elif i==4:
  nums=['肆','玖','贰','叁','伍','柒','捌','壹','陆']
  for k in range(9):
   x=228+(k%3)*88;y=180+(k//3)*72;hl=k==1
   b+=path(f'M{x-42} {y-34} h84 v68 h-84Z','#f5e5bf' if hl else '#e2cfa6',ink,2.5 if hl else 1.5)+text(x-30,y-14,nums[k],15,'#7a5a40')
   if k==1:b+=text(x,y+8,'天辅',18,'#b2483a','middle')+text(x,y+28,'值符',14,'#b2483a','middle')
   if k==2:b+=text(x,y+8,'杜门',18,'#36536c','middle')+text(x,y+28,'值使',14,'#36536c','middle')
  b+=g(use('longpaw',338,150,.55,8),'','class="poke"')
 elif i==5:
  b=table(1)[:-len(grain())]+path('M282 210 h44 v40 h-44Z','#b2483a','#7a2a20',1.5)+text(304,237,'丰',20,'#f7e7da','middle')+g(use('longpaw',360,140,.7,-10),'','class="lift"')
 return b+grain()
NS='xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"'
def svg(body,w,h):return f'<svg {NS} width="{w}" height="{h}" viewBox="0 0 {w} {h}">{DEFS}{INK(body)}</svg>'
def board(name,sub,entries):
 b=rect(0,0,1500,963,'#ffffff')+text(36,60,name,40)+text(38,96,sub,20,'#59695d');
 for j,(frame,title,note) in enumerate(entries):
  x=36+(j%3)*482;y=125+(j//3)*411;b+=f'<svg x="{x}" y="{y}" width="458" height="343.5" viewBox="0 0 640 480">{wash(frame)}</svg>'+f'<rect x="{x}" y="{y}" width="458" height="343.5" fill="none" stroke="#c8c8c2" stroke-width="1.2"/>'+text(x,y+371,title,23)+text(x,y+398,note,16,'#52655d')
 return svg(b,1500,963)
if __name__=='__main__':
 boards=[('爪边三物','同一只猫，同一张桌。看它握什么，也看它怎样松手。',[(face(0),'壹　中式 · 握幡','垂布先晃，握杆的白爪后停。'),(face(4),'贰　星盘 · 摇铃','左右换到星盘，它拎起黄铜铃，铃舌慢半拍。'),(face(5),'叁　塔罗 · 托球','换塔罗，它用爪垫托球；桌心仍用牌占读。'),(angle(0),'肆　按 A · 跟爪低头','视线沿幡杆落下，茶杯始终在画面左侧。'),(table(4,'change'),'伍　跨到星盘 · 毛爪换铃','上沿伸爪，遮住幡、带走旧物，原处落铃。'),(table(5),'陆　跨到塔罗 · 球在桌角','同一布垫、同一落点；手缩回，桌心牌叠抬起。')]),('一桌六事','方向选物，按 A 动手。桌角标记玩法，桌心才是操作的地方。',[(focus(0,1),'四柱　立印','校好生时与地点，压印起柱；侧看印面。'),(focus(1,1),'六爻　投钱','合爪后松手，三钱翻落；六次才成卦。'),(focus(2,1),'梅花　展笺','拨时辰，压枝取时；依次展开本、互、变。'),(focus(3,1),'奇门　提盘','固定时刻后层盘升起；移向一宫看门星。'),(focus(4,1),'星盘　拨环','校准出生地与时刻，转浑仪只变观察角度。'),(focus(5,1),'塔罗　翻牌','切牌后挑三张，逐张翻开；翻过不重抽。')]),('三钱过爪','不出现掷钱说明或算式。手势、铜钱和逐渐长成的爻负责说明进度。',[(table(1),'壹　靠近','移到三枚钱，钱沿反光；按 A 入席。'),(focus(1,0),'贰　握住','按住 A，爪心拢钱；不会因长按连掷。'),(focus(1,1),'叁　放手','松开 A，三钱各自翻动；力度只改弧线。'),(focus(1,2,[7]),'肆　落定','钱定之后，碟沿长出第一爻。'),(focus(1,2,[7,8,9]),'伍　亲掷六次','每次自己出手；动爻旁点一粒胭脂。'),(focus(1,3),'陆　读卦','左右对照本、变；按 B 回桌，不抹掉这一卦。')])]
 boards+=[('星盘与牌','先确认能复核的东西：地点、时刻、牌序；象征解读另一步才打开。',[(west(0),'星盘　定地','爪按图钉；回显经纬、民用时与时区。'),(west(1),'星盘　生时未知','不画四轴宫位；月亮跨座就并列两处。'),(west(2),'星盘　高纬','宫制失败先裂开，用户确认才换 Porphyry。'),(west(3),'塔罗　洗牌','按住 A 搅牌，松手锁定牌序与正逆。'),(west(4),'塔罗　切牌','上推切牌，三处牌位亮出空槽。'),(west(5),'塔罗　逐张翻','每按一次翻一张，牌堆减少；不重抽。')]),
  ('拨时与回桌','中式四盘都从“时刻”开始，用器物拨，不用表单。',[(east(0),'四柱　拨时','转时辰盘；民用与校正时刻并排。'),(east(1),'四柱　落印','四印依次抬起，纸上留下四柱。'),(east(2),'梅花　三笺','压枝之后三笺依次展开：主、互、变。'),(east(3),'奇门　交节','靠近节气时可细拨到分钟，旧局淡出。'),(east(4),'奇门　点宫','移爪选宫，星门神就近浮出。'),(east(5),'回桌　留印','按 B 抬起镜头；结果化作小印留在原处。')])]
 for k,(a,b,c) in enumerate(boards): (E/f'板{k+1}.svg').write_text(board(a,b,c))
