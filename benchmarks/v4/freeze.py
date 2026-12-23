"""Fingerprint the evaluation packet first, then retain only submitted runtime and tests."""
import json
import shutil
import sys

from trial import HERE, ROOT, PAIRS, inventory


def packet():
    selected = ('protocol.md', 'addition.txt', 'common.md', 'index.html', 'trial.py',
                'mutants.cjs', 'mutation.cjs', 'witness.cjs', 'engine.cjs', 'browser.cjs')
    return {k:v for k,v in inventory(HERE).items()
            if k in selected or k.split('/')[0] in PAIRS}


def freeze(run, who):
    if not run.isalnum():
        raise ValueError('Invalid name')
    folder = ROOT/'local'/run
    records = json.loads((folder/'inputs.json').read_bytes())
    target = HERE/'results'
    if who=='packet':
        target.mkdir(exist_ok=True)
        with (target/'freeze.json').open('x', encoding='utf-8') as stream:
            json.dump({'packet': packet(), 'assignments': records}, stream, indent=2)
            stream.write('\n')
        return
    frozen = json.loads((target/'freeze.json').read_bytes())
    if frozen['packet'] != packet() or records != frozen['assignments']:
        raise ValueError('Frozen packet changed')
    game, = [k for k,v in PAIRS.items() if who in v]
    src = folder/who
    dest = target/who
    if not (src/'HANDOFF.md').read_text(encoding='utf-8').strip():
        raise ValueError('Missing handoff')
    expected = records[game]['inputs'][who]
    actual = inventory(src)
    for key in expected:
        if key.startswith('studio/core') or key in ('brief.md','change.md'):
            if actual.get(key)!=expected[key]:
                raise ValueError('Input drift '+key)
    dest.mkdir()
    shutil.copytree(src/'play',dest/'play')
    shutil.copyfile(src/'tests.cjs',dest/'tests.cjs')
    if any(actual[k]!=v for k,v in inventory(dest).items()):
        raise ValueError('Runtime or tests differ')


if __name__=='__main__':
    freeze(*sys.argv[1:])
