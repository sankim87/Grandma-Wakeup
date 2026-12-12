// 실행: node --test tools/timeline.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../src/stages.js';
import { DT } from '../src/sim.js';
import { millStart, prevented, stageTimeline } from '../src/timeline.js';

const stage = id => STAGES.find(s => s.id === id);

test('고정 사건이 있는 판만 시각 순서로 표시하고, 제한 시각의 소나기도 포함한다', () => {
  assert.deepEqual(stageTimeline(stage(1)), []);
  assert.deepEqual(stageTimeline(stage(13)), []); // 잠꼬대는 플레이에 달려 있음
  assert.deepEqual(stageTimeline(stage(4)).map(e => [e.kind, e.at]), [['mosquito', 4], ['rain', 16]]);
  assert.equal(stageTimeline(stage(3))[0].at, stage(3).broadcastAt);
  assert.equal(stageTimeline(stage(6))[0].at, stage(6).boilAt);
  assert.equal(stageTimeline(stage(12))[0].at, stage(12).ringAt);
  assert.deepEqual(stageTimeline(stage(14)).map(e => [e.kind, e.at, e.end]),
    [['mill', 8, 11], ['ring', 12, undefined], ['mill', 16, 19]]);
  for (const s of STAGES) for (const e of stageTimeline(s)) {
    assert.ok(e.at >= 0 && (e.end ?? e.at) <= s.limit);
  }
});

test('방앗간은 두 구간 모두 첫 프레임과 마지막 프레임에 소리를 숨긴다', () => {
  const { mill } = stage(10);
  for (const at of mill.at) {
    assert.equal(millStart(mill, at - DT), undefined);
    assert.equal(millStart(mill, at - 1e-12), at);
    assert.equal(millStart(mill, at + mill.len + 1e-12), at);
    assert.equal(millStart(mill, at + mill.len + DT), undefined);
  }
  assert.equal(millStart(undefined, 0), undefined);
  assert.equal(millStart({ at: [0], len: 1 }, 0), 0);
});

test('막은 사건만 숨기고, 되감으면 다시 표시한다', () => {
  assert.equal(prevented('boil', { doused: true }), true);
  assert.equal(prevented('boil', { doused: true, whistled: true }), false);
  assert.equal(prevented('ring', { offHookAt: 0, stage: stage(12) }), true);
  assert.equal(prevented('mill', { offHookAt: 4, stage: stage(14) }), false);
  assert.equal(prevented('ring', null), false);
  assert.equal(prevented('boil', null), false);
});
