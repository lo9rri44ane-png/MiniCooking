"""Fit the local development build using high-quality JPEGs for opaque artwork only."""
from pathlib import Path
from io import BytesIO
import base64, hashlib, json
from PIL import Image

root=Path('build/wechatgame-dev')
bundle=root/'subpackages/resources'
report_path=Path('docs/verification/wechat-local-package.json')
report=json.loads(report_path.read_text(encoding='utf8'))
config_path=next(bundle.glob('config.*.json'))
config=json.loads(config_path.read_bytes())
def digest(data):
    return hashlib.md5(data).hexdigest()[:5]
def uuid(value):
    if len(value.split('@')[0])!=22:return value
    h=value[:2]+base64.b64decode(value[2:22]).hex()
    return '-'.join((h[:8],h[8:12],h[12:16],h[16:20],h[20:]))+value[22:]
def slots(key):
    arr=config['versions'][key]
    return {uuid(config['uuids'][arr[i]] if isinstance(arr[i],int) else arr[i]):i+1 for i in range(0,len(arr),2)}
def rewrite(path,data):
    hashed=path.with_name(path.name.replace(path.name.split('.')[-2],digest(data)))
    path.write_bytes(data)
    if hashed!=path:path.rename(hashed)
    return hashed
def encoded(value):
    return json.dumps(value,separators=(',',':'),ensure_ascii=False).encode()
def total():
    return sum(p.stat().st_size for p in root.rglob('*') if p.is_file())
native,imports=slots('native'),slots('import')
for p in sorted((bundle/'native').rglob('*.png'),key=lambda f:-f.stat().st_size):
    if total()<29.5*1024**2:break
    key=p.name.split('.')[0]
    if key not in imports:continue
    im=Image.open(p).convert('RGBA')
    if im.getchannel('A').getextrema()!=(255,255):continue
    desc=bundle/'import'/key[:2]/(key+'.'+config['versions']['import'][imports[key]]+'.json')
    raw=desc.read_bytes()
    if raw.count(b'"fmt":"0"')!=1 or b'cc.ImageAsset' not in raw:continue
    stream=BytesIO();im.convert('RGB').save(stream,'JPEG',quality=94,subsampling=0,optimize=True)
    data=stream.getvalue()
    if len(data)>=p.stat().st_size:continue
    dest=p.with_name(key+'.'+digest(data)+'.jpg')
    dest.write_bytes(data)
    assert Image.open(dest).size==im.size
    config['versions']['native'][native[key]]=digest(data)
    config['versions']['import'][imports[key]]=rewrite(desc,raw.replace(b'"fmt":"0"',b'"fmt":"1"')).name.split('.')[-2]
    p.unlink()
old=config_path.name.split('.')[1]
version=rewrite(config_path,encoded(config)).name.split('.')[1]
if old!=version:(bundle/('index.'+old+'.js')).rename(bundle/('index.'+version+'.js'))
(bundle/'game.js').write_text("require('./index."+version+".js');",encoding='utf8')
settings_path=next((root/'src').glob('settings.*.json'))
settings=json.loads(settings_path.read_bytes());settings['assets']['bundleVers']['resources']=version
new_name=rewrite(settings_path,encoded(settings)).name
for path in root.rglob('*.js'):
    raw=path.read_bytes()
    if settings_path.name.encode() in raw:path.write_bytes(raw.replace(settings_path.name.encode(),new_name.encode()))
report['totalBytes']=total()
for row in report['packages']:
    row['bytes']=sum(p.stat().st_size for p in (root/'subpackages'/row['name']).rglob('*') if p.is_file())
report['mainBytes']=report['totalBytes']-sum(row['bytes'] for row in report['packages'])
assert report['totalBytes']<=30*1024**2 and report['mainBytes']<=4*1024**2
report_path.write_bytes(encoded(report));print(report['totalBytes'],report['mainBytes'])
