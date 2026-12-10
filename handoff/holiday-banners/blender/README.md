# Gift box renders (Blender)

The six PNGs in `../assets/holiday/` were rendered with these scripts. **You only need this folder to change the box**
(colour, pattern, angle). The frontend uses the PNGs as they are.

| Script | What it does |
|---|---|
| `pattern.py` | Draws the pixel-art reindeer/snowflake mask → `deer_mask.png` (PIL). |
| `gift.py` | Green box scene: glossy body 2×2×1.5, lid, ribbon bands, bow, camera (5.4, −7, 5.6) at 70mm, 5 lights, shadow catcher. Saves `gift.blend`. With `--layers` it also renders the body without the lid and the lid on its own. |
| `gift-gold.py` | The same scene in gold (metallic ribbon-red bow, green deer). |
| `open.py` | Opens `gift.blend`, makes the body hollow (no top face, solidified), lights it from inside → `gift_open.png`. |

Tested with Blender 5.2, Cycles on Metal GPU, Standard view transform, transparent film.

```bash
B=/Applications/Blender.app/Contents/MacOS/Blender
cd <work dir> && python3 pattern.py                                   # deer_mask.png
$B -b --python gift.py -- "$PWD" 400 64 --layers                      # gift_full/body/lid.png + gift.blend
$B -b --python open.py -- "$PWD" 96                                   # gift_open.png
python3 crop.py "$PWD" green                                          # → gift-body/lid/open.png (388×314)
# gold: the same with gift-gold.py, then: python3 crop.py "$PWD" gold
```

All layers are cropped with **the same box (12, 86, 400, 400)**, so they stack 1:1 in the browser.
Arguments: `<output dir> <resolution px> <samples>`.
