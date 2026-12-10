"""Crops the raw 400×400 renders to the shared 388×314 box and names them the way the frontend expects.

usage: python3 crop.py <render dir> green|gold
"""
import os
import sys

from PIL import Image

BOX = (12, 86, 400, 400)  # same for every layer, so body / lid / open stack exactly
src, colour = sys.argv[1], sys.argv[2]
prefix = 'gift-gold-' if colour == 'gold' else 'gift-'
for raw, layer in (('gift_body.png', 'body'), ('gift_lid.png', 'lid'), ('gift_open.png', 'open')):
    Image.open(os.path.join(src, raw)).crop(BOX).save(os.path.join(src, f'{prefix}{layer}.png'), optimize=True)
    print('saved', f'{prefix}{layer}.png')
