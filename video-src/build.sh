#!/bin/bash
# สร้างวิดีโอใหม่ทั้งเรื่อง: ต้องมี Node + Playwright, Python (edge-tts, numpy), ffmpeg และอินเทอร์เน็ต
# ใช้: cd video-src && bash build.sh
set -e
cd "$(dirname "$0")"
(cd .. && exec python3 -m http.server 8123 >/dev/null 2>&1) & S=$!; trap "kill $S" EXIT; sleep 1
node capture.js >/dev/null            # ถ่ายหน้าจอจริงของแอป
python3 tts.py                        # เสียงบรรยาย (ข้ามประโยคที่มีไฟล์ mp3 แล้ว)
python3 mix.py                        # เส้นเวลา + ดนตรี
P=(); for i in 0 1 2 3; do node render.js chunk $i 4 & P+=($!); done; wait "${P[@]}"
printf "file part%d.mp4\n" 0 1 2 3 > l.txt
ffmpeg -v error -y -f concat -safe 0 -i l.txt -i mix.wav -c:v libx264 -preset fast -crf 25 -c:a aac -b:a 160k -movflags +faststart guide.mp4
echo "เสร็จแล้ว: video-src/guide.mp4"
