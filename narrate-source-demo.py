import array
import json
import subprocess
import wave
from pathlib import Path

root=Path("results/source-demo")
timeline=json.loads((root/"timeline.json").read_text())
duration=float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","default=noprint_wrappers=1:nokey=1",str(root/"demo.webm")],text=True).strip())
rate=24000
mix=array.array("h",[0])*int(duration*rate)
for i,scene in enumerate(timeline):
    start=scene["elapsedMs"]/1000
    available=min(scene["durationMs"]/1000,duration-start)-0.25
    if available<=0:
        raise RuntimeError("Scene outside recorded duration")
    wav=root/f"voice-{i}.wav"
    pcm=root/f"voice-{i}.pcm"
    subprocess.run(["espeak-ng","-v","en-us","-s","155","-p","47","-w",str(wav),scene["text"]],check=True)
    with wave.open(str(wav),"rb") as f:
        seconds=f.getnframes()/f.getframerate()
    speed=max(1,seconds/available)
    if speed>1.85:
        raise RuntimeError(f"Caption {i+1} cannot be narrated intelligibly within its recorded scene")
    subprocess.run(["ffmpeg","-v","error","-y","-i",str(wav),"-af",f"atempo={speed:.5f},highpass=f=75,lowpass=f=9000","-ac","1","-ar",str(rate),"-f","s16le",str(pcm)],check=True)
    voice=array.array("h");voice.frombytes(pcm.read_bytes())
    offset=round((start+0.10)*rate)
    end=min(len(mix),offset+len(voice))
    for j in range(offset,end):
        mix[j]=voice[j-offset]
with wave.open(str(root/"narration.wav"),"wb") as f:
    f.setnchannels(1);f.setsampwidth(2);f.setframerate(rate);f.writeframes(mix.tobytes())
subprocess.run(["ffmpeg","-v","error","-y","-i",str(root/"demo.webm"),"-i",str(root/"narration.wav"),"-map","0:v:0","-map","1:a:0","-c:v","libx264","-preset","medium","-crf","20","-pix_fmt","yuv420p","-c:a","aac","-b:a","112k","-movflags","+faststart","-shortest",str(root/"EqualFlow-Source-Repair-Demo.mp4")],check=True)
print(json.dumps({"duration":duration,"scenes":len(timeline),"voice":"espeak-ng offline synthetic English; scene-aligned"}))
