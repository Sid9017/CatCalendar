import json, sys
sys.path.insert(0, sys.argv[1])
from draw import *
def fr(body): return f'<svg viewBox="0 0 640 480" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">{wash(INK(body))}</svg>'
F={}
for i in range(6):
    F[f'face{i}']=(face(i),'猫先生迎客。左右换玩法，它手里的幡、铃、球跟着换；按 A 随爪低头。')
    F[f'angle{i}']=(angle(i),'镜头沿手中器物落到桌面，它把器物放进右上角布垫。')
    F[f'table{i}']=(table(i),'左右挑桌上器物；按 A 动手，按 B 抬头回到猫先生。')
    for old in ['banner','bell','orb']:
        if old!=props[i]: F[f'swap{i}{old}']=(table(i,'change',old),'毛爪从上沿伸入，遮住旧器物、带走，原处落下新的。')
SEQ={0:[('e0',east(0),'左右拨时辰盘，上下细调；民用与校正时刻并排。'),('e1',east(1),'按 A，四印依次落下，纸上留下四柱。'),('f0',focus(0,1),'四柱立起，左右转看侧面。')],
 1:[('c0',focus(1,0),'按住 A：两只爪把三钱拢在掌心。'),('c1',focus(1,1),'松开 A：三钱各自翻落，力度只改弧线。'),('c2',focus(1,2,[7]),'钱定，碟边长出第一爻。'),('c3',focus(1,2,[7,8,9]),'每一爻都亲手掷；动爻点一粒胭脂。'),('c4',focus(1,3),'六爻成卦，本卦与变卦并排。')],
 2:[('m0',focus(2,0),'左右拨时辰，按 A 压下梅枝。'),('m1',east(2),'三笺依次展开：主、互、变。')],
 3:[('q0',east(3),'靠近节气可以细拨到分钟，旧局淡去。'),('q1',focus(3,1),'按 A，层盘升起。'),('q2',east(4),'移爪选宫，星门神就近浮出。')],
 4:[('w0',west(0),'按下图钉选地点；回显经纬、民用时与时区。'),('w1',west(1),'生时未知：不画四轴宫位，月亮跨座就并列。'),('w2',west(2),'高纬：宫制失败先裂开，确认后才换宫制。'),('w3',focus(4,1),'左右转浑仪，只改观察角度，不改盘。')],
 5:[('t0',west(3),'按住 A 搅牌，松手锁定牌序与正逆。'),('t1',west(4),'上推切牌，三处牌位亮出空槽。'),('t2',west(5),'每按 A 翻一张，牌堆减一；不重抽。')]}
for m,seq in SEQ.items():
    for k,b,c in seq: F[k]=(b,c)
F['back']=(east(5),'按 B 抬起镜头；结果化作小印留在桌上。')
frames={k:fr(b) for k,(b,c) in F.items()}; caps={k:c for k,(b,c) in F.items()}
seqs={m:[k for k,_,_ in s] for m,s in SEQ.items()}
html=open(sys.argv[2]).read().replace('/*DATA*/','const FR='+json.dumps(frames,ensure_ascii=False)+';const CAP='+json.dumps(caps,ensure_ascii=False)+';const SEQ='+json.dumps(seqs)+';').replace('<!--DEFS-->',f'<svg width="0" height="0" style="position:absolute" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">{DEFS}</svg>')
open(sys.argv[3],'w').write(html)
