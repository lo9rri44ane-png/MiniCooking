"""Compare the two furnished Creator captures with the source projection."""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[2]
record = root / 'docs/verification'
decor = root / 'assets/resources/art/latest/home/decor'
rooms = ['cabin', 'sea']
captures = ['home-social/home.png', 'home-social/home-sea.png']
names = ['床', '床头柜', '书柜', '沙发', '地毯', '壁画', '盆栽']
positions = [(-172,193,335,275),(-7,262,165,245),(205,292,300,320),(240,35,177,155),
             (0,-160,544,260),(-278,420,125,170),(-289,-176,145,226)]
font_path = Path('C:/Windows/Fonts/msyh.ttc')
font = ImageFont.truetype(str(font_path), 20) if font_path.exists() else ImageFont.load_default()
canvas = Image.new('RGB', (1080, 1039), '#fff1d7')
ink = '#593b28'
draw = ImageDraw.Draw(canvas)
summary = {}

for i, theme in enumerate(rooms):
    screenshot = Image.open(record / captures[i]).convert('RGB').resize((540, 960), Image.Resampling.LANCZOS)
    overlay = Image.new('RGBA', screenshot.size)
    marks = ImageDraw.Draw(overlay)
    # Convert the 720 × 1280 design and central source pixels to this captured frame.
    ox, oy = 490*540/941, 530*960/1672
    marks.line([(0, oy + .4*ox), (ox, oy), (540, oy + .4*(540-ox))], fill='#08867c', width=3)
    marks.line([(ox, oy), (ox, 48)], fill='#08867c', width=3)
    for name, (x, y, w, h) in zip(names, positions):
        cx, cy = (360+x)*.75, (640-y)*.75
        marks.rectangle([cx-.375*w, cy-.375*h, cx+.375*w, cy+.375*h], outline=(112,66,40,165), width=1)
        marks.ellipse((cx-3, cy-3, cx+3, cy+3), fill='#23796e')
        marks.text((cx+5, cy+4), name, font=font, fill='#3d685d', stroke_width=2, stroke_fill='#fff5d9')
    canvas.paste(Image.alpha_composite(screenshot.convert('RGBA'), overlay).convert('RGB'), (i*540, 40))
    draw.text((i*540+20, 7), ['小木屋 · Creator 实际槽位', '海景房 · 相同七个槽位'][i], font=font, fill=ink)
    slopes = {}
    for name, path, crop in [('书柜底边', theme+'-shelf.png', None),
                             ('壁画挂轴', theme+'-items.png', (600,497,800,807))]:
        image = Image.open(decor / path).convert('RGBA')
        if crop:
            image = image.crop(crop)
        mask = image.getchannel('A')
        mask = mask.crop(mask.point(lambda v: 255 if v>90 else 0).getbbox())
        alpha = np.asarray(mask)
        xs = np.arange(int(mask.width*.25),int(mask.width*.72))
        ys = [np.where(alpha[:, x]>120)[0][-1] for x in xs]
        slope = float(np.polyfit(xs, ys, 1)[0])
        slopes[name] = round(slope, 3)
        assert abs(slope-(.4 if crop is None else -.4)) < .025, (theme,name,slope)
    summary[theme] = slopes
    draw.text((i*540+15, 1006), f"书柜 {slopes['书柜底边']:+.3f}　壁画 {slopes['壁画挂轴']:+.3f}", font=font, fill=ink)

canvas.save(record / 'first-week/room-alignment.jpg', quality=90)
(record / 'first-week/wall-projection.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')

def proof_sheet(name, captures):
    width, height, caption = 250, 440, 42
    page = Image.new('RGB', (width*3, (height+caption)*2), '#fff1d7')
    titles = ImageDraw.Draw(page)
    for index, (title, source) in enumerate(captures):
        shot = Image.open(record / source).convert('RGB')
        shot.thumbnail((width-6, height-4), Image.Resampling.LANCZOS)
        x, y = index%3*width, index//3*(height+caption)
        page.paste(shot, (x+(width-shot.width)//2, y+caption))
        titles.text((x+9, y+10), title, font=font, fill=ink)
    page.save(record / 'first-week' / name, quality=90)

proof_sheet('social-contact.jpg', [
    ('小木屋', 'home-social/home.png'), ('海景房', 'home-social/home-sea.png'),
    ('长屏手机', 'home-social/room-tall.png'), ('平板', 'home-social/room-tablet.png'),
    ('读信', 'home-social/letter.png'), ('上门拜访', 'home-social/talk.png')])
proof_sheet('week-proof.jpg', [
    ('首章选择', 'first-week/opening-choice.png'), ('今日安排', 'first-week/today.png'),
    ('选菜入锅', 'first-week/cooking.png'), ('职业与委托', 'first-week/careers.png'),
    ('开业当晚', 'first-week/opening-night.png'), ('食客回访', 'first-week/supper-call.png')])
proof_sheet('room-growth.jpg', [
    ('首章 · 只记份数', 'first-week/room-first-tally.png'), ('餐后 · 动手理署名', 'first-week/room-housework.png'),
    ('陈列第二天的雨帽', 'first-week/room-pinned.png'), ('砚舟来家里喝茶', 'first-week/room-guest.png'),
    ('一起打船结', 'first-week/room-friend-choice.png'), ('知己赠一尾河鲜', 'first-week/room-friend-gift.png')])

week = Image.new('RGB', (4*218, 2*232), '#fff1d7')
pen = ImageDraw.Draw(week)
for i, name in enumerate(['签名账本', '铜皮雨帽', '潮声录音机', '两人的茶杯', '迎归船的灯', '交班的双钥匙', '寄出的开业录音']):
    room = Image.open(record / f'first-week/room-day-{i+1}.png').convert('RGB')
    unit = room.width/720
    area = room.crop(tuple(round(n*unit) for n in (46, 537, 244, 723)))
    x, y = i%4*218, i//4*232
    week.paste(area.resize((210,197),Image.Resampling.LANCZOS), (x+4,y+32))
    pen.text((x+7,y+4), f'第{i+1}天 · {name}', font=font, fill=ink)
opened = Image.open(record / 'first-week/room-legacy-open.png').convert('RGB')
unit = opened.width/720
plaque = opened.crop(tuple(round(n*unit) for n in (528,125,720,305)))
week.paste(plaque.resize((210,197),Image.Resampling.LANCZOS),(3*218+4,232+32))
pen.text((3*218+7,232+4),'开业后 · 墙上门牌',font=font,fill=ink)
week.save(record / 'first-week/room-week.jpg', quality=92)
