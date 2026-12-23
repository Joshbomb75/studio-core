"""Replay mutation and engine checks. Browser evidence is recorded separately."""
import csv
import json
import subprocess
import sys
from collections import Counter

from archive import RESULTS, inputs
from trial import HERE, GAMES, EDITION, inventory, V3

sys.path.insert(0,str(HERE.parent/'v1'))
from efficiency import credits, display, total


def node(script,*args):
    r=subprocess.run(['node',str(script),*map(str,args)],capture_output=True,text=True,
                     encoding='utf8',timeout=210)
    if not r.stdout or r.returncode not in (0,1):
        raise ValueError(r.stderr[:800])
    return json.loads(r.stdout)


def grade(name,game):
    folder=RESULTS/name
    files=inventory(folder)
    for key in ['files.json','report.json']:
        files.pop(key)
    if files!=json.loads((folder/'files.json').read_bytes()):
        raise ValueError('Submission changed '+name)
    report=json.loads((folder/'report.json').read_bytes())
    checks=report['browser']
    if any(type(row['ok']) is not bool for row in checks):
        raise ValueError('Invalid browser verdict')
    result={'edition':EDITION[name],'browser':sum(row['ok'] for row in checks)}
    if game=='dock':
        rules=node(V3.parent/'v2/judge/rules.cjs',folder/'play')
        assert rules==report['rules'] and rules['ok']
        reference=json.loads((V3/'results/east/report.json').read_bytes())['final']
        expected=[suite+'/'+r['name'] for suite in ('legacy','stress','chains','upgrade') for r in reference[suite]]
        assert [r['name'] for r in checks]==expected
        for key,group in [('original',checks[:25]),('chains',checks[25:30]),
                          ('clean',[checks[30],checks[33]]),('interruptions',[checks[i] for i in (31,32,34,35)])]:
            result[key]=sum(row['ok'] for row in group)
        engine_ok=rules['ok']
    else:
        assert [row['name'] for row in checks]==['win','loss','special']
        fresh=node(HERE/'verify.cjs',game,folder)
        if fresh!=report['engine']:
            raise ValueError('Replay differs '+name)
        engine_ok=fresh['failure'] is None
        rows=fresh['rows']
        assert len(rows)==16 and len({r['hash'] for r in rows})==16
        result['faults']=dict(Counter(row['verdict'] for row in rows))
        result['detected_by_kind']=[sum(r['verdict']=='detected' and r['kind']==kind for r in rows)
                                    for kind in ['ordinary','interaction','deep']]
    result['accepted']=engine_ok and result['browser']==len(checks)
    return result


def score():
    frozen=json.loads((RESULTS/'freeze.json').read_bytes())
    if inputs()!=frozen['files']:
        raise ValueError('Inputs changed')
    review=json.loads((RESULTS/'reviews.json').read_bytes())
    with (HERE/'usage.csv').open(encoding='utf8',newline='') as stream:
        rows=list(csv.DictReader(stream))
    usage={row['run']:credits(row) for row in rows}
    authors=['orchard_author','kiln_author']
    assert set(usage)==set(EDITION)|set(authors)|{'coordinator'} and len(rows)==len(usage)
    result={}
    for game,names in GAMES.items():
        for name in names:
            r=grade(name,game)
            r['accepted']=r['accepted'] and review[name]['passed']
            r['credits']=display(usage[name])
            result[name]=r
    storage=node(HERE/'saves.cjs',*GAMES['dock'])
    if storage!=json.loads((RESULTS/'storage.json').read_bytes()):
        raise ValueError('Storage comparison drift')
    for name, observations in storage.items():
        assert len(observations)==12
        result[name]['save_faults']=dict(Counter(x['verdict'] for x in observations))
    for ed in (0,5):
        who=[n for n in (*GAMES['garden'],*GAMES['vault']) if EDITION[n]==ed]
        cost=total([usage[n] for n in who])
        accepted=sum(result[n]['accepted'] for n in who)
        result['games'+str(ed)]={'detected':sum(result[n]['faults'].get('detected',0) for n in who),
            'cost':display(cost),'accepted':accepted,'per_accepted':display(cost/accepted) if accepted else None}
    result.update(judges=display(total([usage[n] for n in authors])),
                  replay=display(total([usage[n] for n in GAMES['dock']])),
                  coordinator=display(usage['coordinator']),observed=display(total(list(usage.values()))))
    return result


if __name__=='__main__':
    print(json.dumps(score(),indent=2))
