"""Verify the packet, replay both engines and test suites, then score browser observations."""
import argparse
import csv
import json
import subprocess
import sys
from pathlib import Path

from trial import HERE, PAIRS, inventory
from freeze import packet

sys.path.insert(0, str(HERE.parent/'v1'))
from efficiency import credits, total, display

RESULTS = HERE/'results'


def command(tool, game, folder):
    check = subprocess.run(['node',str(HERE/tool),game,str(folder)], capture_output=True,
                           timeout=160, text=True, encoding='utf-8')
    if check.returncode not in (0,1) or not check.stdout:
        raise RuntimeError(check.stderr[:600])
    return json.loads(check.stdout)


def evidence(game, name, observations):
    folder = RESULTS/name
    play = folder/'play'
    if observations.get('setupError') or observations.get('cleanupError'):
        raise ValueError('Incomplete Edge run')
    cases = observations['checks']
    if [row['name'] for row in cases] != ['Desktop win','Narrow loss','Narrow special actions']:
        raise ValueError('Missing browser checks')
    files = inventory(folder)
    files.pop('report.json', None)
    engine = command('engine.cjs',game,play)
    mutations = command('mutation.cjs',game,folder)
    if len(mutations)!=5:
        raise ValueError('Missing mutation')
    return dict(files=files,engine=engine,browser=cases,mutations=mutations)


def record(name, path):
    game, = [g for g,names in PAIRS.items() if name in names]
    data = evidence(game,name,json.loads(Path(path).read_bytes()))
    with (RESULTS/name/'report.json').open('x', encoding='utf8') as file:
        json.dump(data,file,indent=2,ensure_ascii=False)
        file.write('\n')


def score():
    frozen = json.loads((RESULTS/'freeze.json').read_bytes())
    if packet()!=frozen['packet']:
        raise ValueError('Frozen packet changed')
    with (HERE/'usage.csv').open(encoding='utf8', newline='') as stream:
        rows = list(csv.DictReader(stream))
    usage = {row['run']:credits(row) for row in rows}
    names = [name for pair in PAIRS.values() for name in pair]
    authors = [g+'_judge' for g in PAIRS]
    if len(rows)!=len(usage) or set(usage)!=set(names+authors+['coordinator']):
        raise ValueError('Unexpected usage rows')
    report = {}
    for game,teams in PAIRS.items():
        candidate = frozen['assignments'][game]['candidate']
        for name in teams:
            data = json.loads((RESULTS/name/'report.json').read_bytes())
            if evidence(game,name,{'checks':data['browser']})!=data:
                raise ValueError('Evidence drift for '+name)
            groups = data['engine']['groups']
            def fraction(cases):
                if not cases or any(type(c['ok']) is not bool for c in cases):
                    raise ValueError('Missing verdicts')
                return [sum(c['ok'] for c in cases),len(cases)]
            result = {kind:fraction([row for row in groups if row['kind']==kind])
                      for kind in ['ordinary','interaction']}
            result['browser'] = fraction(data['browser'])
            review = json.loads((RESULTS/'reviews.json').read_bytes())[name]
            result['accepted'] = review['pass'] and all(a==b for a,b in result.values())
            result['detected'] = sum(x['detected'] for x in data['mutations'].values())
            result['worker_credits'] = display(usage[name])
            result['arm'] = 'candidate' if name==candidate else 'base'
            report[name] = result
    for arm in ['base','candidate']:
        group = [n for n in names if report[n]['arm']==arm]
        cost = total([usage[n] for n in group])
        accepted = sum(report[n]['accepted'] for n in group)
        report[arm] = {'accepted':accepted,'workers':display(cost),
                       'detected':sum(report[n]['detected'] for n in group),
                       'per_accepted':display(cost/accepted) if accepted else None}
    report['judge_authors'] = display(total([usage[n] for n in authors]))
    report['coordination'] = display(usage['coordinator'])
    report['total_observed'] = display(total(list(usage.values())))
    return report


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--record',nargs=2,metavar=('NAME','BROWSER_JSON'))
    args=parser.parse_args()
    if args.record:
        record(*args.record)
    else:
        print(json.dumps(score(), indent=2))
