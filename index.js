// dsh-memo — 宿主半边：便签 JSON 存储 + /memo/api 数据接口 + memo 工具 + 关键词命中提示
import { join } from 'node:path'
import { homedir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { jsonRoute, jsonStore, readJsonBody, sendJson, urlOf } from './lib/kit.js'

export const name = 'dsh-memo'
export const inject = ['tools', 'webServer']

const COLORS = new Set(['amber', 'blue', 'green', 'pink', 'purple', 'gray'])
const MAX_TEXT = 4000
const MAX_NOTES = 2000
const MAX_TAGS = 12

const dirOf = () => join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'memo')
const fileOf = () => join(dirOf(), 'notes.json')
const empty = () => ({ version: 1, notes: [] })

function normTags(input) {
  const list = Array.isArray(input) ? input : typeof input === 'string' ? input.split(/[,，]/) : []
  const out = []
  for (const raw of list) {
    if (typeof raw !== 'string') continue
    const tag = raw.replace(/^#+/, '').trim().replace(/\s+/g, ' ').slice(0, 24)
    if (!tag) continue
    const key = tag.toLowerCase()
    if (out.some((x) => x.toLowerCase() === key)) continue
    out.push(tag)
    if (out.length >= MAX_TAGS) break
  }
  return out
}

function normalize(raw) {
  if (!raw || !Array.isArray(raw.notes)) return empty()
  return {
    version: 1,
    notes: raw.notes
      .filter((n) => n && typeof n.id === 'string')
      .slice(-MAX_NOTES)
      .map((item) => {
        const text = typeof item.text === 'string' ? item.text.slice(0, MAX_TEXT) : ''
        const scope = item.scope === 'session' ? 'session' : 'wall'
        return {
          id: String(item.id),
          scope,
          sessionId: scope === 'session' && typeof item.sessionId === 'string' ? item.sessionId : undefined,
          text,
          tags: normTags(item.tags),
          color: COLORS.has(item.color) ? item.color : 'amber',
          pinned: item.pinned === true,
          done: item.done === true,
          createdAt: Number(item.createdAt) || Date.now(),
          updatedAt: Number(item.updatedAt) || Date.now(),
          deletedAt: typeof item.deletedAt === 'number' ? item.deletedAt : undefined,
        }
      }),
  }
}

const store = jsonStore({ file: fileOf, empty, normalize })

function find(state, id) {
  return state.notes.find((n) => n.id === id)
}

function clean(text) {
  return typeof text === 'string' ? text.replace(/\s+$/, '').slice(0, MAX_TEXT) : ''
}

/** 应用一次写操作，返回给调用方的错误信息（null 表示成功）。 */
function mutate(state, body) {
  const now = Date.now()
  const op = String(body.op || '')
  if (op === 'add') {
    const text = clean(body.text)
    if (!text.trim()) return '便签内容不能为空'
    const scope = body.scope === 'session' ? 'session' : 'wall'
    const sessionId = typeof body.sessionId === 'string' && body.sessionId ? body.sessionId : undefined
    if (scope === 'session' && !sessionId) return '会话便签缺少 sessionId'
    state.notes.push({
      id: randomUUID(),
      scope,
      sessionId,
      text,
      tags: normTags(body.tags),
      color: COLORS.has(body.color) ? body.color : 'amber',
      pinned: false,
      done: false,
      createdAt: now,
      updatedAt: now,
    })
    if (state.notes.length > MAX_NOTES) state.notes = state.notes.slice(-MAX_NOTES)
    return null
  }
  if (op === 'emptyTrash') {
    state.notes = state.notes.filter((n) => n.deletedAt === undefined)
    return null
  }
  const note = find(state, String(body.id || ''))
  if (!note) return '没有找到这条便签'
  if (op === 'update') {
    if (body.text !== undefined) {
      const text = clean(body.text)
      if (!text.trim()) return '便签内容不能为空'
      note.text = text
    }
    if (body.tags !== undefined) note.tags = normTags(body.tags)
    if (body.color !== undefined && COLORS.has(body.color)) note.color = body.color
    if (body.pinned !== undefined) note.pinned = body.pinned === true
    if (body.done !== undefined) note.done = body.done === true
    note.updatedAt = now
    return null
  }
  if (op === 'remove') {
    note.deletedAt = now
    note.updatedAt = now
    return null
  }
  if (op === 'restore') {
    delete note.deletedAt
    note.updatedAt = now
    return null
  }
  if (op === 'purge') {
    state.notes = state.notes.filter((n) => n.id !== note.id)
    return null
  }
  return '未知操作：' + op
}

function summarize(notes, scope, sessionId, includeDone) {
  return notes
    .filter((n) => n.scope === scope && (scope === 'wall' || n.sessionId === sessionId) && !n.deletedAt)
    .filter((n) => includeDone || !n.done)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt)
}

