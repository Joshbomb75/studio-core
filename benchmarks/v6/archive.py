"""Record pre-engineer QA and final submissions without raw local session logs."""
import json
import os
import shutil
import sys
from trial import HERE, ROOT, V3, V5, QA, INPUT, inventory

def destination():
    run=os.environ.get('STUDIO_V6_RUN')
    if run is None:
        return HERE/'results'
    if not run.isalnum():
        raise ValueError('Use the new alphanumeric local run name')
    return ROOT/'local'/run/'evidence'


RESULTS=destination()


def dump(file,value):
    with file.open('x',encoding='utf8') as stream:
        json.dump(value,stream,indent=2,ensure_ascii=False)
        stream.write('\n')


def frame():
    files=[HERE/f for f in ('trial.py','protocol.md','assignment.md','discovery.txt')]
    files.extend(V5/f for f in ('saves.cjs','browser.cjs'))
    files.extend(V3/f for f in ('legacy.cjs','stress.cjs','chains.cjs','upgrade.cjs'))
    import hashlib
    return {f.relative_to(HERE.parent).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in files}


def archive(run,stage):
    if not run.isalnum():
        raise ValueError(run)
    if os.environ.get('STUDIO_V6_RUN',run)!=run:
        raise ValueError('Select the same run as STUDIO_V6_RUN')
    root=ROOT/'local'/run
    packet=dict(files=frame(),starts=json.loads((root/'inputs.json').read_bytes()))
    if stage=='packet':
        RESULTS.mkdir(exist_ok=True)
        dump(RESULTS/'packet.json',packet)
        return
    if json.loads((RESULTS/'packet.json').read_bytes())!=packet:
        raise ValueError('Input packet changed')
    name=stage.removesuffix('_qa')
    source=root/name
    target=RESULTS/name
    before=packet['starts'][name]
    files=inventory(source)
    paired=name in QA
    protected={'tests/challenge.test.js','REVIEW.md'}
    if stage.endswith('_qa'):
        assert paired and set(files)==set(before)|protected
        assert all(files[k]==v for k,v in before.items())
        target.mkdir()
        (target/'tests').mkdir()
        for k in protected:
            shutil.copyfile(source/k,target/k)
        dump(target/'review-files.json',inventory(target))
        return
    if paired:
        lock=json.loads((target/'review-files.json').read_bytes())
        assert all(files[k]==h for k,h in lock.items())
    else:
        target.mkdir()
        (target/'tests').mkdir()
    for k,h in before.items():
        if k.startswith(('tests/','studio/core')) or k in ('play/game.js','assignment.md','shift1.md','shift2.md'):
            if files.get(k)!=h:
                raise ValueError('Changed inherited input '+k)
    assert set(inventory(source/'play'))==set(inventory(V5/'results'/INPUT[name]/'play'))
    shutil.copytree(source/'play',target/'play')
    required=['tests/engineer.test.js','HANDOFF.md']
    for key in required:
        if not (source/key).read_text(encoding='utf8').strip():
            raise ValueError('Missing '+key)
        shutil.copyfile(source/key,target/key)
    snapshot=inventory(target)
    assert all(files[k]==v for k,v in snapshot.items() if k!='review-files.json')
    dump(target/'files.json',snapshot)


if __name__=='__main__':
    archive(*sys.argv[1:])
