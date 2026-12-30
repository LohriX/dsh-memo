import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply, __test } from '../index.js'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

test('memo 成本复盘读取 frugal 新字段：实测节省、分层、缓存命中与物理刹车', () => {
  assert.ok(source.includes('measuredTokensSaved'))
  assert.ok(source.includes('layers'))
  assert.ok(source.includes('cacheHitRate'))
  assert.ok(source.includes('braking'))
  assert.ok(source.includes('L1/L2/L3'))
})

test('memo 成本复盘文案包含实测 token 与分层信息', () => {
  assert.ok(source.includes('实测估算省'))
  assert.ok(source.includes('物理刹车已触发'))
})

test('normalize 保留会话便签的 sessionId，并清掉便签墙便签上的 sessionId', () => {
  const state = __test.normalize({
    version: 1,
    notes: [
      { id: 'w1', scope: 'wall', sessionId: 's-other', text: '墙', tags: [], color: 'blue', pinned: true, done: false },
      { id: 's1', scope: 'session', sessionId: 's1', text: '会话', tags: ['标签'], color: 'green', pinned: false, done: true },
    ],
  })
  assert.equal(state.notes[0].scope, 'wall')
  assert.equal(state.notes[0].sessionId, undefined)
  assert.equal(state.notes[1].scope, 'session')
  assert.equal(state.notes[1].sessionId, 's1')
})

test('mutate 支持 session/wall 互移并保留原有元数据', () => {
  const state = { version: 1, notes: [] }
  assert.equal(__test.mutate(state, { op: 'add', scope: 'session', text: '缺会话' }), '会话便签缺少 sessionId')
  assert.equal(__test.mutate(state, { op: 'add', scope: 'wall', text: '墙便签', tags: ['甲'], color: 'blue' }), null)
  assert.equal(__test.mutate(state, { op: 'add', scope: 'session', sessionId: 's1', text: '会话便签', tags: ['乙'], color: 'green' }), null)
  const wall = state.notes[0]
  const session = state.notes[1]
  assert.equal(__test.mutate(state, { op: 'update', id: wall.id, pinned: true, done: true }), null)
  const before = JSON.stringify(wall)
  assert.equal(__test.mutate(state, { op: 'move', id: wall.id, to: 'session', sessionId: 's1' }), null)
  assert.equal(wall.scope, 'session')
  assert.equal(wall.sessionId, 's1')
  assert.equal(wall.text, '墙便签')
  assert.deepEqual(wall.tags, ['甲'])
  assert.equal(wall.color, 'blue')
  assert.equal(wall.pinned, true)
  assert.equal(wall.done, true)
  assert.ok(wall.updatedAt >= JSON.parse(before).updatedAt)

  assert.equal(__test.mutate(state, { op: 'move', id: session.id, to: 'wall' }), null)
  assert.equal(session.scope, 'wall')
  assert.equal(session.sessionId, undefined)
  assert.equal(session.text, '会话便签')
  assert.deepEqual(session.tags, ['乙'])

  // 幂等 / 目标校验 / 删除态不可移动
  assert.equal(__test.mutate(state, { op: 'move', id: session.id, to: 'wall' }), null)
  assert.match(__test.mutate(state, { op: 'move', id: wall.id, to: 'nowhere' }), /未知的移动目标/)
  state.notes.push({ id: 'w2', scope: 'wall', text: '待移动', tags: [], color: 'amber', createdAt: 1, updatedAt: 1 })
  assert.equal(__test.mutate(state, { op: 'move', id: 'w2', to: 'session' }), '移到本会话需要 sessionId')
  state.notes.find((n) => n.id === 'w2').deletedAt = 2
  assert.match(__test.mutate(state, { op: 'move', id: 'w2', to: 'session', sessionId: 's1' }), /不能移动/)
})

test('matchNotes 只命中便签墙与当前会话，不命中其它会话、已完成或已删除便签', () => {
  const base = { tags: [], color: 'amber', pinned: false, done: false, createdAt: 1, updatedAt: 1 }
  const notes = [
    { ...base, id: 'w1', scope: 'wall', text: 'DeployFlow blue-green' },
    { ...base, id: 's1', scope: 'session', sessionId: 'sess-a', text: 'SessionNoteAlpha 白塔背包' },
    { ...base, id: 's2', scope: 'session', sessionId: 'sess-b', text: 'OtherSessionBeta 密文' },
    { ...base, id: 'w2', scope: 'wall', text: 'DoneNoteGamma', done: true },
    { ...base, id: 'w3', scope: 'wall', text: 'DeletedNoteDelta', deletedAt: 1 },
    { ...base, id: 's3', scope: 'session', sessionId: 'sess-a', text: 'DoomedNoteEpsilon', deletedAt: 1 },
  ]
  const text = 'deployflow sessionnotealpha othersessionbeta donenotegamma deletednotedelta doomednoteepsilon'
  const a = __test.matchNotes(text, notes, 'sess-a').map((n) => n.id)
  assert.deepEqual(a.sort(), ['s1', 'w1'])
  const b = __test.matchNotes(text, notes, 'sess-b').map((n) => n.id)
  assert.deepEqual(b.sort(), ['s2', 'w1'])
  const c = __test.matchNotes(text, notes, 'sess-c').map((n) => n.id)
  assert.deepEqual(c, ['w1'])
  assert.deepEqual(__test.matchNotes('', notes, 'sess-a'), [])
})

