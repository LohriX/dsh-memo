// dsh-memo —— 宿主半边：便签 JSON 存储 + /memo/api 数据接口 + memo 工具
import { join } from 'node:path'
import { homedir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { jsonRoute, jsonStore, readJsonBody, sendJson, urlOf } from './lib/kit.js'

export const name = 'dsh-memo'
export const inject = ['tools', 'webServer']

const COLORS = new Set(['amber', 'blue', 'green', 'pink', 'purple', 'gray'])
const MAX_TEXT = 4000
const MAX_NOTES = 2000

const dirOf = () => join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'memo')
const fileOf = () => join(dirOf(), 'notes.json')
const empty = () => ({ version: 1, notes: [] })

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
          color: COLORS.has(item.color) ? item.color : 'amber',
          pinned: item.pinned === true,
          done: item.done === true,
          createdAt: Number(item.createdAt) || Date.now(),
          updatedAt: Number(item.updatedAt) || Number(item.createdAt) || Date.now(),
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
          color: { type: 'string' },
          pinned: { type: 'boolean' },
          done: { type: 'boolean' },
        },
        required: ['id', 'text', 'color', 'pinned', 'done'],
      },
    },
  },
  required: ['message', 'notes'],
}

function describe(note) {
  return `${note.pinned ? '📌 ' : ''}${note.done ? '[x] ' : '[ ] '}${note.text}（${note.color}，id=${note.id.slice(0, 8)}）`
}

const brief = (list) => list.map((n) => ({ id: n.id, text: n.text, color: n.color, pinned: n.pinned, done: n.done }))

export function apply(ctx) {
  if (ctx.tools) {
    ctx.effect(() => ctx.tools.register({
      name: 'memo',
      description: '读写本机全局便签墙（D:\\dsh-work 之外的 dsh-memo 插件数据）。action=list 列出未删除便签；add 新增；update 改文字/颜色/置顶/完成；delete 移入回收站。只操作全局便签墙，会话内备忘不在这里。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          action: { type: 'string', enum: ['list', 'add', 'update', 'delete'], description: '操作' },
          id: { type: 'string', description: '便签 id（update/delete 用，可只给前 8 位）' },
          text: { type: 'string', description: '便签内容（add/update 用）' },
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
          const list = summarize(state.notes, 'wall', undefined, args?.includeDone === true)
          return {
            message: list.length
              ? `便签墙有 ${list.length} 条：\n` + list.map(describe).join('\n')
              : '便签墙是空的。',
            notes: brief(list),
          }
        }
        if (action === 'add') {
          if (!clean(args?.text).trim()) throw new Error('text 不能为空')
          const error = mutate(state, { op: 'add', scope: 'wall', text: args.text, color: args.color })
          if (error) throw new Error(error)
          await store.write(state)
          return { message: '已添加到便签墙。', notes: brief(summarize(state.notes, 'wall', undefined, true)) }
        }
        const rawId = String(args?.id || '')
        const note = state.notes.find((n) => n.id === rawId || n.id.startsWith(rawId))
        if (!note) throw new Error('没有找到这条便签，先用 action=list 看 id')
        const error = action === 'delete'
          ? mutate(state, { op: 'remove', id: note.id })
          : mutate(state, { op: 'update', id: note.id, text: args?.text, color: args?.color, pinned: args?.pinned, done: args?.done })
        if (error) throw new Error(error)
        await store.write(state)
        return {
          message: action === 'delete' ? '已移入回收站。' : '已更新。',
          notes: brief(summarize(state.notes, 'wall', undefined, true)),
        }
      },
    }), 'dsh-memo: memo 工具')
  }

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
