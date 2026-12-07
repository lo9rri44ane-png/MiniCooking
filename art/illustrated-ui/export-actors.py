"""Register the twelve hand-drawn poses to one body centre and foot line per character."""
from pathlib import Path
from statistics import median
import hashlib
import io
import json
import shutil
from PIL import Image, ImageDraw, ImageOps

folder = Path(__file__).resolve().parent
runtime = folder.parents[1] / 'assets/resources'
masters = folder / 'source/actors'
proof = folder / 'verification/actors'
proof.mkdir(parents=True, exist_ok=True)
clips = json.loads((runtime / 'art/latest/animations/clips.json').read_text(encoding='utf-8'))['clips']
canvas = 256
baseline = 238
summary = {}
review = []
inventory = {}

def read_poses(master):
    im = Image.open(master).convert('RGBA')
    if im.getchannel('A').getextrema()[0] > 5:
        raise ValueError(f'Background was baked into {master}')
    pieces = []
    for i in range(12):
        col, row = i % 4, i // 4
        box = (round(col*im.width/4), round(row*im.height/3),
               round((col+1)*im.width/4), round((row+1)*im.height/3))
        part = im.crop(box)
        ink = part.getchannel('A').point(lambda v: 255 if v > 34 else 0)
        b = ink.getbbox()
        if not b or min(b[0], b[1], part.width-b[2], part.height-b[3]) < 3:
            raise ValueError(f'Incomplete silhouette in {master} frame {i+1}')
        core = []
        for y in range(round(b[1]+(b[3]-b[1])*.58),round(b[1]+(b[3]-b[1])*.78)):
            line = ink.crop((0,y,part.width,y+1)).getbbox()
            if line:
                core.append((line[0]+line[2])/2)
        cx = median(core)
        # Keep the actual anti-aliased ink as well as its solid core.
        l,t,r,bottom = b
        area = (l-3,t-3,r+3,bottom+3)
        pieces.append((part.crop(area),cx-area[0],bottom-area[1]))
    return pieces

for path, clip in clips.items():
    if not path.startswith(('hamster/','customers/')):
        continue
    actor, action = path.split('/')[-2:]
    mirror = actor=='hamster' and action.endswith('_left')
    source = action.replace('_left','_right') if mirror else action
    poses = read_poses(masters / f'{actor}-{source}.png')
    # A single scale preserves crouches and head bobs. The spoon never dictates the horizontal anchor.
    scale = min(226/max(p[2] for p in poses),
                122/max(max(cx,im.width-cx) for im,cx,_ in poses))
    for i, (pose, cx, foot) in enumerate(poses):
        key = clip['frames'][i]
        if key.rsplit('/',2)[-2]!=action:
            # Arrival and departure share the neutral idle exposure at their seam.
            continue
        image = pose.resize((round(pose.width*scale), round(pose.height*scale)),Image.Resampling.LANCZOS)
        frame = Image.new('RGBA',(canvas,canvas))
        frame.alpha_composite(image,(round(128-cx*scale),baseline-round(foot*scale)))
        if mirror:
            frame = ImageOps.mirror(frame)
        dest = runtime / (key+'.png')
        if not dest.is_file():
            raise ValueError(f'Unbound new runtime frame: {dest}')
        encoded=io.BytesIO()
        frame.save(encoded,format='PNG',optimize=True)
        data=encoded.getvalue()
        if dest.read_bytes()!=data:
            dest.write_bytes(data)
        backup=folder/'exports/actors'/dest.relative_to(runtime/'art/latest/characters')
        backup.parent.mkdir(exist_ok=True,parents=True)
        if not backup.is_file() or backup.read_bytes()!=data:
            shutil.copyfile(dest,backup)
        inventory[key]={'runtime':dest.relative_to(folder.parents[1]).as_posix(),
                        'backup':backup.relative_to(folder.parents[1]).as_posix(),
                        'sha256':hashlib.sha256(backup.read_bytes()).hexdigest(),'width':canvas,'height':canvas}
    summary[path]={'source':f'{actor}-{source}.png','mirrored':mirror,'baseline':baseline}

for path in summary:
    sample=[]
    for key in clips[path]['frames']:
        frame=Image.open(runtime/(key+'.png')).convert('RGBA')
        mask=frame.getchannel('A').point(lambda value:255 if value>34 else 0)
        l,t,r,b=mask.getbbox()
        if min(l,t,canvas-r,canvas-b)<3 or abs(b-baseline)>2:
            raise ValueError(f'Bad registration {key} {(l,t,r,b)}')
        sample.append((frame,hashlib.sha256(frame.tobytes()).hexdigest()))
    if len({h for _,h in sample})!=12:
        raise ValueError(f'Repeated exposures {path}')
    summary[path]['uniqueFrames']=12
    review.append((path,[f for f,_ in sample]))

for background,colour in [('cream','#fff0d2'),('dark','#35302b')]:
    board=Image.new('RGB',(900,len(review)*74),colour)
    pen=ImageDraw.Draw(board)
    for row,(path,frames) in enumerate(review):
        pen.text((4,row*74+4),path,fill='#61452e' if background=='cream' else '#fff0d2')
        for i,frame in enumerate(frames):
            small=frame.resize((58,58),Image.Resampling.LANCZOS)
            board.paste(small,(172+i*60,row*74+10),small)
    board.save(proof/(background+'.jpg'),quality=92)
(proof/'registration.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
(proof/'frames.json').write_text(json.dumps({'assets':list(inventory.values())},indent=2),encoding='utf-8')
print(f'{len(summary)} clips, {sum(len(clips[k]["frames"]) for k in summary)} registered exposures')
