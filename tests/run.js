// Rulează toate testele:  node tests/run.js
const { spawnSync } = require('node:child_process');
let bad = 0;
for (const f of ['gate.test.js', 'profile.test.js', 'engine.test.js']) {
  const r = spawnSync(process.execPath, [__dirname + '/' + f], { stdio: 'inherit' });
  if (r.status) bad++;
}
process.exit(bad ? 1 : 0);
