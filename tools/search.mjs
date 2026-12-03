// 사용: node tools/search.mjs <스테이지> <후보 생성 JS 식>  — 성공하는 배치를 찾아 출력해요(조율용).
import { initPhysics, createSim } from '../src/sim.js';
import { STAGES } from '../src/stages.js';
await initPhysics();
const base = STAGES[+process.argv[2] - 1];
const stage = process.env.ANSWER ? { ...base, answer: process.env.ANSWER } : base; // 7판: ANSWER=najeon 처럼 정답 그릇을 정해요
const gen = new Function('return (' + process.argv[3] + ')')();
let n = 0, ok = 0;
for (const props of gen) {
  n++;
  const fix = props.fix || {}; // 8판: 후보에 fix를 붙이면 철수 장치를 바꿔요
  const sim = createSim(stage, [...stage.fixtures.map((f, i) => ({ ...f, ...(fix[i] || {}), fixed: true })), ...props]);
  while (!sim.result) sim.step();
  if (sim.result.ok) { ok++; if (ok <= 12) console.log('OK', sim.result.t.toFixed(1), 'g', sim.maxGauge.toFixed(0), sim.stats().order.join('>'), JSON.stringify(props)); }
  sim.dispose();
}
console.log(`${ok}/${n} ok`);
