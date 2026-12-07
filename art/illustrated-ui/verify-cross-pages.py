"""Assemble the observed town, play and control screens and check every capture's dimensions."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[2]
folder = root/'art/illustrated-ui/verification/cross-pages'
records = {}
runs = {}
for name in ['games','town','bubble']:
    run = json.loads((folder/f'{name}-metrics.json').read_text('utf-8'))
    assert run['errors'] == []
    for p in run['results']:
        assert p['name'] not in records, p['name']
        assert Image.open(folder/(p['name']+'.jpg')).size == tuple(p['canvas']), p['name']
        assert not p['textOverFace'], (p['name'], p['textOverFace'])
        records[p['name']] = p
    runs[name] = {'screens':len(run['results']),'fixture':run['fixture'],'routes':run['routes']}
font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',20)
paper,ink='#F8ECD5','#563B29'


def contact(file,views,width=231,height=400,cols=4):
    rows=(len(views)+cols-1)//cols
    result=Image.new('RGB',(cols*width,rows*(height+38)),paper)
    pen=ImageDraw.Draw(result)
    for i,(name,title) in enumerate(views):
        path=(root/name if Path(name).suffix else folder/(name+'.jpg'))
        with Image.open(path) as source:
            shot=source.convert('RGB')
        shot.thumbnail((width-5,height),Image.Resampling.LANCZOS)
        x,y=i%cols*width,i//cols*(height+38)
        pen.text((x+6,y+5),title,font=font,fill=ink)
        result.paste(shot,(x+(width-shot.width)//2,y+35))
    result.save(folder/file,quality=92)


contact('games-contact.jpg',[('games-menu','街坊差事牌'),('select-restaurant','早餐档帮厨'),('select-packing','餐盒分装'),('select-packing-more','满盘借盒 · 第二章'),
                            ('select-harvest','谷仓清点'),('select-bubble','河面打捞'),('select-jigsaw','旧物修补'),('select-jigsaw-long','旧物修补 · 长屏')])
contact('workshops-contact.jpg',[('restaurant-board','早餐档 · 入店'),('restaurant-result','早餐档 · 两步通关'),('packing-board','餐盒分装'),('harvest-board','谷仓清点'),
                                ('bubble-board','河面打捞'),('bubble-pause','打捞暂停'),('jigsaw-board','拼图棋盘'),('jigsaw-result','修补完成')])
contact('controls-contact.jpg',[('settings','家园设置'),('settings-long','设置 · 长屏'),('energy-full','体力已满'),('energy-reward-long','领取前 · 长屏'),
                              ('reward-response','领取测试奖励'),('jigsaw-wand','选择修补物'),('jigsaw-result-tablet','结算 · 平板'),('bubble-pause-long','暂停 · 长屏')])
contact('town-contact.jpg',[('town-map','河岸地图'),('town-garden','河岸菜园'),('town-market','晨光集市'),('town-fishing','渡口钓场'),
                           ('town-fishing-long','钓场 · 长屏'),('town-fishing-tablet','钓场 · 平板'),('town-night','渡口晚餐'),('town-night-served','首晚已开席')])
contact(folder.parent/'gameplay-overview.jpg',[
    ('art/illustrated-ui/verification/startup.jpg','开场海报'),('docs/verification/first-week/room-day-7.png','第七天的小屋'),
    ('art/merge-kitchen/verification/phone-390x844.png','二合料理台'),('town-map','河岸地图'),('town-fishing','渡口钓场'),
    ('docs/verification/restaurant-components/46-round.png','早餐档掌勺'),('packing-board','集市分装台'),('harvest-board','菜园粮仓'),
    ('bubble-board','渡口泡泡打捞'),('docs/verification/jigsaw/illustrated/level-12-start.png','旧物修补摊'),
],width=258,height=436,cols=5)

choices=Image.new('RGB',(900,609),paper)
pen=ImageDraw.Draw(choices)
for col,(group,views) in enumerate([
    ('Seed',[('town-garden','青菜'),('town-garden-corn','甜玉米'),('town-garden-berry','红草莓')]),
    ('Dish',[('town-night','清汤小面'),('town-night-rice','鲜蔬烩饭'),('town-night-fish','河鲜汤')])]):
    for row,(name,caption) in enumerate(views):
        info=records[name]
        block=[b['box'] for b in info['buttons'] if b['id'].startswith(group+'-')]
        assert len(block)==3, name
        member_sizes=info['optionSizes'][group]
        for side in ('width','height'):
            sizes=[m[side] for m in member_sizes]
            assert max(sizes)-min(sizes)<=1, (name,member_sizes)
        shot=Image.open(folder/(name+'.jpg'))
        x1=min(r[0] for r in block)-12; x2=max(r[2] for r in block)+12
        y1=shot.height-max(r[3] for r in block)-10; y2=shot.height-min(r[1] for r in block)+10
        sample=shot.crop(tuple(int(v) for v in [x1,y1,x2,y2]))
        sample.thumbnail((435,150),Image.Resampling.LANCZOS)
        x,y=col*450,row*203
        pen.text((x+10,y+10),('选种 · ' if group=='Seed' else '点菜 · ')+caption,font=font,fill=ink)
        choices.paste(sample,(x+(450-sample.width)//2,y+45))
choices.save(folder/'choice-detail.jpg',quality=94)

details=Image.new('RGB',(720,150),paper)
for i,name in enumerate(['select-packing','select-packing-more']):
    shot=Image.open(folder/(name+'.jpg'))
    section=next(s for s in records[name]['frames'] if s['id']=='LevelSection')
    x1,y1,x2,y2=section['box'];h=shot.height
    area=shot.crop((int(x1-10),int(h-y2-8),int(x2+10),int(h-y1+8)))
    area.thumbnail((348,114),Image.Resampling.LANCZOS)
    details.paste(area,(i*360+(360-area.width)//2,35))
    ImageDraw.Draw(details).text((i*360+6,5),['餐盒分装 · 第一章','餐盒分装 · 第二章'][i],font=font,fill=ink)
details.save(folder/'section-detail.jpg',quality=94)
menu=json.loads((root/'docs/verification/menu/routes.json').read_text('utf-8'))
assert len(menu['routes'])==5 and all(r['roundtrip'] for r in menu['routes'])
summary={'captures':len(records),'canvasSizes':sorted(set(tuple(r['canvas']) for r in records.values())),
         'runs':runs,'menuJobs':menu['jobs'],'perfectBreakfast':menu['perfectBreakfast'],
         'aspectCandidates':{k:v['aspectCandidates'] for k,v in records.items() if v['aspectCandidates']},
         'captionOutsidePaper':{k:v['textOverFace'] for k,v in records.items() if v['textOverFace']},
         'optionSizes':{k:v['optionSizes'] for k,v in records.items() if v.get('optionSizes')},'uncaughtErrors':[]}
(folder/'latest-check.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(len(records),'screens verified across',summary['canvasSizes'])
