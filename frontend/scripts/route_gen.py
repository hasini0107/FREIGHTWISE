import json, math, numpy as np, cv2
from scipy import ndimage
from skimage.graph import route_through_array
RES=10  # cells per degree
W,H=360*RES,180*RES
d=json.load(open('land50.json'))
land=np.zeros((H,W),np.uint8)
def px(lon,lat): return (int(round((lon+180)*RES)), int(round((90-lat)*RES)))
for f in d['features']:
    g=f['geometry']; polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    for poly in polys:
        r=poly[0]
        if max(p[1] for p in r) < -60: continue
        cv2.fillPoly(land,[np.array([px(*p) for p in r],np.int32)],1)
# gates: carve water
def carve(lat,lon,rad):
    cv2.circle(land,px(lon,lat),int(rad*RES),0,-1)
for lat,lon,rad in [(1.2,103.8,0.35),(1.3,103.3,0.25),(-6.0,105.8,0.35),(-8.7,115.7,0.35),(-10.6,142.2,0.6),(-10.5,141.0,0.5),(35.95,-5.6,0.3),(12.6,43.4,0.35),(25.5,35.5,0.0)]:
    carve(lat,lon,rad)
def canal(pts,wd=2):
    for a,b in zip(pts[:-1],pts[1:]):
        cv2.line(land,px(a[1],a[0]),px(b[1],b[0]),0,wd)
canal([(31.3,32.33),(30.6,32.33),(30.0,32.55),(29.93,32.56),(29.5,32.58),(28.0,33.0)],3)
water=(land==0)
dist=ndimage.distance_transform_edt(water)  # cells from land
_,inds=ndimage.distance_transform_edt(land==1,return_indices=True)
cost=np.where(land==1,1e6,1.0+6.0*np.exp(-dist/8.0)).astype(np.float64)
def snap(lat,lon):
    x,y=px(lon,lat); x=min(max(x,0),W-1); y=min(max(y,0),H-1)
    if land[y,x]==1:
        yy,xx=inds[0][y,x],inds[1][y,x]
        # move a little further offshore
        return int(xx),int(yy)
    return x,y
def seg(a,b):
    (x1,y1),(x2,y2)=a,b
    m=int(14*RES)
    xa,xb=max(0,min(x1,x2)-m),min(W,max(x1,x2)+m); ya,yb=max(0,min(y1,y2)-m),min(H,max(y1,y2)+m)
    sub=cost[ya:yb,xa:xb]
    path,_=route_through_array(sub,(y1-ya,x1-xa),(y2-ya,x2-xa),fully_connected=True,geometric=True)
    return [(p[1]+xa,p[0]+ya) for p in path]
def dp(pts,tol):
    if len(pts)<3: return pts
    keep=[False]*len(pts); keep[0]=keep[-1]=True; st=[(0,len(pts)-1)]
    while st:
        a,b=st.pop(); ax,ay=pts[a]; bx,by=pts[b]; dx,dy=bx-ax,by-ay; L=math.hypot(dx,dy) or 1e-9
        m=-1;mi=-1
        for i in range(a+1,b):
            px_,py_=pts[i]; dd=abs(dy*(px_-ax)-dx*(py_-ay))/L
            if dd>m:m=dd;mi=i
        if m>tol: keep[mi]=True; st.append((a,mi)); st.append((mi,b))
    return [p for p,k in zip(pts,keep) if k]
def seg_clear(p,q):
    n=max(2,int(max(abs(p[0]-q[0]),abs(p[1]-q[1]))))
    for k in range(n+1):
        x=int(round(p[0]+(q[0]-p[0])*k/n)); y=int(round(p[1]+(q[1]-p[1])*k/n))
        if land[y,x]==1: return False
    return True
def simplify(path):
    # greedy line-of-sight simplification that never crosses land
    out=[path[0]]; i=0
    while i<len(path)-1:
        j=len(path)-1
        while j>i+1 and not (seg_clear(path[i],path[j]) and offshore_ok(path[i],path[j])): j-=1
        out.append(path[j]); i=j
    return out
def offshore_ok(p,q):
    n=max(2,int(max(abs(p[0]-q[0]),abs(p[1]-q[1]))))
    for k in range(n+1):
        x=int(round(p[0]+(q[0]-p[0])*k/n)); y=int(round(p[1]+(q[1]-p[1])*k/n))
        if dist[y,x]<3: # within 0.3deg of coast only allowed near gates (carve zones)
            return False
    return True
routes=json.load(open('routes_in.json'))
out={}
for origin,opts in routes.items():
    out[origin]=[]
    for opt in opts:
        wps=opt['waypoints']
        head=None
        if origin=='US':
            head=wps[0]; wps=wps[1:]
        cells=[snap(*wp) for wp in wps]
        full=[]
        for a,b in zip(cells[:-1],cells[1:]):
            if a==b: continue
            s=seg(a,b); full+= s if not full else s[1:]
        # relax offshore requirement near coast: use plain dp fallback
        simp=simplify(full)
        ll=[[round(90-y/RES,1),round(x/RES-180,1)] for x,y in simp]
        # keep exact origin port as first point
        ll[0]=wps[0]
        ll[-1]=wps[-1]
        if head: ll=[head]+ll
        out[origin].append({**opt,'waypoints':ll})
        print(origin,opt['name'][:50],len(wps),'->',len(ll))
json.dump(out,open('routes_out.json','w'))
np.save('land_mask.npy',land)
