// dsh-memo —— 宿主半边：便签 JSON 存储 + /memo/api 数据接口 + memo 工具
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { randomUUID } from 'node:crypto'

export const name = 'dsh-memo'
export const inject = ['tools', 'webServer']

const COLORS = new Set(['amber', 'blue', 'green', 'pink', 'purple', 'gray'])
const MAX_TEXT = 4000
const MAX_NOTES = 2000

const dirOf = () => join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'memo')
const fileOf = () => join(dirOf(), 'notes.json')
const empty = () => ({ version: 1, notes: [] })

function normalize(raw) {
  const text = typeof raw.text === 'string' ? raw.text.slice(0, MAX_TEXT) : ''
  return {
    id: String(raw.id),
    scope: raw.scope === 'session' ? 'session' : 'wall',
    sessionId: raw.scope === 'session' && typeof raw.sessionId === 'string' ? raw.sessionId : undefined,
    text,
    color: COLORS.has(raw.color) ? raw.color : 'amber',
    pinned: raw.pinned === true,
    done: raw.done === true,
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Number(raw.createdAt) || Date.now(),
    deletedAt: typeof raw.deletedAt === 'number' ? raw.deletedAt : undefined,
  }
}

async function load() {
  try {
    const raw = JSON.parse(await readFile(fileOf(), 'utf8'))
    if (!raw || !Array.isArray(raw.notes)) return empty()
    return { version: 1, notes: raw.notes.filter((n) => n && typeof n.id === 'string').slice(-MAX_NOTES).map(normalize) }
  } catch {
    return empty()
  }
}

async function save(state) {
  await mkdir(dirOf(), { recursive: true })
  const tmp = fileOf() + '.tmp'
  await writeFile(tmp, JSON.stringify(state, null, 2), 'utf8')
  await rename(tmp, fileOf())
}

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

function sendJson(res, code, data) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify(data))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 512 * 1024) { reject(new Error('请求体过大')); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}) }
      catch { reject(new Error('请求体不是合法 JSON')) }
    })
    req.on('error', reject)
  })
}

function summarize(notes, scope, sessionId, includeDone) {
  const list = notes
    .filter((n) => n.scope === scope && (scope === 'wall' || n.sessionId === sessionId) && !n.deletedAt)
    .filter((n) => includeDone || !n.done)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt)
  return list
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
        const state = await load()
        const action = String(args?.action || 'list')
        if (action === 'list') {
          const list = summarize(state.notes, 'wall', undefined, args?.includeDone === true)
          return {
            message: list.length
              ? `便签墙有 ${list.length} 条：\n` + list.map(describe).join('\n')
              : '便签墙是空的。',
            notes: list.map((n) => ({ id: n.id, text: n.text, color: n.color, pinned: n.pinned, done: n.done })),
          }
        }
        if (action === 'add') {
          if (!clean(args?.text).trim()) throw new Error('text 不能为空')
          const error = mutate(state, { op: 'add', scope: 'wall', text: args.text, color: args.color })
          if (error) throw new Error(error)
          await save(state)
          return { message: '已添加到便签墙。', notes: summarize(state.notes, 'wall', undefined, true).map((n) => ({ id: n.id, text: n.text, color: n.color, pinned: n.pinned, done: n.done })) }
        }
        const rawId = String(args?.id || '')
        const note = state.notes.find((n) => n.id === rawId || n.id.startsWith(rawId))
        if (!note) throw new Error('没有找到这条便签，先用 action=list 看 id')
        const error = action === 'delete'
          ? mutate(state, { op: 'remove', id: note.id })
          : mutate(state, { op: 'update', id: note.id, text: args?.text, color: args?.color, pinned: args?.pinned, done: args?.done })
        if (error) throw new Error(error)
        await save(state)
        return {
          message: action === 'delete' ? '已移入回收站。' : '已更新。',
          notes: summarize(state.notes, 'wall', undefined, true).map((n) => ({ id: n.id, text: n.text, color: n.color, pinned: n.pinned, done: n.done })),
        }
      },
    }), 'dsh-memo: memo 工具')
  }

  if (!ctx.webServer) return
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/memo',
    auth: 'required',
    handler: async (req, res) => {
      try {
        const url = new URL(`http://${String(req.headers?.host || '127.0.0.1')}${String(req.url || '/')}`)
        if (url.pathname !== '/memo/api') return sendJson(res, 404, { ok: false, message: 'not found' })
        if (req.method === 'GET') {
          const state = await load()
          return sendJson(res, 200, { ok: true, notes: state.notes })
        }
        if (req.method !== 'POST') return sendJson(res, 405, { ok: false, message: 'method not allowed' })
        const body = await readBody(req)
        const state = await load()
        const error = mutate(state, body)
        if (error) return sendJson(res, 400, { ok: false, message: error })
        await save(state)
        return sendJson(res, 200, { ok: true, notes: state.notes })
      } catch (error) {
        return sendJson(res, 500, { ok: false, message: String(error?.message || error) })
      }
    },
  }), 'dsh-memo: /memo/api')
}
