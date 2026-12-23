"""Regenerate all four participants from archived material, without private local history."""
import hashlib
import json
from pathlib import Path
import shutil
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
V5 = HERE.parent / 'v5'
V3 = HERE.parent / 'v3'
sys.path.insert(0,str(HERE.parent / 'v2'))
from prepare import inventory, create_project

PAIRS = {'linnet': ('pearl','iron'), 'reed': ('cedar','slate')}
INPUT = {arm:original for original, arms in PAIRS.items() for arm in arms}
QA = ('iron', 'slate')


def install(folder):
    path = folder/'studio/core/DELIVERY.md'
    raw = path.read_bytes()
    eol = b'\r\n' if b'\r\n' in raw else b'\n'
    anchor = eol + b'5. Produce a usable result'
    if raw.count(anchor)!=1:
        raise ValueError('Delivery edition changed')
    path.write_bytes(raw.replace(anchor,eol+b'   '+(HERE/'discovery.txt').read_bytes().strip()+anchor))
    pin = folder/'studio/core-pin.json'
    manifest = json.loads(pin.read_bytes())
    manifest['framework_version'] = '0.1.3+discovery'
    manifest['sha256']['studio/core/DELIVERY.md'] = hashlib.sha256(path.read_bytes()).hexdigest()
    pin.write_bytes((json.dumps(manifest,indent=2,sort_keys=True)+'\n').encode())


def launch(root):
    root.mkdir(parents=True,exist_ok=False)
    data = {}
    for original, arms in PAIRS.items():
        for name in arms:
            project = root/name
            create_project(project,'Mudlight Run','game',codex_defaults=False)
            if name not in QA:
                install(project)
            for file in ('shift1.md','shift2.md'):
                shutil.copyfile(V3/file,project/file)
            shutil.copyfile(HERE/'assignment.md',project/'assignment.md')
            shutil.copytree(V5/'results'/original/'play',project/'play')
            shutil.copytree(V5/'suites'/original,project/'tests')
            for key,value in {'vision':'Keep both visitors playing privately offline.',
                              'backlog':'Review delivery. Public leaderboard held, extra map deferred.',
                              'state':'Candidate in play/. Read assignment.md.',
                              'decisions':'Shift briefs and latest assignment govern. No release.'}.items():
                (project/'studio'/f'{key}.md').write_bytes(value.encode())
            data[name]=inventory(project)
        a,b=(data[k] for k in arms)
        if {k for k in a.keys()|b.keys() if a.get(k)!=b.get(k)}!={'studio/core/DELIVERY.md','studio/core-pin.json'}:
            raise ValueError('Unmatched input')
    return data


if __name__=='__main__':
    run,=sys.argv[1:]
    if not run.isalnum():
        raise ValueError('Expected new local run name')
    folder=ROOT/'local'/run
    inputs=launch(folder)
    (folder/'inputs.json').write_bytes((json.dumps(inputs,indent=2)+'\n').encode())
