// 판에 적힌 시각만 사용해요. 소품을 건드린 뒤 일어나는 사건의 시각은 미리 알 수 없어요.
export function stageTimeline(stage) {
  const events = [];
  function point(kind, label, at) {
    if (at != null) events.push({ kind, label, at });
  }
  point('broadcast', '방송', stage.broadcastAt);
  point('mosquito', '모기', stage.mosquito?.at);
  point('rain', '소나기', stage.rainAt);
  point('boil', '주전자', stage.boilAt);
  point('ring', '전화벨', stage.ringAt);
  for (const at of stage.mill?.at ?? []) {
    events.push({ kind: 'mill', label: '쿵더쿵', at, end: at + stage.mill.len });
  }
  return events.sort((a, b) => a.at - b.at);
}

// 물리 판정, 바닥 불빛, 남은 시간에 같은 경계를 써요. 시작·끝 프레임도 포함해요.
export function millStart(mill, t) {
  return mill?.at.find(a => t + 1e-9 >= a && t <= a + mill.len + 1e-9);
}

export function prevented(kind, sim) {
  if (kind === 'boil') return !!sim?.doused && !sim.whistled;
  if (kind === 'ring') return sim?.offHookAt != null && sim.offHookAt <= sim.stage.ringAt;
  return false;
}
