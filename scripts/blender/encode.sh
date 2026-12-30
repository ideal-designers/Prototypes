#!/bin/bash
# Turns the PNG frames from vault-hero.py into transparent web video.
#   scripts/blender/encode.sh <door frames dir> <bird frames dir> <out dir>
# WebM (VP9 + alpha) for Chrome / Firefox / Edge, HEVC with alpha for Safari (needs macOS).
set -e
D=$1; B=$2; O=$3; T=$(mktemp -d); mkdir -p "$O"
FF="ffmpeg -loglevel error -y"
# frame 0 with the moving area cut out, then every frame on top: opening (0..43) followed by the same frames backwards
$FF -loop 1 -framerate 30 -i "$D/door_000.png" -framerate 30 -start_number 1 -i "$D/door_%03d.png" -filter_complex \
  "[0]format=rgba,drawbox=x=iw*.15:y=ih*.20:w=iw*.57:h=ih*.65:c=black@0:t=fill:replace=1[p];[p][1]overlay=shortest=1:format=rgb,format=rgba" "$T/f_%03d.png"
cp "$D/door_000.png" "$T/f_000.png"
N=$(ls "$T"/f_*.png | wc -l)
for i in $(seq 0 $((N - 1))); do ln -s "$(printf "$T/f_%03d.png" $((N - 1 - i)))" "$(printf "$T/f_%03d.png" $((N + i)))"; done
TAG="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"   # without it browsers wash the colours out
VP9="-vf setparams=color_trc=bt709:color_primaries=bt709,scale=out_color_matrix=bt709:out_range=tv,format=yuva420p $TAG -c:v libvpx-vp9 -b:v 0 -row-mt 1 -deadline good -cpu-used 3 -auto-alt-ref 0 -an"
HEVC="-vf setparams=color_trc=bt709:color_primaries=bt709,format=bgra -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:v hevc_videotoolbox -allow_sw 1 -alpha_quality 0.8 -vtag hvc1 -pix_fmt bgra -movflags +faststart -an"
$FF -framerate 30 -i "$T/f_%03d.png" $VP9 -crf 28 -g 22 "$O/door.webm" &
$FF -framerate 24 -i "$B/bird_%03d.png" $VP9 -crf 28 "$O/bird.webm" &
$FF -framerate 30 -i "$T/f_%03d.png" $HEVC -b:v 9M -g 22 "$O/door.mov"
$FF -framerate 24 -i "$B/bird_%03d.png" $HEVC -b:v 3M "$O/bird.mov"
$FF -i "$D/door_000.png" -c:v libwebp -quality 86 "$O/poster.webp"
wait; rm -r "$T"; ls -lh "$O"
