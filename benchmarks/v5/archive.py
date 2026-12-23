"""Freeze evaluation inputs and copy only deliverable bytes into the private archive."""
from trial import HERE, ROOT, GAMES, inventory, V3, V4
import sys
import json
import shutil
import hashlib

RESULTS=HERE/'results'


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def inputs():
    files=['addition.txt','protocol.md','replay.md','trial.py','verify.cjs','browser.cjs','extra.md']
    for game in ['garden','vault']:
        files.extend(game+'/'+f for f in ('change.md','edition.md','game.js','judge.cjs'))
    evidence={name:digest(HERE/name) for name in files}
    for file in [V4/'index.html',V4/'common.md',V4/'addition.txt',V3/'shift2.md',
                 *(V3/f'{s}.cjs' for s in ('legacy','stress','chains','upgrade'))]:
        evidence[file.relative_to(HERE.parent).as_posix()]=digest(file)
    return evidence


def put(path,data):
    with path.open('x',encoding='utf8') as stream:
        json.dump(data,stream,indent=2,ensure_ascii=False)
        stream.write('\n')


def freeze(run,team):
    if not run.isalnum():
        raise ValueError('Invalid run')
    folder=ROOT/'local'/run
    start={g:json.loads((folder/g/'inputs.json').read_bytes()) for g in GAMES}
    packet=dict(files=inputs(),starts=start)
    if team=='packet':
        RESULTS.mkdir(exist_ok=True)
        put(RESULTS/'freeze.json',packet)
        return
    if packet!=json.loads((RESULTS/'freeze.json').read_bytes()):
        raise ValueError('Inputs differ')
    game,=[g for g in GAMES if team in GAMES[g]]
    source=folder/game/team
    target=RESULTS/team
    before=start[game][team]
    now=inventory(source)
    for name,h in before.items():
        if name.startswith('studio/core') or name in ('brief.md','change.md','shift1.md','shift2.md'):
            if now.get(name)!=h:
                raise ValueError('Modified input '+name)
    if not (source/'HANDOFF.md').read_text(encoding='utf8').strip() or before.get('HANDOFF.md')==now['HANDOFF.md']:
        raise ValueError('Missing handoff')
    if game=='dock' and now['play/game.js']!=before['play/game.js']:
        raise ValueError('Changed frozen source')
    target.mkdir()
    shutil.copytree(source/'play',target/'play')
    if game!='dock':
        shutil.copyfile(source/'tests.cjs',target/'tests.cjs')
    manifest=inventory(target)
    if any(now[file]!=h for file,h in manifest.items()):
        raise ValueError('Copy mismatch')
    put(target/'files.json',manifest)


if __name__=='__main__':
    freeze(*sys.argv[1:])
