"""Rebuild disposable submissions, replay suites, and verify mutation witnesses."""
import argparse
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from archive import RESULTS, dump
from trial import V3, V5, INPUT, QA, PAIRS, inventory


def node(folder,*args):
    result=subprocess.run(['node',*map(str,args)],cwd=folder,timeout=90,capture_output=True,
                          text=True,encoding='utf8')
    if result.returncode not in (0,1):
        raise RuntimeError(result.stderr[:500])
    return result


def tests(play,original,additions):
    with tempfile.TemporaryDirectory() as tmp:
        d=Path(tmp)
        shutil.copytree(play,d/'play')
        (d/'tests').mkdir()
        shutil.copyfile(V5/'suites'/original/'harness.js',d/'tests/harness.js')
        for f in additions:
            shutil.copyfile(f,d/'tests'/f.name)
        p=node(d,'--test','--test-reporter=tap',*['tests/'+f.name for f in additions])
        failed=re.findall(r'^not ok \d+ - (.*)$',p.stdout,flags=re.M)
        count=len(re.findall(r'^ok \d+ - ',p.stdout,flags=re.M))+len(failed)
        if not count or bool(failed)!=bool(p.returncode):
            raise ValueError('Check execution '+p.stdout[:380]+p.stderr[:180])
        if p.returncode and not re.search('ERR_ASSERTION|AssertionError',p.stdout):
            raise ValueError('Check test infrastructure '+p.stdout[-600:])
        if re.search(r'# (skipped|todo|cancelled) [1-9]',p.stdout):
            raise ValueError('Incomplete tests')
        return dict(total=count,failed=failed)


def upstream(name):
    original=INPUT[name]
    play=V5/'results'/original/'play'
    path=RESULTS/name/'tests'
    file='challenge.test.js' if name in QA else 'engineer.test.js'
    return tests(play,original,[path/file])


def mutations(name,without_reviewer=False):
    # Preserve the previous judge verbatim. Its Reed slot takes a disposable copy
    # of the current arm. Linnet supplies the original common witness driver.
    with tempfile.TemporaryDirectory() as tmp:
        d=Path(tmp)
        shutil.copyfile(V5/'saves.cjs',d/'saves.cjs')
        shutil.copytree(RESULTS/name/'play',d/'results/reed/play')
        suite=d/'suites/reed'
        shutil.copytree(V5/'suites'/INPUT[name],suite)
        shutil.copytree(V5/'suites/linnet',d/'suites/linnet')
        for file in (RESULTS/name/'tests').glob('*.test.js'):
            if without_reviewer and file.name=='challenge.test.js':
                continue
            shutil.copyfile(file,suite/file.name)
        p=node(d,'saves.cjs','reed')
        if p.returncode:
            raise ValueError(p.stderr[:620])
        rows=json.loads(p.stdout)['reed']
        expected=json.loads((V5/'results/storage.json').read_bytes())[INPUT[name]]
        def labels(data):
            return [{k:v for k,v in row.items() if k!='verdict'} for row in data]
        if labels(rows)!=labels(expected):
            raise ValueError('Different mutation suite')
        return [r['verdict'] for r in rows]


def evaluate(name):
    folder=RESULTS/name
    original=INPUT[name]
    play=folder/'play'
    inherited=list(sorted((V5/'suites'/original).glob('*.test.js')))
    added=list(sorted((folder/'tests').glob('*.test.js')))
    fresh=tests(play,original,inherited+added)
    if fresh['failed']:
        raise ValueError(fresh)
    result={'final':fresh,'before':upstream(name),'mutations':mutations(name)}
    rules=node(folder,V3.parent/'v2/judge/rules.cjs',play)
    result['rules']=json.loads(rules.stdout)
    if not result['rules']['ok']:
        raise ValueError(result['rules'])
    return result


def cross(original):
    solo,team=PAIRS[original]
    return {owner:tests(RESULTS/other/'play',original,[RESULTS/owner/'tests'/file])
            for owner,other,file in [(team,solo,'challenge.test.js'),(solo,team,'engineer.test.js')]}


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('arm',choices=list(INPUT)+list(PAIRS))
    ap.add_argument('--before',action='store_true')
    ap.add_argument('--record',action='store_true')
    options=ap.parse_args()
    n=options.arm
    if n in PAIRS:
        data=cross(n)
        file=RESULTS/(n+'-cross.json')
    else:
        data=upstream(n) if options.before else evaluate(n)
        file=RESULTS/n/('before.json' if options.before else 'evaluation.json')
    if options.record:
        dump(file,data)
    print(json.dumps({k:v for k,v in data.items() if k!='rules'}))
