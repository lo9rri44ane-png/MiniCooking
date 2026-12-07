"""Pair native-size source art with Creator's real award frames from the five recorded walks."""
import json
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[2]
proof = root / 'docs/verification/jigsaw/illustrated'
runtime = root / 'assets/resources/art/latest/jigsaw'
levels = json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {levels} from './assets/scripts/features/jigsaw/JigsawRules.ts'; console.log(JSON.stringify(levels))"],
    cwd=root,encoding='utf-8'))
font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',18)
title = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',24)
names = {'hamster':'草莓仓鼠','parrot':'鹦鹉','bear':'小熊','cat':'小猫',
         'rabbit':'兔子','fox':'狐狸','turtle':'小龟','otter':'水獭'}
records = sorted((p for p in proof.glob('level-*.json')), key=lambda p:p.stat().st_mtime)
last = {}
for path in records:
    record=json.loads(path.read_text(encoding='utf-8'))
    assert not record['errors'] and record['returned']=='集市旧物修补'
    for puzzle in levels[record['level']-1]['puzzles']:
        last[puzzle['key']]=(record['level'],puzzle)
assert set(last)==set(names)

paper, ink = '#F9ECD3','#553B2B'
panel = Image.new('RGB',(2*500,42+4*167),paper)
pen=ImageDraw.Draw(panel)
pen.text((13,5),'原画与 Creator 拼合瞬间 · 每对按相同棋格比例',font=title,fill=ink)
for i,(key,name) in enumerate(names.items()):
    level,puzzle=last[key]
    capture=Image.open(proof/f'award-{key}.png').convert('RGB')
    width,height=capture.size
    scale=width/720
    cols,rows,target=puzzle['cols'],puzzle['rows'],puzzle['target']
    # Matches the grid origins used by JigsawPage. The award rises and tilts slightly before the shelf flight.
    cx=width/2+(-294+target%8*84+(cols-1)*42)*scale
    cy=height/2-(300-target//8*84-(rows-1)*42)*scale
    w=round(cols*84*scale*1.1);h=round(rows*84*scale*1.1)
    crop=capture.crop((round(cx-w/2),round(cy-h/2),round(cx-w/2)+w,round(cy-h/2)+h))
    guide=Image.open(runtime/f'{key}-guide.png').convert('RGBA').resize((round(w*1.045/1.1),round(h*1.045/1.1)),Image.Resampling.LANCZOS)
    x,y=i%2*500,42+i//2*167
    pen.text((x+13,y+1),f'{name} · 第{level}关 · {cols*rows}片',font=font,fill=ink)
    panel.paste(guide,(x+124-guide.width//2,y+83-guide.height//2),guide)
    panel.paste(crop,(x+362-crop.width//2,y+83-crop.height//2))
    pen.text((x+101,y+137),'原画',font=font,fill=ink)
    pen.text((x+339,y+137),'实机',font=font,fill=ink)
panel.save(proof/'original-and-preview.jpg',quality=94)

stages=[(7,'start','饼干墙 · 初始布置'),(8,'gate','奖杯门 · 全幅兔子'),(12,'start','单向挡板 · 八片小龟'),(14,'complete','修补完成 · 返回集市')]
poster=Image.new('RGB',(4*244,563),paper);pen=ImageDraw.Draw(poster)
for i,(level,kind,name) in enumerate(stages):
    shot=Image.open(proof/f'level-{level}-{kind}.png').convert('RGB')
    shot.thumbnail((240,519),Image.Resampling.LANCZOS)
    poster.paste(shot,(i*244+(244-shot.width)//2,38))
    pen.text((i*244+6,7),name,font=font,fill=ink)
poster.save(proof/'workshop.jpg',quality=92)

opening = proof.parent/'opening'
intro = Image.new('RGB',(4*215,495),paper);pen=ImageDraw.Draw(intro)
for i,(frame,caption) in enumerate([('1-tiles','格子显现'),('2-banner','开工横幅'),('3-drop','拼块就位'),('4-ready','开放操作')]):
    view=Image.open(opening/(frame+'.png')).convert('RGB')
    view.thumbnail((210,453),Image.Resampling.LANCZOS)
    intro.paste(view,(215*i+(215-view.width)//2,35))
    pen.text((215*i+7,7),caption,font=font,fill=ink)
intro.save(opening/'stages.jpg',quality=91)
