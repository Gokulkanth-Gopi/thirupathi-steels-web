import numpy as np
from PIL import Image
im=np.asarray(Image.open('p.jpg').convert('RGB')).astype(float); print(im.shape)
K=im.shape[1]/2000
A=np.arctan(.375); c,s=np.cos(A),np.sin(A)
# store axes: X across, Z along the shed, Y up (eye 1.5)
def proj(X,Y,Z):
    x=X*c+Z*s; z=-X*s+Z*c
    return 1000+780*x/z, 740-780*(Y-1.5)/z
def samp(u,v):
    u=np.clip(u*K,0,im.shape[1]-2); v=np.clip(v*K,0,im.shape[0]-2); a=u.astype(int); b=v.astype(int); f=(u-a)[...,None]; g=(v-b)[...,None]
    return (im[b,a]*(1-f)+im[b,a+1]*f)*(1-g)+(im[b+1,a]*(1-f)+im[b+1,a+1]*f)*g
def quad(q,w,h,name):
    # homography from unit square to the photo
    (x0,y0),(x1,y1),(x2,y2),(x3,y3)=q
    M=[];B=[]
    for (X,Y),(x,y) in zip([(0,0),(1,0),(1,1),(0,1)],q):
        M+= [[X,Y,1,0,0,0,-X*x,-Y*x],[0,0,0,X,Y,1,-X*y,-Y*y]]; B+=[x,y]
    H=np.append(np.linalg.solve(np.array(M,float),np.array(B,float)),1).reshape(3,3)
    X,Y=np.meshgrid((np.arange(w)+.5)/w,(np.arange(h)+.5)/h); P=np.stack([X,Y,np.ones_like(X)],-1)@H.T
    Image.fromarray(samp(P[...,0]/P[...,2],P[...,1]/P[...,2]).astype('uint8')).save(name)
if __name__=='__main__':
    Y,X=np.meshgrid(np.linspace(4,0,800),np.linspace(-6.7,.8,1500),indexing='ij')
    Image.fromarray(samp(*proj(X,Y,np.full_like(X,2.72))).astype('uint8')).save('front.png')
    Y,Z=np.meshgrid(np.linspace(3.6,0,720),np.linspace(1.1,3.1,400)[::-1],indexing='ij')
    Image.fromarray(samp(*proj(np.full_like(Z,.82),Y,Z)).astype('uint8')).save('office.png')
    Y,Z=np.meshgrid(np.linspace(3,0,480),np.linspace(2.5,13,1680),indexing='ij')
    Image.fromarray(samp(*proj(np.full_like(Z,-6.79),Y,Z)).astype('uint8')).save('wall.png')
    Zz,X=np.meshgrid(np.linspace(4.5,.9,720),np.linspace(-2.6,.7,660),indexing='ij')
    Image.fromarray(samp(*proj(X,np.zeros_like(X),Zz)).astype('uint8')).save('ground.png')
    W=Image.new('RGB',(1640,1500))
    W.paste(Image.open('front.png').resize((1000,533)),(0,0));W.paste(Image.open('office.png'),(1010,0));W.paste(Image.open('wall.png').resize((1000,286)),(0,540));W.paste(Image.open('ground.png').resize((600,655)),(0,835));W.paste(Image.open('p.jpg').crop((int(1480*K),0,int(2000*K),int(1500*K))).resize((260,750)),(1350,745));W.save('sheet.png')
