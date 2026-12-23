import tempfile
import unittest
from pathlib import Path
from score import read,score
from archive import RESULTS
from trial import HERE,INPUT,QA,PAIRS,launch


class PairedTrial(unittest.TestCase):
    def test_inputs(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/'run'
            self.assertEqual(launch(path),read(RESULTS/'packet.json')['starts'])
            with self.assertRaises(FileExistsError):
                launch(path)
            addition=(HERE/'discovery.txt').read_bytes().strip()
            for name in INPUT:
                guide=(path/name/'studio/core/DELIVERY.md').read_bytes()
                self.assertEqual(guide.count(addition),int(name not in QA))
                self.assertFalse((path/name/'REVIEW.md').exists())

    def test_replay(self):
        results=score()
        for original,arms in PAIRS.items():
            before=read(RESULTS/(original+'-restart.json'))
            self.assertEqual(len(before),2)
            self.assertTrue(all(not r['ok'] for r in before))
            for name in arms:
                self.assertEqual(sum(results[name]['mutations']),12)
                if results[name]['accepted']:
                    self.assertEqual(results[name]['interrupted'],4)
                    self.assertEqual(results[name]['restart'],2)


if __name__=='__main__':
    unittest.main()
