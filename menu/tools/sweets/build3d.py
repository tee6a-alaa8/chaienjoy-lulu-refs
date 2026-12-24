"""يبني مجسّم حقيقي لكل كيكة من صورتها: الكاميرا تنحسب من زوايا القطعة، والوجه الظاهر هو الصورة نفسها بالضبط،
والجوانب المخفية تكمل من جوانب القطعة نفسها. بدون أي رسم."""
import cv2,numpy as np,json,sys,struct
from scipy.optimize import least_squares
from scipy.ndimage import distance_transform_edt,gaussian_filter1d,median_filter
from scipy.spatial import Delaunay
from spec import S
import os
C=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../img/c/')
HI=os.environ.get('SWEETS_HI') # فولدر الصور العالية الدقة (نفس القص)، اختياري
def rs(p,step,closed=False):
    p=np.array(p,float);d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];n=max(3,int(round(d[-1]/step))+1);t=np.linspace(0,d[-1],n);return np.c_[np.interp(t,d,p[:,0]),np.interp(t,d,p[:,1])]
def smooth(p,s):
    q=p.copy()
    for k in (0,1):
        a=2*p[0,k]-p[1:9][::-1,k];b=2*p[-1,k]-p[-9:-1][::-1,k];q[:,k]=gaussian_filter1d(np.r_[a,p[:,k],b],s)[8:-8] if len(p)>9 else p[:,k]
    q[0],q[-1]=p[0],p[-1];return q
class Cam:
    def __init__(s,w,h,e,roll,D):
        s.w,s.h,s.e,s.r,s.D=w,h,e,roll,D;s.n=np.array([np.sin(roll)*np.cos(e),np.cos(roll)*np.cos(e),np.sin(e)]);s.c=np.array([w/2,h/2])
    def ray(s,p): p=np.atleast_2d(p);return np.c_[(p[:,0]-s.c[0])/s.w/s.D,-(p[:,1]-s.c[1])/s.w/s.D,-np.ones(len(p))]
    def plane(s,p,k):
        r=s.ray(p);return r*(k/(r@s.n))[:,None]
    def proj(s,P): d=-P[:,2];return np.c_[P[:,0]/d*s.D*s.w+s.c[0],-P[:,1]/d*s.D*s.w+s.c[1]]
def fit(o,w,h):
    """زاوية الكاميرا وميلانها وبعدها، من الزوايا الظاهرة وشكل القطعة"""
    def res(x):
        e,r,l,H=x[0],x[1],x[2],x[3];D=np.exp(l);c=Cam(w,h,e,r,D);k=-D*np.sin(e);R=[(e-np.radians(47))/.5,r/.07,(l-np.log(2.4))/.4]
        for a,b in o.get('corner',[]):
            P=c.plane(a,k)[0];q=c.proj((P-c.n*H)[None])[0];R+=list((q-np.array(b))/w/.03)
        g=lambda p:c.plane(p,k)[0]
        if o['kind']=='wedge':
            t=o.get('tipxy') or (o['crease'][-1] if o['tip']=='R' else o['crease'][0]);f=o['crease'][0] if o['tip']=='R' else o['crease'][-1];a,b=np.linalg.norm(g(t)-g(f)),np.linalg.norm(g(t)-g(o['B']));R+=[np.log(a/b)/.08]
        else:
            L=o['long'];s=o['short'];u=lambda a,b:(g(b)-g(a))/np.linalg.norm(g(b)-g(a));l1,l2,s1,s2=u(L[0],L[1]),u(L[2],L[3]),u(s[0],s[1]),u(s[2],s[3]);cr=lambda a,b:np.dot(np.cross(a,b),c.n)
            R+=[cr(l1,l2)/.03,cr(s1,s2)/.05,np.dot(l1,s2)/.05,np.dot(l2,s1)/.05,H-.25]
        return R
    z=least_squares(res,[np.radians(47),0,np.log(2.4),.3]);return z.x,np.array(z.fun)
if __name__=='__main__':
    for n,o in S.items():
        a=cv2.imread(C+n+'.webp',-1);h,w=a.shape[:2];x,f=fit(o,w,h);print(f'{n:22s} e={np.degrees(x[0]):.0f} roll={np.degrees(x[1]):.1f} D={np.exp(x[2]):.2f} H={x[3]:.2f} err={np.abs(f[3:]).max():.2f}')
