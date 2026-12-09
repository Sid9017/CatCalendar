"""Bake the offline cat welcome loop. No image morph across different head poses.
Usage: python render.py OUTPUT.mp4  (numpy, opencv-python-headless, ffmpeg)
"""
from pathlib import Path
import subprocess
import sys
import cv2 as cv
import numpy as np

ROOT = Path(__file__).resolve().parent
W,H,FPS = 640,480,48
Y,X = np.mgrid[:H,:W].astype('float32')
XY = np.dstack([X,Y])
sheet = cv.imread(str(ROOT/'poses/lick-sheet.jpg'))
# First drawing of the approved lick sheet; keep the original crop and palette.
base=cv.resize(sheet[33:291,32:376],(W,H),interpolation=cv.INTER_LANCZOS4)
closed = cv.imread(str(ROOT/'poses/key3.png'))
muzzle = cv.imread(str(ROOT/'poses/yawn-muzzle.png'))

def smooth(t):
    t=np.clip(t,0,1); return t*t*(3-2*t)

def remap(im,coords):
    return cv.remap(im,coords.astype('float32'),None,cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)

def mix(im,layer,weight):
    w = weight[:,:,None]; return np.rint(im*(1-w)+layer*w).astype('uint8')

# Sample closed eyelids from the approved dozing portrait (including its ink
# crease). Only the area INSIDE the rim is sampled; rims always belong to base.
lids=[]
for x,y,rx,ry,sx,sy in [(268,184,25,23,263,301),(386,184,25,23,386,301)]:
    u=(X-x)/rx; v=(Y-y)/ry
    texture=remap(closed,np.dstack([sx+u*30,sy+v*23]))
    radius=np.sqrt(u*u+v*v); mask=smooth((1.17-radius)/.12)
    lids.append((u,v,texture,mask))

# A frontal, painted muzzle INCLUDING both whisker pads and the inked chin.
# Coordinates relative to the 140x110 source crop. Anchor the upper lip at
# (67,30); the slightly off-axis chin is centered below the nose as it moves.
def open_jaw(image, amount):
    height = 4 + 46*amount
    depth = (Y-248)/height
    width = .38+.73*np.sqrt(amount)
    sx = 67 + (X-324)/width + 6*np.clip(depth,0,1)
    sy = 30 + np.where(Y<248,(Y-248)/1.25,depth*55)
    cheek = np.abs((X-324)/70)
    throat = smooth((Y-248)/54)*(1-smooth((Y-308)/92))*np.exp(-cheek**2)
    lowered = remap(image,np.dstack([X,Y-10*amount*throat]))
    # Feather only in the pale surrounding fur, never along the mouth opening.
    footprint=np.sqrt(((sx-69)/59)**2 + ((sy-51)/60)**2)
    weight = smooth((1-footprint)/.32)*smooth((Y-236)/11)
    return mix(lowered,remap(muzzle,np.dstack([sx,sy])),weight*smooth(amount/.30))

def gesture(n,pose):
    for i in range(n):
        t=i/(n-1); dx,dy,angle,blink,gape=pose(t)
        image=base
        if blink>.001:
            for u,v,tex,mask in lids:
                # Top and lower lids approach the painted crease, revealing a
                # shrinking slit rather than blending a second eyeball over it.
                aperture=1.32*(1-blink)*np.sqrt(np.maximum(.02,1-(u/1.17)**2))
                center=.19*blink*(1-u*u)
                cover=smooth((np.abs(v-center)-aperture)/.13+blink**14)
                image=mix(image,tex,cover*mask)
        if gape>.001:
            image=open_jaw(image,gape)
        # A rigid transform for the ENTIRE head (both ears, eyes, rims and
        # mouth). Ease the transform out across the soft chest only. Paws and
        # table don't move. There are no independently sliding ear/eye meshes.
        if max(abs(dx),abs(dy),abs(angle))>.0001:
            w=1-smooth((Y-315)/96); a=np.deg2rad(angle)*w
            xx=X-323-dx*w; yy=Y-221-dy*w
            image=remap(image,np.dstack([323+np.cos(a)*xx+np.sin(a)*yy,221-np.sin(a)*xx+np.cos(a)*yy]))
        yield image

def bump(t,a,b,c,d): return smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)))

def breathe(t):
    b=np.sin(t*np.pi)**2
    return 0,-2*b,0,bump(t,.44,.50,.51,.58),0

def watch(t):
    k=bump(t,.04,.34,.65,.95)
    return -9*k,-9*k,6*k,bump(t,.68,.72,.73,.78),0

def nap(t):
    k=bump(t,.05,.43,.72,.90); sleep=bump(t,.1,.37,.72,.88)
    return 2*k,(32+1.6*np.sin(t*19))*k,2.2*k,sleep,0

def stretch(t):
    k=bump(t,.05,.40,.64,.95); gape=bump(t,.16,.48,.61,.85)
    return -1*k,-10*k,-4*k,k,gape

def movie():
    yield from gesture(100,breathe); yield from gesture(160,watch)
    yield from gesture(204,nap); yield from gesture(150,stretch)
    yield from gesture(56,breathe)

if __name__=='__main__':
    cv.setNumThreads(2)
    args=['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','640x480','-r',str(FPS),'-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[1]]
    with subprocess.Popen(args,stdin=subprocess.PIPE) as p:
        for frame in movie(): p.stdin.write(frame.tobytes())
        p.stdin.close(); assert p.wait()==0
