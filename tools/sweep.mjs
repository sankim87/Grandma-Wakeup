import { initPhysics, createSim } from '../src/sim.js';
import { STAGES } from '../src/stages.js';
await initPhysics();
const [sid, json] = [ +process.argv[2], process.argv[3] ];
const stage = STAGES[sid - 1];
const variants = (new Function("return (" + json + ")"))();
for (const props of variants) {
  const sim = createSim(stage, [...stage.fixtures.map(f => ({ ...f, fixed: true })), ...props]);
  while (!sim.result) sim.step();
  const pos = sim.ents.map(e => { const b = e.pants?.body || e.body; if (!b) return ''; const c = b.translation(); return `${e.type}${e.pants?'P':''}(${c.x.toFixed(2)},${c.y.toFixed(2)},${c.z.toFixed(2)})`; }).filter(Boolean).join(' ');
  console.log(JSON.stringify(props.map(p=>[p.type,p.x,p.z,p.rot])), sim.result.ok ? 'OK' : 'FAIL', sim.result.reason, sim.result.t.toFixed(1), 'g', sim.maxGauge.toFixed(0), sim.stats().chainTypes.join(','), '|', pos);
}
