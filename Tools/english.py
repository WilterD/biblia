"""Render Job using eBible's public-domain World English Bible (engwebp_vpl.zip).
Run from project root with Piper 1.9.2, ffmpeg, archive path and voice directory.
"""
import json, re, subprocess, sys, zipfile
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from voices import load, SynthesisConfig

models=Path(sys.argv[2])
cast=json.loads(Path("Tools/turns.json").read_text())
def render(pair):
    i,verses=pair
    path=Path(f"Web/English{i}.mp3")
    meta=Path(f"Intermediate/English/{i}.json")
    if meta.exists() and path.exists():
        return json.loads(meta.read_text())
    sound=bytearray()
    cues=[]
    for v,line in verses:
        speakers=[s for n,s,_ in cast[i] if n==v]
        parts=[line]
        if len(speakers)>1:
            parts=[x.strip() for x in re.split(r'(“[^”]*”|“.*$)',line) if x.strip()]
            if (i,v)==(30,40): parts=line.split(" The words"); parts[1]="The words"+parts[1]
            if len(parts)!=len(speakers):
                print("review",i+1,v,speakers,parts,flush=True)
                parts=[line]
                speakers=[speakers[-1]]
        for speaker,text in zip(speakers,parts,strict=True):
            model="lessac" if speaker in ("Narradora","Esposa") else "ryan"
            voice=load(models,"en_US-"+model+"-low")
            config=SynthesisConfig(length_scale={"Dios":1.14,"Job":1.05,"Satanás":.96}.get(speaker,1),noise_scale=.48,noise_w_scale=.42)
            start=len(sound)/32000
            for chunk in voice.synthesize(text.replace("LORD","Lord").replace("Job","Jobe"),config):
                sound.extend(chunk.audio_int16_bytes)
            cues.append([round(start,3),round(len(sound)/32000,3),speaker,text,v])
            sound.extend(bytes(9600))
    samples=np.frombuffer(sound,dtype="<i2").astype(float)
    rms=np.sqrt(np.mean(samples[:len(samples)//640*640].reshape(-1,640)**2,axis=1))
    track=dict(cues=cues,mouth=np.clip(rms/16,0,255).astype(int).tolist())
    subprocess.run(["ffmpeg","-loglevel","error","-y","-f","s16le","-ar","16000","-ac","1","-i","pipe:","-b:a","56k",str(path)],input=sound,check=True)
    meta.write_text(json.dumps(track))
    print("done",i+1,flush=True)
    return track

if __name__=="__main__":
    chapters=[[] for _ in cast]
    with zipfile.ZipFile(sys.argv[1]) as z:
        for line in z.read("engwebp_vpl.txt").decode().splitlines():
            if line.startswith("JOB "):
                _,ref,text=line.split(" ",2)
                n,v=map(int,ref.split(":"))
                chapters[n-1].append((v,text))
    for a,b in zip(chapters,cast,strict=True):
        assert [v for v,_ in a]==sorted({v for v,_,_ in b})
    Path("Intermediate/English").mkdir(parents=True,exist_ok=True)
    with ProcessPoolExecutor(3) as pool:
        Path("Web/english.json").write_text(json.dumps(list(pool.map(render,enumerate(chapters))),ensure_ascii=False))
