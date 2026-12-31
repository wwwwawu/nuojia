from PIL import Image,ImageOps
from pathlib import Path
import struct
canvas=Image.new('RGB',(900,1260),'#f6f5f2')
for n,p in enumerate(sorted(Path('build').glob('*.raw'))):
 data=p.read_bytes()
 img=Image.frombytes("RGBA",struct.unpack('<ii',data[:8]),data[8:])
 img.save('assets/'+p.stem+'.webp',quality=92)
 img.thumbnail((147,125))
 x=n%6*150+(150-img.width)//2
 y=n//6*135+(135-img.height)//2
 canvas.paste(img,(x,y),img)
canvas.save('build/contact.png')