// ---- 关键词命中：客户端与宿主共用同一套规则 ----
const STOP_BIGRAMS = new Set([
  '我们', '一个', '这个', '可以', '如果', '然后', '就是', '不是', '没有', '什么', '怎么', '因为', '所以',
  '现在', '今天', '明天', '时候', '以及', '或者', '但是', '而且', '他们', '自己', '知道', '觉得', '应该',
  '需要', '已经', '还是', '这样', '那样', '这里', '那里', '不要', '不能', '一下', '一些',
])

function memoKeywords(note) {
  const kws = new Set()
  for (const t of note.tags || []) if (t.length >= 2) kws.add(t.toLowerCase())
  const text = String(note.text || '')
  for (const w of text.match(/[a-zA-Z][a-zA-Z0-9_-]{3,}/g) || []) kws.add(w.toLowerCase())
  const cjk = text.replace(/[^\u4e00-\u9fff]+/g, ' ')
  for (const seg of cjk.split(' ')) {
    if (seg.length < 2) continue
    if (seg.length <= 8) kws.add(seg)
    for (let i = 0; i + 2 <= seg.length; i++) {
      const bg = seg.slice(i, i + 2)
      if (!STOP_BIGRAMS.has(bg)) kws.add(bg)
    }
  }
  return [...kws]
}

function matchNotes(text, notes) {
  const input = String(text || '').toLowerCase()
  if (!input.trim()) return []
  const hits = []
  for (const n of notes) {
    if (!n || n.scope !== 'wall' || n.deletedAt || n.done) continue
    if (memoKeywords(n).some((k) => input.includes(k))) hits.push(n)
    if (hits.length >= 5) break
  }
  return hits
}

const RESULT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    message: { type: 'string' },
    notes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          id: { type: 'string' },
          text: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          color: { type: 'string' },
          pinned: { type: 'boolean' },
          done: { type: 'boolean' },
        },
        required: ['id', 'text', 'tags', 'color', 'pinned', 'done'],
      },
    },
  },
  required: ['message', 'notes'],
}

function describe(note) {
  const tags = (note.tags || []).length ? ' ' + note.tags.map((t) => '#' + t).join(' ') : ''
  return `${note.pinned ? '📌 ' : ''}${note.done ? '[x]' : '[ ]'}${note.text}${tags} (${note.color}, id=${note.id.slice(0, 8)})`
}

const brief = (list) => list.map((n) => ({ id: n.id, text: n.text, tags: n.tags || [], color: n.color, pinned: n.pinned, done: n.done }))

/** 把命中提示做成一条 system-reminder 用户角色消息（与 dsh-latest-reminder 同一做法）。 */
function reminderMessage(text) {
  // 与 dsh-llm 的 createUserMessage 同形：带稳定 id 的 user-role 消息，source 声明为快照上下文。
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text: `<system-reminder>\n${text}\n</system-reminder>` }],
    source: { kind: name, form: 'snapshot', sections: [{ name, text }] },
  }
}

