import json
import tempfile
import unittest
from pathlib import Path

from score import RESULTS, score
from trial import HERE, PAIRS, inventory, launch
from freeze import packet


class TrialTests(unittest.TestCase):
    def test_frozen_assignments(self):
        frozen = json.loads((RESULTS/'freeze.json').read_bytes())
        self.assertEqual(frozen['packet'],packet())
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)/'trial'
            launch(root)
            with self.assertRaises(FileExistsError):
                launch(root)
            self.assertEqual(json.loads((root/'inputs.json').read_bytes()),frozen['assignments'])
            for game, pair in PAIRS.items():
                selected = frozen['assignments'][game]['candidate']
                for name in pair:
                    guide = (root/name/'studio/core/DELIVERY.md').read_bytes()
                    paragraph = (HERE/'addition.txt').read_bytes().strip()
                    self.assertEqual(guide.count(paragraph),int(name==selected))
                    self.assertEqual(inventory(root/name),frozen['assignments'][game]['inputs'][name])

    def test_replay(self):
        report = score()
        for pair in PAIRS.values():
            a,b = [report[name] for name in pair]
            self.assertEqual({a['arm'],b['arm']},{'base','candidate'})
            for field in ['ordinary','interaction','browser']:
                self.assertEqual(a[field][1],b[field][1])
            for result in [a,b]:
                self.assertTrue(0<=result['detected']<=5)


if __name__=='__main__':
    unittest.main()
