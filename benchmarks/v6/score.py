"""Recompute costs, outcomes and cross-test results on the archived inputs."""
import json
import csv
import sys
from concurrent.futures import ThreadPoolExecutor
from trial import INPUT, HERE, V5, V3, QA, PAIRS, inventory
from archive import RESULTS, frame
from evaluate import evaluate, cross, mutations

sys.path.insert(0,str(HERE.parent/'v1'))
from efficiency import credits,display,total


def read(file):
    return json.loads(file.read_bytes())


def grade(name):
    root=RESULTS/name
    recorded=read(root/'files.json')
    runtime=inventory(root)
    for key in ('evaluation.json','browser.json','merge.json','files.json'):
        runtime.pop(key)
    if runtime!=recorded:
        raise ValueError('Archive drift '+name)
    if name in QA:
        if any(runtime.get(k)!=v for k,v in read(root/'review-files.json').items()):
            raise ValueError('Changed reviewer files')
    if runtime['play/game.js']!=inventory(V5/'results'/INPUT[name]/'play')['game.js']:
        raise ValueError('Changed simulation')
    data=read(root/'evaluation.json')
    if evaluate(name)!=data:
        raise ValueError('Test or mutation replay drift '+name)
    browser=read(root/'browser.json')
    expected=read(V3/'results/east/report.json')['final']
    labels=[suite+'/'+r['name'] for suite in ('legacy','stress','chains','upgrade') for r in expected[suite]]
    labels+=['restart/other visitor','restart/same visitor']
    if [r['name'] for r in browser]!=labels or any(type(r['ok']) is not bool for r in browser):
        raise ValueError('Incomplete browser run')
    def passed(rows):
        return sum(r['ok'] for r in rows)
    review=read(RESULTS/'adjudication.json')[name]
    merge=read(root/'merge.json')
    assert [r['name'] for r in merge]==['confirmed initialization','unconfirmed initialization']
    assert merge[0]['ok'] and all(type(r['ok']) is bool for r in merge)
    checks=data['mutations']
    if len(checks)!=12 or set(checks)-{'detected','missed','unreached'}:
        raise ValueError('Missing faults')
    return {'original':passed(browser[:25]),'long':passed(browser[25:30]),
            'clean':passed([browser[30],browser[33]]),
            'interrupted':passed([browser[i] for i in (31,32,34,35)]),
            'restart':passed(browser[36:]),'fixed36':passed(browser[:36]),'merge':passed(merge),
            'accepted':passed(browser)==38 and passed(merge)==2 and review['cleared'],
            'mutations':[checks.count(k) for k in ('detected','missed','unreached')],
            'inherited_plus_new':data['final']['total']}


def score():
    if read(RESULTS/'packet.json')['files']!=frame():
        raise ValueError('Frozen brief drift')
    with (HERE/'usage.csv').open(encoding='utf8',newline='') as stream:
        rows=list(csv.DictReader(stream))
    usage={r['run']:r for r in rows}
    if len(rows)!=len(usage) or set(usage)!=set(INPUT)|{'coordinator','iron_qa','slate_qa'}:
        raise ValueError('Unknown or absent role')
    result={}
    with ThreadPoolExecutor(max_workers=2) as pool:
        for name,record in zip(INPUT,pool.map(grade,INPUT)):
            roles=[name]+([name+'_qa'] if name in QA else [])
            result[name]={**record,'credits':display(total([credits(usage[k]) for k in roles])),
                          'role_seconds':sum(int(usage[k]['duration_ms']) for k in roles)/1000}
    for original in PAIRS:
        if cross(original)!=read(RESULTS/(original+'-cross.json')):
            raise ValueError('Cross-test drift')
    without=0
    for n in QA:
        verdicts=mutations(n,without_reviewer=True)
        if verdicts!=read(RESULTS/(n+'-ablation.json')):
            raise ValueError('Reviewer test comparison changed')
        without+=verdicts.count('detected')
    result['team_without_reviewer_tests']=without
    for label,who in [('solo',[n for n in INPUT if n not in QA]),('team',QA)]:
        roles=list(who)+[n+'_qa' for n in who if n in QA]
        cost=total([credits(usage[n]) for n in roles])
        count=sum(result[n]['accepted'] for n in who)
        result[label]={'accepted':count,'cost':display(cost),'per_accepted':display(cost/count) if count else None,
                       'detected':sum(result[n]['mutations'][0] for n in who),
                       'role_seconds':sum(int(usage[n]['duration_ms']) for n in roles)/1000}
    difference=result['team']['accepted']-result['solo']['accepted']
    result['extra_per_additional_acceptance']=round((result['team']['cost']-result['solo']['cost'])/difference,6) if difference>0 else None
    result['reviewers']=display(total([credits(usage[n+'_qa']) for n in QA]))
    result['coordinator']=display(credits(usage['coordinator']))
    result['observed']=display(total([credits(r) for r in rows]))
    return result


if __name__=='__main__':
    print(json.dumps(score(),indent=2))
