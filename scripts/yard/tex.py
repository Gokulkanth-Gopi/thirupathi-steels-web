import numpy as np, cv2, sys
from rect import samp, proj
from PIL import Image, ImageDraw, ImageFont
out=sys.argv[1]
def save(a,n,q=82): Image.fromarray(np.clip(a,0,255).astype('uint8')).save(f'{out}/{n}.webp',quality=q)
def plane(f,h,w): return samp(*f(h,w)).astype('uint8')
# signboard: X -3.45..0.66, Y 4.02..2.57; the corner hidden by a roof sheet is filled in
Y,X=np.meshgrid(np.linspace(4.02,2.57,452),np.linspace(-3.45,.66,1280),indexing='ij')
s=samp(*proj(X,Y,np.full_like(X,2.72))).astype('uint8'); s[:215,1105:]=(12,16,62)
b=cv2.GaussianBlur(s,(0,0),7); k=np.zeros(s.shape[:2],np.float32); k[:222,1098:]=1; k=cv2.GaussianBlur(k,(0,0),6)[...,None]; s=(s*(1-k)+b*k).astype('uint8')
Hm=cv2.getPerspectiveTransform(np.float32([[10,0],[1278,0],[1278,438],[36,444]]),np.float32([[0,0],[1280,0],[1280,448],[0,448]])); s=cv2.warpPerspective(s,Hm,(1280,448))
# block wall: real courses between 0.95 and 2.75 m, mirrored above and below
def wall(y): 
    Z=np.linspace(5.0,9.5,1024)[None].repeat(len(y),0); return samp(*proj(np.full_like(Z,-6.79),np.asarray(y)[:,None].repeat(1024,1),Z))
ys=np.linspace(3.6,0,820); m=np.where(ys>2.7,5.4-ys,ys); m=np.where(m<1.3,1.06+np.abs((m-1.06)%.48-.24)*1.0,m)
w=wall(m)*np.array([.80,.79,.77]); save(w,'wall')
# ground
Zz,X=np.meshgrid(np.linspace(4.3,2.5,700),np.linspace(-.55,.6,448),indexing='ij')
g=samp(*proj(X,np.zeros_like(X),Zz)); lo=cv2.GaussianBlur(g,(0,0),60); g=g-lo+lo.mean((0,1)); save(g,'ground')
# office wall: Z 3.1 (left) .. 0.4 (right), Y 3.6..0
H,Wd=1024,768
Y,Z=np.meshgrid(np.linspace(3.6,0,H),np.linspace(3.1,.4,Wd),indexing='ij')
o=samp(*proj(np.full_like(Z,.82),Y,Z))
px=lambda z:int((3.1-z)/2.7*Wd); py=lambda y:int((3.6-y)/3.6*H)
patch=o[py(1.2):py(.9),px(2.98):px(2.62)]  # clean painted plaster
pl=cv2.resize(patch,(Wd,H),interpolation=cv2.INTER_CUBIC); 
base=np.zeros_like(o)+np.median(o[py(2.6):py(2.3),px(2.6):px(2.2)],(0,1))
rng=np.random.default_rng(1); n=sum(cv2.resize(rng.normal(size=(k,k)),(Wd,H),interpolation=cv2.INTER_CUBIC)*a for k,a in((6,9),(20,6),(90,4),(400,3)))
base+=n[...,None]*np.array([1,.85,.4]); base*=np.array([.97,.86,.42])
mask=np.zeros((H,Wd),np.float32); mask[py(2.36):py(.80),px(2.52):px(1.12)]=1  # window and poster stay from the photo
mask=cv2.GaussianBlur(mask,(0,0),3)[...,None]; f=o*mask+base*(1-mask)
im=Image.fromarray(np.clip(f,0,255).astype('uint8')); d=ImageDraw.Draw(im); ft=ImageFont.truetype('C:/Windows/Fonts/impact.ttf',58)
d.text((px(2.5),py(.70)),'90034 61089',font=ft,fill=(38,32,22)); d.text((px(2.5),py(.42)),'95973 90271',font=ft,fill=(38,32,22))
save(np.asarray(im),'office')
t=Image.new('RGB',(64,110),(250,204,20)); d=ImageDraw.Draw(t); d.rectangle((0,0,64,30),fill=(200,30,32)); f2=ImageFont.truetype('C:/Windows/Fonts/impact.ttf',24); d.text((7,1),'AGNI',font=f2,fill='white'); d.text((8,38),'550D',font=f2,fill=(200,30,32)); [d.rectangle((9,72+i*10,54-i*8,75+i*10),fill=(60,50,20)) for i in range(3)]; save(np.asarray(t),'tag',90)
P=Image.new('RGB',(1300,1000)); P.paste(Image.fromarray(s).resize((640,226)),(0,0)); [P.paste(Image.open(f'{out}/{n}.webp').resize(z),p) for n,z,p in(('wall',(640,512),(0,240)),('office',(600,800),(660,0)),('ground',(160,250),(0,750)),('tag',(100,170),(200,760)))]; P.save('t.png')
