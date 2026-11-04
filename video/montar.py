import imageio_ffmpeg, subprocess, os
ff = imageio_ffmpeg.get_ffmpeg_exe()
os.chdir(r'C:\Users\Rogério\Desktop\arena wolf\wolf-crm\video')

# (frame_id, audio_id, cap_id) — sem c07 (preco)
scenes = [('01','01'), ('02','02'), ('03','03'), ('04','04'), ('05','05'), ('06','06'), ('08','08')]
durs   = [3.3, 6.0, 10.2, 8.4, 6.2, 5.2, 3.8]
XF = 0.6

cmd = [ff, '-y']
for fid, _ in scenes:
    cmd += ['-loop', '1', '-t', '14', '-i', f'frames/c{fid}.png']
for _, aid in scenes:
    cmd += ['-i', f'audio/c{aid}.mp3']

# video: zoompan + xfade chain
fc = []
for n in range(len(scenes)):
    fc.append(f"[{n}:v]scale=1920:1080,zoompan=z='min(zoom+0.0009,1.15)':d=1:s=1920x1080:fps=30,trim=duration={durs[n]+XF},setpts=PTS-STARTPTS[v{n}]")
offs = []
acc = 0
for k in range(len(durs) - 1):
    acc += durs[k]
    offs.append(round(acc - XF * (k + 1), 2))
prev = 'v0'
for k, o in enumerate(offs):
    out = f'x{k}' if k < len(offs) - 1 else 'vx'
    fc.append(f'[{prev}][v{k+1}]xfade=transition=fade:duration={XF}:offset={o}[{out}]')
    prev = out

# legendas com janelas de tempo
wins = []
st = 0
for d in durs:
    wins.append((round(st, 2), round(st + d - 0.4, 2)))
    st = st + d - XF
segs = []
prev = 'vx'
for n, (s, e) in enumerate(wins):
    nxt = f'w{n}'
    segs.append(f"[{prev}]drawtext=fontfile='C\\:/Windows/Fonts/arialbd.ttf':textfile=cap{scenes[n][1]}.txt:"
                f"fontsize=46:fontcolor=white:borderw=4:bordercolor=black@0.85:"
                f"x=(w-text_w)/2:y=h-300:text_align=C:enable='between(t,{s},{e})'[{nxt}]")
    prev = nxt
fc.append(';'.join(segs))

# audio concat
ins = ''.join(f'[{7+k}:a]' for k in range(len(scenes)))
fc.append(f'{ins}concat=n={len(scenes)}:v=0:a=1[a]')

cmd += ['-filter_complex', ';\n'.join(fc),
        '-map', f'[w{len(wins)-1}]', '-map', '[a]',
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k',
        'WolfTech-Comercial.mp4']
r = subprocess.run(cmd, capture_output=True, text=True)
print('stderr tail:', r.stderr[-600:] if r.returncode else 'OK')
print('size:', os.path.getsize('WolfTech-Comercial.mp4') // 1024, 'KB')
