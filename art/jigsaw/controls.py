from pathlib import Path
from math import cos, sin, radians
from PIL import Image, ImageDraw, ImageFilter

# Export at 3x and downsample for clean edges at phone resolution.
def export_controls(dst):
    for key in ('undo', 'restart', 'wand'):
        im = Image.new('RGBA', (330,342))
        d = ImageDraw.Draw(im)
        def panel(bounds, radius, color):
            d.rounded_rectangle(tuple(3*v for v in bounds), radius=radius*3, fill=color)
        panel((3,4,107,111),22,'#13274f')
        panel((4,2,106,107),21,'#92aff6')
        panel((6,4,104,105),19,'#334f95')
        for y in range(6,104):
            inset=max(0,19-(max(0,19**2-(max(0,24-y,y-85))**2))**.5)
            col=tuple(round(a+(b-a)*(y-6)/98) for a,b in zip((64,91,170),(28,44,97)))
            d.rectangle((int(3*(7+inset)),y*3,int(3*(103-inset)),y*3+2),fill=col)
        def line(points,color,width):
            pts=[(round(x*3),round(y*3)) for x,y in points]
            d.line(pts, fill=color,width=width*3,joint='curve')
            for x,y in (pts[0],pts[-1]):
                r=width*1.5;d.ellipse((x-r,y-r,x+r,y+r),fill=color)
        def polygon(points,color):
            d.polygon([(int(x*3),int(y*3)) for x,y in points],fill=color)
        if key=='undo':
            line([(37,34),(53,34),(62,36),(68,41),(70,48),(69,54),(65,59)],'#ffd35a',8)
            polygon([(30,34),(47,19),(47,49)],'#ffe07a')
        elif key=='restart':
            line([(54+18*cos(radians(a)),41+18*sin(radians(a))) for a in range(32,310,3)],'#60edff',7)
            polygon([(71,21),(70,39),(54,31)],'#95f6ff')
        else:
            line([(37,59),(62,34)],'#d1b1ff',8)
            line([(38,57),(54,41)],'#9871ed',4)
            polygon([(65,16),(69,27),(81,31),(69,36),(65,48),(61,36),(50,31),(61,27)],'#ffde77')
            polygon([(43,21),(45,26),(50,28),(45,30),(43,35),(41,30),(36,28),(41,26)],'#fff6cf')
        im.resize((165,171),Image.Resampling.LANCZOS).save(dst/(key+'.png'))

def export_trail(dst):
    import random
    rng=random.Random(581)
    w,h=192,240
    light=Image.new('L',(w,h));pen=ImageDraw.Draw(light)
    for lane in range(8):
        x=22+21*lane+rng.randrange(-5,5)
        y=h+rng.randrange(0,19)
        while y>0:
            length=rng.randrange(26,64)
            strength=int(180*(max(0,min(y,h))/h)**1.4)
            pen.rounded_rectangle((x,y-length,x+rng.randrange(4,10),y),radius=3,fill=strength)
            y-=length+rng.randrange(9,22)
    result=Image.new('RGBA',(w,h))
    for radius,gain,color in [(9,1.65,(255,170,58)),(4,1.25,(255,191,87)),(1.1,.94,(255,224,148))]:
        band=Image.new('RGBA',(w,h),color)
        band.putalpha(light.filter(ImageFilter.GaussianBlur(radius)).point(lambda p:min(255,round(p*gain))))
        result=Image.alpha_composite(result,band)
    result.save(dst/'slide-glow.png')

def export_tile(ui,dst):
    tex=ui.crop((268,579,364,666)).resize((240,240)).convert('RGBA')
    im=Image.new('RGBA',(252,252),'#19284b'); d=ImageDraw.Draw(im)
    d.rounded_rectangle((2,2,249,248),radius=34,fill='#263761')
    d.rounded_rectangle((6,4,245,242),radius=31,fill='#52659a')
    mask=Image.new('L',(240,240));ImageDraw.Draw(mask).rounded_rectangle((0,0,239,235),radius=28,fill=255)
    im.paste(tex,(6,7),mask);im.resize((126,126),Image.Resampling.LANCZOS).save(dst/'tile.png')

if __name__=='__main__':
    src=Path(__file__).resolve().parent
    dst=src.parents[1]/'assets/resources/art/latest/jigsaw'
    export_controls(dst)
    export_trail(dst)
    export_tile(Image.open(src/'layout.png').resize((1024,1536)),dst)
