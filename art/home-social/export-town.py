from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter,ImageChops
root=Path(__file__).resolve().parents[2]
im=Image.open(root/'art/home-social/source/town.png').convert('RGB')
dest=root/'assets/resources/art/latest/home'
im.save(dest/'town.jpg',quality=90,optimize=True)
shapes={
'garden':[(10,181),(29,169),(29,121),(46,102),(50,94),(54,99),(92,78),(96,71),(101,76),(100,83),(130,105),(132,129),(139,113),(147,113),(148,119),(164,122),(179,130),(188,153),(181,180),(157,199),(126,190),(109,207),(83,217),(43,214),(17,203)],
'fishing':[(211,162),(231,147),(233,141),(223,136),(225,128),(254,104),(256,99),(262,102),(308,80),(325,101),(346,99),(351,103),(350,138),(343,145),(347,155),(345,164),(353,171),(381,179),(383,169),(390,166),(394,172),(393,212),(372,223),(368,230),(362,226),(322,213),(309,198),(287,201),(274,194),(246,193),(226,188),(211,181)],
'market':[(199,398),(207,388),(207,369),(211,362),(215,365),(241,355),(256,349),(256,342),(262,340),(266,347),(304,353),(329,345),(331,340),(336,342),(337,350),(367,366),(374,364),(376,372),(376,413),(385,419),(384,438),(361,451),(341,455),(329,458),(313,449),(292,445),(280,439),(266,447),(252,462),(233,461),(217,452),(209,443),(199,437)]}
for name,points in shapes.items():
    mask=Image.new('L',im.size)
    ImageDraw.Draw(mask).polygon([(round(x*im.width/400),round(y*im.height/600)) for x,y in points],fill=255)
    mask=mask.filter(ImageFilter.GaussianBlur(3))
    box=mask.getbbox()
    tile=im.crop(box).convert('RGBA')
    tile.putalpha(mask.crop(box))
    tile.save(dest/('town-'+name+'.png'),optimize=True)
    l,t,r,b=box
    print(name,[(l+r)/2/im.width,(t+b)/2/im.height,(r-l)/im.width,(b-t)/im.height])