function fakeContext() {
  const tools = []
  const hooks = []
  const ctx = {
    tools: { register(def) { tools.push(def); return () => {} } },
    effect(fn) { fn(); return () => {} },
    on(name, handler, options) { hooks.push({ name, handler, options }) },
  }
  return { ctx, tools, hooks }
}

function withTempHome(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'memo-test-'))
  const prev = process.env.DSH_HOME
  process.env.DSH_HOME = dir
  return Promise.resolve().then(() => fn(dir)).finally(() => {
    if (prev === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prev
    try { rmSync(dir, { recursive: true, force: true }) } catch {}
  })
}

test('memo 工具：add 默认写入当前会话便签，scope=wall 才写便签墙，支持 list/update/delete/move', () =>
  withTempHome(async (dir) => {
    const { ctx, tools } = fakeContext()
    apply(ctx)
    const def = tools.find((t) => t.name === 'memo')
    assert.ok(def)
    assert.equal(def.parameters.properties.scope.enum.includes('wall'), true)
    assert.equal(def.parameters.properties.action.enum.includes('move'), true)

    const agentA = { id: 'session-a' }
    const agentB = { id: 'session-b' }

    // 默认 add → 当前会话
    const added = await def.execute({ action: 'add', text: '自动记录 AlphaNote', tags: ['自动'], color: 'green' }, { agent: agentA })
    assert.match(added.message, /本会话/)
    assert.equal(added.notes.length, 1)
    const file = join(dir, 'memo', 'notes.json')
    let persisted = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(persisted.notes.length, 1)
    assert.equal(persisted.notes[0].scope, 'session')
    assert.equal(persisted.notes[0].sessionId, 'session-a')
    assert.equal(persisted.notes[0].color, 'green')
    const sessionNoteId = persisted.notes[0].id

    // 另一个会话看不到这条便签
    const listB = await def.execute({ action: 'list' }, { agent: agentB })
    assert.equal(listB.notes.length, 0)
    // 本会话能看到，并带 [本会话] 标记
    const listA = await def.execute({ action: 'list' }, { agent: agentA })
    assert.equal(listA.notes.length, 1)
    assert.match(listA.message, /\[本会话\]/)
    // 显式只看便签墙时看不到会话便签
    const wallOnly = await def.execute({ action: 'list', scope: 'wall' }, { agent: agentA })
    assert.equal(wallOnly.notes.length, 0)

    // 显式 scope=wall 才写入便签墙
    const addedWall = await def.execute({ action: 'add', scope: 'wall', text: 'BetaWallNote' }, { agent: agentA })
    assert.match(addedWall.message, /便签墙/)
    persisted = JSON.parse(readFileSync(file, 'utf8'))
    const wallNote = persisted.notes.find((n) => n.text === 'BetaWallNote')
    assert.equal(wallNote.scope, 'wall')
    assert.equal(wallNote.sessionId, undefined)
    // B 会话的 all 列表能看到便签墙
    const listB2 = await def.execute({ action: 'list' }, { agent: agentB })
    assert.equal(listB2.notes.length, 1)
    assert.equal(listB2.notes[0].text, 'BetaWallNote')

    // 会话便签 → 便签墙
    const toWall = await def.execute({ action: 'move', id: sessionNoteId.slice(0, 8), scope: 'wall' }, { agent: agentA })
    assert.match(toWall.message, /便签墙/)
    persisted = JSON.parse(readFileSync(file, 'utf8'))
    let moved = persisted.notes.find((n) => n.id === sessionNoteId)
    assert.equal(moved.scope, 'wall')
    assert.equal(moved.sessionId, undefined)
    assert.equal(moved.text, '自动记录 AlphaNote')
    assert.deepEqual(moved.tags, ['自动'])
    // 移走后从 A 的会话列表消失，出现在便签墙列表
    const afterMoveA = await def.execute({ action: 'list', scope: 'session' }, { agent: agentA })
    assert.equal(afterMoveA.notes.length, 0)
    const afterMoveWall = await def.execute({ action: 'list', scope: 'wall' }, { agent: agentB })
    assert.equal(afterMoveWall.notes.length, 2)

    // 便签墙 → 本会话（移回 A）
    const toSession = await def.execute({ action: 'move', id: sessionNoteId.slice(0, 8), scope: 'session' }, { agent: agentA })
    assert.match(toSession.message, /本会话/)
    persisted = JSON.parse(readFileSync(file, 'utf8'))
    moved = persisted.notes.find((n) => n.id === sessionNoteId)
    assert.equal(moved.scope, 'session')
    assert.equal(moved.sessionId, 'session-a')
    assert.equal(moved.text, '自动记录 AlphaNote')

    // 其它会话不能改/移/删本会话的便签
    await assert.rejects(def.execute({ action: 'move', id: sessionNoteId.slice(0, 8), scope: 'wall' }, { agent: agentB }), /没有找到/)
    await assert.rejects(def.execute({ action: 'update', id: sessionNoteId.slice(0, 8), text: '篡改' }, { agent: agentB }), /没有找到/)
    await assert.rejects(def.execute({ action: 'delete', id: sessionNoteId.slice(0, 8) }, { agent: agentB }), /没有找到/)

    // update/delete 仍可用（带当前会话上下文）
    await def.execute({ action: 'update', id: sessionNoteId.slice(0, 8), pinned: true }, { agent: agentA })
    persisted = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(persisted.notes.find((n) => n.id === sessionNoteId).pinned, true)
    await def.execute({ action: 'delete', id: sessionNoteId.slice(0, 8) }, { agent: agentA })
    persisted = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(typeof persisted.notes.find((n) => n.id === sessionNoteId).deletedAt, 'number')

    // 缺少目标 scope 的 move 报错
    await assert.rejects(def.execute({ action: 'move', id: sessionNoteId.slice(0, 8) }, { agent: agentA }), /move 需要 scope/)

    // 没有会话上下文时：默认 add 不落便签墙而是报错；显式 wall 仍可写；move 到 session 报错
    await assert.rejects(def.execute({ action: 'add', text: '无会话不应写入' }), /没有会话上下文/)
    await assert.rejects(def.execute({ action: 'add', scope: 'session', text: '无会话不应写入' }), /没有会话上下文/)
    const noCtxWall = await def.execute({ action: 'add', scope: 'wall', text: '无会话显式写墙' })
    assert.match(noCtxWall.message, /便签墙/)
    persisted = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(persisted.notes.find((n) => n.text === '无会话显式写墙').scope, 'wall')
    assert.equal(persisted.notes.some((n) => n.text === '无会话不应写入'), false)
    await assert.rejects(def.execute({ action: 'move', id: wallNote.id, scope: 'session' }), /没有会话上下文/)
  }))

