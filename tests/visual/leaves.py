# python leaves.py : draws the leafy twigs that trees are made of (needs Pillow)
import math,random,os
from PIL import Image,ImageDraw
def leaf(d,x,y,a,l,w,c,vein):
    ca,sa=math.cos(a),math.sin(a); P=[(0,0),(.18,.32),(.42,.5),(.7,.34),(1,0),(.7,-.34),(.42,-.5),(.18,-.32)]
    pts=[(x+(u*l)*ca-(v*w)*sa,y+(u*l)*sa+(v*w)*ca) for u,v in P]; d.polygon(pts,fill=c)
    half=[pts[0],pts[1],pts[2],pts[3],pts[4]]; d.polygon(half,fill=tuple(min(255,int(k*1.13)) for k in c[:3])+(255,)); d.line([pts[0],pts[4]],fill=vein,width=2)
def spray(S,seed,base,narrow):
    r=random.Random(seed); im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im); twigs=[]
    def grow(x,y,a,l,w,dep):
        n=9
        for i in range(n):
            nx,ny=x+math.cos(a)*l/n,y+math.sin(a)*l/n; twigs.append((x,y,nx,ny,max(2,w*(1-i/n*.6)),a,dep+i/n)); x,y=nx,ny; a+=r.uniform(-.13,.13)
            if dep<2 and i>0 and r.random()<(.95 if dep==0 else .5): grow(x,y,a+r.choice([-1,1])*r.uniform(.5,1.05),l*r.uniform(.36,.56)*(1-.35*i/n),w*.55,dep+1)
    grow(S*.5,S*.985,-math.pi/2+r.uniform(-.1,.1),S*.7,S*.016,0)
    for x,y,X,Y,w,a,k in twigs: d.line([(x,y),(X,Y)],fill=(74,58,42,255),width=int(w))
    L=[]
    for x,y,X,Y,w,a,k in twigs:
        for _ in range(2 if k>.35 else 1): L.append((r.random(),x+(X-x)*r.random(),y+(Y-y)*r.random(),a+r.choice([-1,1])*r.uniform(.25,1.25)))
    L.sort()
    for z,x,y,a in L:
        l=S*r.uniform(.048,.078); g=.58+.5*z+r.uniform(-.08,.08); warm=r.uniform(-.05,.12)*z
        c=(int(min(255,base[0]*g*(1+warm*1.6))),int(min(255,base[1]*g*(1+warm*.5))),int(min(255,base[2]*g*(1-warm))),255); leaf(d,x,y,a,l,l*(.42 if narrow else .62),c,tuple(int(k*.78) for k in c[:3])+(255,))
    return im
def sheet(name,base,seed,narrow):
    S=1024; o=Image.new('RGBA',(2*S,2*S),(0,0,0,0))
    for i in range(4): o.paste(spray(S,seed+i,base,narrow),((i%2)*S,(i//2)*S))
    o=o.resize((1024,1024),Image.LANCZOS); a=o.split()[3]; from PIL import ImageFilter
    # colour under the see-through parts, so the edges do not turn dark
    rgb=o.convert('RGBA'); bg=Image.new('RGBA',o.size,tuple(int(k*.75) for k in base)+(255,)); bg.alpha_composite(rgb); bg.putalpha(a)
    bg.save(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','public','assets','tex',name+'.webp'),quality=82,method=6,exact=True); print(name)
sheet('leaf_a',(100,122,58),11,False); sheet('leaf_b',(72,104,60),51,True)
