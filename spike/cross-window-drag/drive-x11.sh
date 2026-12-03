#!/bin/bash
# usage: drive.sh <scenario>   (X11 only: real X pointer input via XTest)
geom() { xdotool search --name "^$1\$" getwindowgeometry --shell | grep -E "^$2=" | cut -d= -f2; }
sx=$(geom SOURCE X); sy=$(geom SOURCE Y); tx=$(geom TARGET X); ty=$(geom TARGET Y)
step() { xdotool mousemove "$1" "$2"; sleep 0.03; }
path() { # x0 y0 x1 y1 n
  for i in $(seq 1 "$5"); do step $(( $1 + ($3-$1)*i/$5 )) $(( $2 + ($4-$2)*i/$5 )); done
}
# the tab element sits at client (20..140, 20..58); xdotool geometry is offset by (-38,-32) here
ax=$((sx+${OX:-2})); ay=$((sy+${OY:-3}))
echo "MARK scenario=$1 source=$sx,$sy target=$tx,$ty"
xdotool mousemove $ax $ay; sleep 0.3
xdotool mousedown 1; sleep 0.1
case "$1" in
  outside) path $ax $ay $((sx+250)) $((sy+700)) 20; sleep 0.3; xdotool mouseup 1;;
  target)  path $ax $ay $((sx+250)) $((sy+600)) 10; path $((sx+250)) $((sy+600)) $((tx+${TOX:-200})) $((ty+${TOY:-200})) 20; sleep 0.3; xdotool mouseup 1;;
  escape)  path $ax $ay $((sx+250)) $((sy+700)) 10; sleep 0.2; xdotool key Escape; sleep 0.2; path $((sx+250)) $((sy+700)) $((sx+300)) $((sy+720)) 3; xdotool mouseup 1;;
  blur)    path $ax $ay $((sx+250)) $((sy+700)) 10; sleep 0.2; xdotool windowactivate "$(xdotool search --name '^TARGET$')"; sleep 0.3; path $((sx+250)) $((sy+700)) $((sx+300)) $((sy+720)) 3; xdotool mouseup 1;;
  inside)  path $ax $ay $((sx+300)) $((sy+200)) 10; xdotool mouseup 1;;
esac
sleep 0.5
