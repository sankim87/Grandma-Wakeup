// 사용: node tools/check.mjs [스테이지번호]  — 정답 풀이를 물리로 돌려서 결과를 출력해요.
import { initPhysics, createSim } from '../src/sim.js';
import { STAGES } from '../src/stages.js';
import { SOLUTIONS } from './solutions.js';
await initPhysics();
const only = process.argv[2] ? +process.argv[2] : null;
const verbose = process.argv.includes('-v');
let failed = 0;
for (const stage of STAGES) {
  if (only && stage.id !== only) continue;
  for (const sol of SOLUTIONS[stage.id] || []) {
    const placements = [...stage.fixtures.map((f, i) => ({ ...f, ...(sol.fix?.[i] || {}), fixed: true })), ...sol.props]; // fix: 8판 철수 장치를 옮기거나 돌린 1수
    const runs = [];
    for (let r = 0; r < 2; r++) {
      const sim = createSim(sol.answer ? { ...stage, answer: sol.answer } : stage, placements);
      while (!sim.result) sim.step();
      runs.push({ res: sim.result, stats: sim.stats(), sim });
      if (verbose && r === 0) for (const e of sim.events) if (e.kind !== 'noise' || e.amount > 1) console.log('  ', e.t.toFixed(2), JSON.stringify(e));
      if (verbose && r === 0) for (const e of sim.ents) { const b = e.pants?.body || e.body; if (b) { const c = b.translation(); console.log('   pos', e.type, e.pants ? 'pants' : '', c.x.toFixed(2), c.y.toFixed(2), c.z.toFixed(2)); } }
    }
    const [a, b] = runs;
    const same = JSON.stringify(a.res) === JSON.stringify(b.res) && JSON.stringify(a.stats) === JSON.stringify(b.stats);
    if (!a.res.ok) failed++;
    console.log(`S${stage.id} ${sol.name}: ${a.res.ok ? 'OK' : 'FAIL'} (${a.res.reason}, ${a.res.t.toFixed(2)}s) gauge max ${a.stats.maxGauge.toFixed(1)} chain ${a.stats.chainTypes.join(',')} rattles ${a.stats.rattles} deterministic=${same}`);
  }
}
process.exit(failed ? 1 : 0);