test('agent/pre-step 提醒只包含便签墙与当前会话的命中便签', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'memo-remind-'))
  const prev = process.env.DSH_HOME
  process.env.DSH_HOME = dir
  try {
    mkdirSync(join(dir, 'memo'), { recursive: true })
    const base = { tags: [], color: 'amber', pinned: false, done: false, createdAt: 1, updatedAt: 1 }
    writeFileSync(join(dir, 'memo', 'notes.json'), JSON.stringify({
      version: 1,
      notes: [
        { ...base, id: 'wall-1', scope: 'wall', text: 'WallHintGamma' },
        { ...base, id: 'sa-1', scope: 'session', sessionId: 'session-a', text: 'SessionHintDelta' },
        { ...base, id: 'sb-1', scope: 'session', sessionId: 'session-b', text: 'OtherHintEpsilon' },
      ],
    }))
    const { ctx, hooks } = fakeContext()
    apply(ctx)
    const hook = hooks.find((h) => h.name === 'agent/pre-step')
    assert.ok(hook)
    const run = async (text, sessionId) => {
      const decision = { kind: 'accept', messages: [{ source: { kind: 'user' }, content: [{ type: 'text', text }] }] }
      const out = await hook.handler(
        { signal: new AbortController().signal, agent: { id: sessionId } },
        async () => decision,
      )
      return out.messages.slice(1).map((m) => m.content.map((c) => c.text).join('')).join('\n')
    }
    const outA = await run('WallHintGamma SessionHintDelta OtherHintEpsilon', 'session-a')
    assert.match(outA, /\[便签墙\].*WallHintGamma/)
    assert.match(outA, /\[本会话\].*SessionHintDelta/)
    assert.equal(outA.includes('OtherHintEpsilon'), false)
    const outB = await run('WallHintGamma OtherHintEpsilon', 'session-b')
    assert.match(outB, /\[本会话\].*OtherHintEpsilon/)
    assert.equal(outB.includes('SessionHintDelta'), false)
    const outC = await run('OtherHintEpsilon', 'session-c')
    assert.equal(outC.includes('OtherHintEpsilon'), false)
    // 没有任何命中时不追加提醒
    const quiet = await run('NoKnownKeywordHere', 'session-a')
    assert.equal(quiet, '')
  } finally {
    if (prev === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prev
    try { rmSync(dir, { recursive: true, force: true }) } catch {}
  }
})

test('client 包含双向移动按钮与作用域感知的关键词匹配', () => {
  assert.ok(source.includes("'data-memo-move'"))
  assert.ok(source.includes('移到本会话便签'))
  assert.ok(source.includes('移到便签墙'))
  assert.ok(source.includes("write({ op: 'move', id: note.id, to: 'session', sessionId })"))
  assert.ok(source.includes("write({ op: 'move', id: note.id, to: 'wall' })"))
  assert.match(source, /function matchNotes\(text, notes, sessionId\)/)
  assert.ok(source.includes('matchNotes(draft, notes, props.sessionId)'))
})
