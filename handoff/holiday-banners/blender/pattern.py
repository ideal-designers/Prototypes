from PIL import Image, ImageDraw
# Nordic-sweater style pattern: rows of pixel reindeer and snowflakes. White mask on black (tileable).
DEER = [
"X.X..X.X......",
".XX..XX.......",
"..XXXX........",
"...XX.........",
"..XXXX........",
"..XXXXXXXXXX..",
"...XXXXXXXXXX.",
"...XXXXXXXXX..",
"...X.X....X.X.",
"...X.X....X.X.",
]
FLAKE = [
"...X...",
".X.X.X.",
"..XXX..",
"XXXXXXX",
"..XXX..",
".X.X.X.",
"...X...",
]
S=1024; px=12
img=Image.new('L',(S,S),0); d=ImageDraw.Draw(img)
def stamp(grid,ox,oy,flip=False):
    for r,row in enumerate(grid):
        for c,ch in enumerate(row):
            if ch=='X':
                cc=(len(row)-1-c) if flip else c
                x=ox+cc*px; y=oy+r*px
                d.rectangle([x%S,y%S,(x%S)+px-2,(y%S)+px-2],fill=255)
# 4 rows of deer (alternating direction), flakes between
for row in range(4):
    y=row*256+24
    for k in range(4):
        stamp(DEER, k*256+(0 if row%2==0 else 128)+40, y, flip=row%2==1)
        stamp(FLAKE, k*256+(128 if row%2==0 else 0)+86, y+150)
# thin dotted bands

img.save('deer_mask.png')
