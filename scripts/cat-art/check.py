"""Check decoded frames, not only source poses. Usage: python check.py VIDEO"""
import sys
import cv2 as cv
import numpy as np
from render import base, breathe, watch, nap, stretch

cap=cv.VideoCapture(sys.argv[1]); fps=cap.get(cv.CAP_PROP_FPS)
timeline=[p(i/(n-1)) for n,p in [(100,breathe),(160,watch),(204,nap),(150,stretch)] for i in range(n)]
timeline += [breathe(i/55) for i in range(56)]
# Regions are wholly within the rigid head; exclude animated lids, not the rims.
mask=np.zeros(base.shape[:2],np.uint8)
for x,y,rx,ry in [(267,184,39,34),(386,184,39,34)]:cv.ellipse(mask,(x,y),(rx,ry),0,0,360,255,5)
mask[35:136,147:237]=255;mask[34:136,405:496]=255;mask[61:106,268:364]=255
first=None; prev=None; errors=[]; deltas=[]; f=0
while True:
    ok,img=cap.read()
    if not ok:break
    assert img.shape==base.shape and f<len(timeline)
    if first is None:first=img.copy()
    if prev is not None:
        delta=cv.absdiff(img[:315],prev[:315]).mean();deltas.append((delta,f))
    pose=timeline[f]
    if pose is not None:
        dx,dy,angle,_,_=pose
        matrix=cv.getRotationMatrix2D((323,221),-angle,1);matrix[:,2]+=(dx,dy)
        ref=cv.warpAffine(base,matrix,(640,480),borderMode=cv.BORDER_REPLICATE)
        roi=cv.warpAffine(mask,matrix,(640,480),flags=cv.INTER_NEAREST)>0
        errors.append((float(cv.absdiff(ref,img)[roi].mean()),f))
    prev=img; f+=1
cap.release(); assert f==len(timeline) and fps==48
seam=cv.absdiff(first,prev).mean(); print(f'{f} frames at {fps} fps; {len(errors)} rigid-head checks; worst MAE (0–255), frame:',max(errors),'loop seam:',seam)
print('Largest adjacent-frame changes (head), highest first:',sorted(deltas,reverse=True)[:8])
assert max(errors)[0]<6 and seam<2, 'Head drift or loop discontinuity'
