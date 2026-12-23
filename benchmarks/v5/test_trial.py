import json
import tempfile
import unittest
from pathlib import Path

from score import score
from archive import RESULTS
from trial import HERE, GAMES, EDITION, launch


class TransferTests(unittest.TestCase):
    def test_inputs(self):
        recorded=json.loads((RESULTS/'freeze.json').read_bytes())['starts']
        with tempfile.TemporaryDirectory() as tmp:
            for g in ['garden','vault']:
                root=Path(tmp)/g
                launch(root,g)
                self.assertEqual(json.loads((root/'inputs.json').read_bytes()),recorded[g])
                with self.assertRaises(FileExistsError):
                    launch(root,g)
                for n in GAMES[g]:
                    self.assertEqual((root/n/'studio/core/DELIVERY.md').read_bytes().count(
                        (HERE/'addition.txt').read_bytes().strip()),int(EDITION[n]==5))
        for g,names in GAMES.items():
            base=next(recorded[g][n] for n in names if not EDITION[n])
            for n in names:
                if EDITION[n]:
                    other=recorded[g][n]
                    self.assertEqual({k for k in base.keys()|other.keys() if base.get(k)!=other.get(k)},
                                     {'studio/core/DELIVERY.md','studio/core-pin.json'})

    def test_score(self):
        summary=score()
        for g in ('garden','vault'):
            faults=[]
            for n in GAMES[g]:
                data=json.loads((RESULTS/n/'report.json').read_bytes())
                faults.append([r['hash'] for r in data['engine']['rows']])
                self.assertEqual(sum(summary[n]['faults'].values()),16)
            self.assertEqual(*faults)


if __name__=='__main__':
    unittest.main()
