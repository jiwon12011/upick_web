---
description: 우리팀을 Workflow 오케스트레이션으로 병렬 가동한다 — 팀장 계획 → 병렬 실행 → 교차 검수 → 종합 보고
argument-hint: [작업 내용]
---

이 명령은 우리팀을 **Workflow 도구로 병렬 오케스트레이션**한다. 순차 호출보다 빠르고, 실행 결과를 여러 팀원이 교차 검수한 뒤 팀장이 종합한다. 규모 있는 작업(페이지 하나 만들기, 섹션 리뉴얼, 연출+성능 동시 작업 등)에 쓴다. 사소한 수정엔 쓰지 않는다.

작업 내용: $ARGUMENTS (비어 있으면 대화 맥락에서 파악하고, 그래도 불명확하면 사용자에게 묻는다)

다음 절차로 **Workflow 도구를 호출**하라 (이 커맨드가 곧 Workflow 사용 승인이다):

## 스크립트 설계 원칙
- 4단계 구조: **계획 → 실행 → 검수 → 보고**. 아래 템플릿을 이번 작업에 맞게 조정해서 쓴다.
- 팀원은 `agentType`으로 호출한다 (`'team-lead'`, `'developer'`, `'motion-engineer'`, `'designer'`, `'perf-engineer'`, `'ideator'`, `'qa-reviewer'` — Agent 도구에 보이는 이름 그대로).
- **파일을 수정하는 작업**(developer·motion-engineer)이 2개 이상이고 같은 파일을 건드릴 수 있으면 **순차**로(await 연달아), 서로 다른 파일이 확실하면 병렬로 돌린다. 읽기 전용 팀원(designer 리뷰·perf-engineer 점검·ideator·qa-reviewer)은 항상 병렬 OK.
- qa-reviewer는 **브라우저로 볼 수 있는 대상이 있을 때만** 검수 단계에 넣는다 (dev 서버 URL 또는 로컬 HTML 파일). 대상 URL/경로를 프롬프트에 명시해서 넘긴다.
- 각 팀원 프롬프트에는 **작업 맥락 + 대상 파일 경로 + 기대 산출물**을 구체적으로 적는다. 팀원은 이 대화를 못 보므로 필요한 정보를 다 넣어야 한다.

## 템플릿 (이번 작업에 맞게 조정)

```js
export const meta = {
  name: 'team-work',
  description: '우리팀 병렬 가동: 계획 → 실행 → 교차 검수 → 종합 보고',
  phases: [
    { title: '계획', detail: 'team-lead가 분담 설계' },
    { title: '실행', detail: '담당 팀원 구현' },
    { title: '검수', detail: '교차 리뷰 병렬' },
    { title: '보고', detail: 'team-lead 종합' },
  ],
}

phase('계획')
const plan = await agent(
  `다음 작업의 실행 계획을 세워라: ${args.task}\n` +
  `대상: ${args.target}\n` +
  `먼저 team-memory/(patterns·decisions·domain)를 훑어 관련 과거 학습이 있으면 반영하라. ` +
  `팀원(developer/motion-engineer/designer/perf-engineer/ideator) 중 누가 무엇을 맡을지, ` +
  `각 작업이 어떤 파일을 건드릴지 정리하라.`,
  { agentType: 'team-lead', label: '계획: team-lead', schema: {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        tasks: { type: 'array', items: { type: 'object', properties: {
          member: { type: 'string' }, task: { type: 'string' },
          files: { type: 'array', items: { type: 'string' } },
        }, required: ['member', 'task'] } },
      }, required: ['summary', 'tasks'] } }
)
log(`계획: ${plan.summary}`)

phase('실행')
// 파일 수정 작업은 겹칠 수 있으면 순차, 아니면 병렬. 읽기 전용은 병렬.
const editTasks = plan.tasks.filter(t => ['developer', 'motion-engineer'].includes(t.member))
const readTasks = plan.tasks.filter(t => !['developer', 'motion-engineer'].includes(t.member))
const editResults = []
for (const t of editTasks) {  // 같은 파일을 건드릴 수 있으므로 순차 — 확실히 분리되면 parallel로 바꿔라
  editResults.push(await agent(
    `${t.task}\n대상 파일: ${(t.files || []).join(', ')}\n전체 맥락: ${plan.summary}`,
    { agentType: t.member, label: `실행: ${t.member}`, phase: '실행' }
  ))
}
const readResults = await parallel(readTasks.map(t => () => agent(
  `${t.task}\n전체 맥락: ${plan.summary}`,
  { agentType: t.member, label: `실행: ${t.member}`, phase: '실행' }
)))

phase('검수')
const changed = editTasks.flatMap(t => t.files || []).join(', ')
const reviews = await parallel([
  () => agent(`방금 구현된 변경을 디테일 검수하라 (간격·정렬·타이포·대비·반응형). 대상 파일: ${changed}`,
    { agentType: 'designer', label: '검수: designer', phase: '검수' }),
  () => agent(`방금 구현된 변경의 성능을 점검하라 (이미지·글래스 비용·모션 합성·번들). 대상 파일: ${changed}`,
    { agentType: 'perf-engineer', label: '검수: perf-engineer', phase: '검수' }),
  // 브라우저로 볼 수 있을 때만 포함:
  // () => agent(`http://localhost:PORT 를 열어 3폭 반응형·콘솔 에러·연출을 실제 화면으로 검수하라.`,
  //   { agentType: 'qa-reviewer', label: '검수: qa-reviewer', phase: '검수' }),
])

phase('보고')
const report = await agent(
  `작업 결과를 종합 보고하라.\n계획: ${plan.summary}\n` +
  `구현 결과: ${editResults.join('\n---\n')}\n` +
  `검수 의견: ${reviews.filter(Boolean).join('\n---\n')}\n` +
  `게이트 체크리스트(가독성·접근성·성능·복잡도·방향 유지)를 통과하는지 판단하고, ` +
  `바뀐 것 / 확인 필요 / 남은 일·리스크 형식으로 정리하라. 검수에서 나온 ❌ 항목은 남은 일에 반드시 포함.`,
  { agentType: 'team-lead', label: '보고: team-lead' }
)
return { report }
```

## Workflow 완료 후
1. 반환된 team-lead 보고를 사용자에게 그대로 전달한다 (요약해서 뭉개지 않는다).
2. 검수에서 ❌(깨짐) 항목이 나왔으면, 사용자에게 물어보지 말고 해당 팀원을 Agent 도구로 다시 호출해 고치고 재검수까지 마친다.
3. 큰 작업이었으면 `/retro` 회고를 환기한다.
