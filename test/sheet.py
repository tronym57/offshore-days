import sys,glob; from PIL import Image
fs=sys.argv[2:]; ims=[Image.open(f).convert('RGB') for f in fs]; c=2; w,h=ims[0].size
S=Image.new('RGB',(w*c,h*((len(ims)+1)//c)))
for i,m in enumerate(ims): S.paste(m,((i%c)*w,(i//c)*h))
S.save(sys.argv[1])
