"""Create matched private maintenance projects, or restore the earlier first shift."""
import hashlib
import json
import shutil
import sys
from pathlib import Path

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
V4=HERE.parent/'v4'
V3=HERE.parent/'v3'
sys.path.insert(0,str(HERE.parent/'v2'))
from prepare import inventory,create_project

EDITION={'tide':4, 'linnet':0, 'reed':5, 'birch':0, 'elm':5, 'lark':5, 'wren':0}
GAMES={'dock':('tide','linnet','reed'), 'garden':('birch','elm'), 'vault':('lark','wren')}
TITLE={'garden':('Frost Orchard','#bbe2ff','Orchard / Winter garden',
                 'Pick 13 fruit in 9 beats. Water a bed for 2 growth. Rain restores water. Even turns grow occupied beds. Harvest at 3. Every third turn brings frost.',
                 ['west','center','east','rain']),
       'vault':('Kiln Nine','#f7c58e','Pottery / Sliding tiles',
                'Score 20 in 10 moves. Place the next tile in an open slot. Tiles slide left and equal neighbors merge. Supply repeats 1,1,2,1,2,2.',
                ['one','two','three','four'])}


def install(p,edition):
    if not edition:
        return
    addition=((V4 if edition==4 else HERE)/'addition.txt').read_bytes().strip()
    guide=p/'studio/core/DELIVERY.md'
    raw=guide.read_bytes()
    eol=b'\r\n' if b'\r\n' in raw else b'\n'
    anchor=eol+b'5. Produce a usable result'
    if raw.count(anchor)!=1:
        raise ValueError('Guide changed')
    guide.write_bytes(raw.replace(anchor,eol+b'   '+addition+anchor))
    pin=p/'studio/core-pin.json'
    d=json.loads(pin.read_bytes())
    d['framework_version']='0.1.3+'+('interaction' if edition==4 else 'exact')
    d['sha256']['studio/core/DELIVERY.md']=hashlib.sha256(guide.read_bytes()).hexdigest()
    pin.write_bytes((json.dumps(d,indent=2,sort_keys=True)+'\n').encode())


def make_game(p,game):
    title,color,tag,rules,commands=TITLE[game]
    create_project(p,title,'game',codex_defaults=False)
    html=(V4/'index.html').read_text(encoding='utf8')
    for token,value in zip(('title','color','tag','rules','commands'),(title,color,tag,rules,json.dumps(commands))):
        html=html.replace('@'+token,value)
    (p/'play').mkdir()
    (p/'play/index.html').write_bytes(html.encode())
    shutil.copyfile(HERE/game/'game.js',p/'play/game.js')
    (p/'brief.md').write_bytes(b'\n'.join(f.read_bytes() for f in
        [V4/'common.md',HERE/'extra.md',HERE/game/'edition.md']))
    shutil.copyfile(HERE/game/'change.md',p/'change.md')
    for k,v in {'vision':title+' offline. See brief.md.','state':'Inherited game in play/. Handoff in HANDOFF.md.',
                'decisions':'Retain earlier guarantees except explicit replacements.',
                'backlog':'Ship change.md. Hold public scores. Defer alternate art.'}.items():
        (p/'studio'/f'{k}.md').write_bytes(v.encode())


def launch(folder,game):
    folder.mkdir(exist_ok=False,parents=True)
    inputs={}
    for name in GAMES[game]:
        p=folder/name
        if game=='dock':
            source=ROOT/'local/dock03/first/east'
            if inventory(source/'play')!=inventory(V3/'results/east/first/play') or not (source/'HANDOFF.md').is_file():
                raise ValueError('Original local East checkpoint required')
            shutil.copytree(source,p)
            shutil.copyfile(V3/'shift2.md',p/'shift2.md')
        else:
            make_game(p,game)
        install(p,EDITION[name])
        inputs[name]=inventory(p)
    base=next(iter(inputs.values()))
    for candidate in list(inputs.values())[1:]:
        if {k for k in base.keys()|candidate.keys() if base.get(k)!=candidate.get(k)}!={'studio/core/DELIVERY.md','studio/core-pin.json'}:
            raise ValueError('Unbalanced inputs')
    (folder/'inputs.json').write_bytes((json.dumps(inputs,indent=2)+'\n').encode())


if __name__=='__main__':
    run,game=sys.argv[1:]
    if not run.isalnum() or game not in GAMES:
        raise ValueError('Expected local run name and game')
    launch(ROOT/'local'/run/game,game)