export function apply(ctx) {
  if (ctx.tools) {
    ctx.effect(() => ctx.tools.register({
      name: 'memo',
      description: '读写本机全局便签墙（D:\\\\dsh-work 之外的 dsh-memo 插件数据）。action=list 列出未删除便签，可用 tag 按标签过滤、query 按文本/标签关键词过滤；add 新增（可带 tags）；update 改文字/颜色/标签/置顶/完成；delete 移入回收站。只操作全局便签墙，会话内备忘不在这里。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          action: { type: 'string', enum: ['list', 'add', 'update', 'delete'], description: '操作' },
          id: { type: 'string', description: '便签 id（update/delete 用，可只给前 8 位）' },
          text: { type: 'string', description: '便签内容（add/update 用）' },
          tags: { type: 'array', items: { type: 'string' }, description: '标签列表（add/update 用，最多 12 个，单个最长 24 字符）' },
          tag: { type: 'string', description: 'list 时按标签过滤（大小写不敏感，精确匹配）' },
          query: { type: 'string', description: 'list 时按文本或标签关键词模糊过滤' },
          color: { type: 'string', enum: ['amber', 'blue', 'green', 'pink', 'purple', 'gray'], description: '颜色' },
          pinned: { type: 'boolean', description: '置顶' },
          done: { type: 'boolean', description: '勾选完成' },
          includeDone: { type: 'boolean', description: 'list 时是否包含已完成' },
        },
        required: ['action'],
      },
      timeoutMs: 15000,
      isConcurrencySafe: () => false,
      output: {
        schema: RESULT_SCHEMA,
        render: (_args, value) => [{ type: 'text', text: value.message }],
      },
      async execute(args) {
        const state = await store.read()
        const action = String(args?.action || 'list')
        if (action === 'list') {
          const all = summarize(state.notes, 'wall', undefined, args?.includeDone === true)
          const tag = typeof args?.tag === 'string' ? args.tag.trim().replace(/^#+/, '').toLowerCase() : ''
          const query = typeof args?.query === 'string' ? args.query.trim().toLowerCase() : ''
          const list = all.filter((n) => {
            if (tag && !(n.tags || []).some((t) => t.toLowerCase() === tag)) return false
            if (query) {
              const inText = String(n.text).toLowerCase().includes(query)
              const inTags = (n.tags || []).some((t) => t.toLowerCase().includes(query))
              if (!inText && !inTags) return false
            }
            return true
          })
          return {
            message: list.length
              ? `便签墙有 ${list.length} 条：\n` + list.map(describe).join('\n')
              : (tag || query ? '没有匹配的便签。' : '便签墙是空的。'),
            notes: brief(list),
          }
        }
        if (action === 'add') {
          if (!clean(args?.text).trim()) throw new Error('text 不能为空')
          const error = mutate(state, { op: 'add', scope: 'wall', text: args.text, color: args.color, tags: args.tags })
          if (error) throw new Error(error)
          await store.write(state)
          return { message: '已添加到便签墙。', notes: brief(summarize(state.notes, 'wall', undefined, true)) }
        }
        const rawId = String(args?.id || '')
        const note = state.notes.find((n) => n.id === rawId || n.id.startsWith(rawId))
        if (!note) throw new Error('没有找到这条便签，先用 action=list 看 id')
        const error = action === 'delete'
          ? mutate(state, { op: 'remove', id: note.id })
          : mutate(state, { op: 'update', id: note.id, text: args?.text, tags: args?.tags, color: args?.color, pinned: args?.pinned, done: args?.done })
        if (error) throw new Error(error)
        await store.write(state)
        return {
          message: action === 'delete' ? '已移入回收站。' : '已更新。',
          notes: brief(summarize(state.notes, 'wall', undefined, true)),
        }
      },
    }), 'dsh-memo: memo 工具')
  }

  // 每轮回合前：若本次用户消息命中便签墙关键词，追加一条 system-reminder 让模型先查便签墙。
  ctx.on('agent/pre-step', async ({ signal }, next) => {
    const decision = await next()
    if (decision.kind === 'reject' || signal.aborted) return decision
    const input = decision.messages.findLast((message) => message.source && message.source.kind === 'user')
    if (input === undefined) return decision
    const text = input.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n')
    if (!text.trim()) return decision
    const state = await store.read()
    const hits = matchNotes(text, state.notes)
    if (!hits.length) return decision
    const lines = hits.map((n) => {
      const snippet = String(n.text).replace(/\s+/g, ' ').slice(0, 120)
      const tags = (n.tags || []).length ? '（标签：' + n.tags.join('、') + '）' : ''
      return `- ${snippet}${tags}（id=${n.id.slice(0, 8)}）`
    })
    const hint = `便签墙有 ${hits.length} 条便签可能与你当前的问题相关（命中关键词），请先调用 memo 工具 action=list 查看便签墙再继续回答：\n` + lines.join('\n')
    return { ...decision, messages: decision.messages.concat(reminderMessage(hint)) }
  }, { prepend: true })

  if (!ctx.webServer) return
  jsonRoute(ctx, 'dsh-memo: /memo/api', {
    path: '/memo',
    handler: async (req, res) => {
      const url = urlOf(req)
      if (url.pathname !== '/memo/api') return sendJson(res, 404, { ok: false, message: 'not found' })
      if (req.method === 'GET') {
        const state = await store.read()
        return sendJson(res, 200, { ok: true, notes: state.notes })
      }
      if (req.method !== 'POST') return sendJson(res, 405, { ok: false, message: 'method not allowed' })
      const body = await readJsonBody(req)
      const state = await store.read()
      const error = mutate(state, body)
      if (error) return sendJson(res, 400, { ok: false, message: error })
      await store.write(state)
      return sendJson(res, 200, { ok: true, notes: state.notes })
    },
  })
}
