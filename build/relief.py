import math,io,json,urllib.request
from PIL import Image
Z=7; W,N,E,S=-5.4,51.3,9.8,41.2
def tx(lon): return (lon+180)/360*2**Z
def ty(lat): r=math.radians(lat); return (1-math.log(math.tan(r)+1/math.cos(r))/math.pi)/2*2**Z
x0,x1,y0,y1=int(tx(W)),int(tx(E)),int(ty(N)),int(ty(S))
big=Image.new('RGB',((x1-x0+1)*256,(y1-y0+1)*256))
for x in range(x0,x1+1):
  for y in range(y0,y1+1):
    d=urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png',timeout=30).read()
    big.paste(Image.open(io.BytesIO(d)).convert('RGB'),((x-x0)*256,(y-y0)*256))
p=big.load(); w,h=384,384
out=Image.new('L',(w,h)); o=out.load()
for j in range(h):
  lat=N-(N-S)*j/(h-1)
  for i in range(w):
    lon=W+(E-W)*i/(w-1)
    r,g,b=p[int((tx(lon)-x0)*256),int((ty(lat)-y0)*256)]
    el=max(0,r*256+g+b/256-32768)
    o[i,j]=min(255,int(math.sqrt(el/4800)*255))
out.save('data/relief.png')
