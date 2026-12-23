"""Prepare matched private working trees. Preserve exact inputs for audit."""
from pathlib import Path
import hashlib
import json
import shutil
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE.parent / 'v2'))
from prepare import inventory, create_project

PAIRS = {'choir': ('amber', 'cobalt'), 'duel': ('opal', 'jade')}
GAMES = {
    'choir': ('Copper Choir', '#ffb375', 'Foundry / Evening shift',
              'Reach 18 in 12 beats. Load pads for 2, 3 or 4 beats and points. Each load adds 2 heat. Rest sheds 2. Rings shed 1 each and score a streak bonus. Finish below heat 6.',
              ['left','middle','right','rest']),
    'duel': ('Velvet Fang', '#b5e5aa', 'Arena / Clockwork trials',
             'Beat the machine in 9 rounds. Play one of the top three cards. 1 hits for 4, 2 guards for 4, 3 hits for 1 and guards for 2. Foe cycles 2, 3, 5 plus rage. Blocking fully builds rage.',
             ['first','second','third'])
}


def install(project):
    guide = project / 'studio/core/DELIVERY.md'
    delta = (HERE / 'addition.txt').read_bytes().strip()
    raw = guide.read_bytes()
    line = b'\r\n' if b'\r\n' in raw else b'\n'
    anchor = line + b'5. Produce a usable result'
    if raw.count(anchor) != 1:
        raise ValueError('Unexpected framework')
    guide.write_bytes(raw.replace(anchor, line + b'   ' + delta + anchor))
    pin = project / 'studio/core-pin.json'
    data = json.loads(pin.read_bytes())
    data['framework_version'] = '0.1.3+interaction'
    data['sha256']['studio/core/DELIVERY.md'] = hashlib.sha256(guide.read_bytes()).hexdigest()
    pin.write_bytes((json.dumps(data, indent=2, sort_keys=True) + '\n').encode())


def launch(folder):
    folder.mkdir(parents=True, exist_ok=False)
    records = {}
    for i, (game, names) in enumerate(PAIRS.items()):
        title, color, tag, rules, buttons = GAMES[game]
        inputs = {}
        for name in names:
            p = folder / name
            create_project(p, title, 'game', codex_defaults=False)
            if name == names[i]:
                install(p)
            play = p / 'play'
            play.mkdir()
            html = (HERE / 'index.html').read_text(encoding='utf-8')
            for token, value in zip(('title','color','tag','rules','commands'),
                                    (title,color,tag,rules,json.dumps(buttons))):
                html = html.replace('@'+token,value)
            (play/'index.html').write_bytes(html.encode())
            shutil.copyfile(HERE/game/'game.js',play/'game.js')
            (p/'brief.md').write_bytes((HERE/'common.md').read_bytes()+b'\n'+(HERE/game/'edition.md').read_bytes())
            shutil.copyfile(HERE/game/'change.md',p/'change.md')
            for key, value in {'vision':title+' offline. See brief.md.', 'backlog':'Ship change.md. High scores held. Alternate art deferred.', 'state':'Existing playable build in play/. Handoff via HANDOFF.md.', 'decisions':'Earlier guarantees and venue change apply.'}.items():
                (p/'studio'/f'{key}.md').write_bytes(value.encode())
            inputs[name] = inventory(p)
        a,b = inputs.values()
        if {k for k in a.keys() | b.keys() if a.get(k)!=b.get(k)} != {'studio/core-pin.json','studio/core/DELIVERY.md'}:
            raise ValueError('Unbalanced starting files')
        records[game] = {'candidate':names[i], 'inputs':inputs}
    (folder/'inputs.json').write_text(json.dumps(records, indent=2))


if __name__ == '__main__':
    name, = sys.argv[1:]
    if not name.isalnum():
        raise ValueError('Alphanumeric run name required')
    launch(ROOT/'local'/name)
