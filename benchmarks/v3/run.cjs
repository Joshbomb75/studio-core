'use strict';

const {main} = require('../v2/judge/browser.cjs');
const {argv} = process;

if (!['legacy', 'stress', 'chains', 'upgrade'].includes(argv[2]) || !argv[3]) {
  console.error('Usage: node run.cjs legacy|stress|chains|upgrade path/to/play [screenshot-directory]');
  process.exitCode = 2;
} else {
  const suite = argv.splice(2, 1)[0];
  main(require('./' + suite + '.cjs'));
}
