window.__ModuleLoader__.load({
  id: 'dsh-memo',
  factory(require) {
    const React = require('react')
    const { useState, useEffect, useCallback, useRef } = React
    const h = React.createElement

    const COLORS = ['amber', 'blue', 'green', 'pink', 'purple', 'gray']
    const COLOR_HEX = {
      amber: '#f0b429',
      blue: '#4b8bf5',
      green: '#34a853',
      pink: '#e5679a',
      purple: '#9b6df0',
      gray: '#9aa0a6',
    }

    const CSS = `
[data-memo]{display:flex;flex-direction:column;gap:8px;padding:10px 10px 16px;height:100%;min-height:0;box-sizing:border-box;color:var(--dsw-alias-label-primary);font-size:12.5px}
[data-memo-head]{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
[data-memo-tab]{font-size:12px;padding:3px 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
[data-memo-tab][data-on]{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2);font-weight:600}
[data-memo-count]{font-size:11px;color:var(--dsw-alias-label-secondary);margin-left:auto}
[data-memo-btn]{font-size:11.5px;padding:3px 9px;border-radius:7px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
[data-memo-btn]:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
[data-memo-btn][data-primary]{background:var(--dsw-alias-brand-primary);border-color:transparent;color:#fff}
[data-memo-search]{width:100%;box-sizing:border-box;font-size:12px;padding:5px 8px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:inherit;outline:none}
[data-memo-search]:focus{border-color:var(--dsw-alias-brand-primary)}
[data-memo-new]{display:flex;flex-direction:column;gap:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:7px 8px}
[data-memo-input]{width:100%;box-sizing:border-box;resize:vertical;min-height:38px;max-height:140px;font:inherit;font-size:12.5px;line-height:1.5;padding:0;border:0;background:transparent;color:inherit;outline:none}
[data-memo-tagsinput]{width:100%;box-sizing:border-box;font:inherit;font-size:11.5px;line-height:1.5;height:30px;padding:4px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:transparent;color:inherit;outline:none}
[data-memo-tagsinput]:focus{border-color:var(--dsw-alias-brand-primary)}
[data-memo-row]{display:flex;align-items:center;gap:6px}
[data-memo-dot]{width:14px;height:14px;border-radius:50%;border:1px solid rgba(0,0,0,.15);cursor:pointer;padding:0}
[data-memo-dot][data-on]{outline:2px solid var(--dsw-alias-label-primary);outline-offset:1px}
[data-memo-list]{display:flex;flex-direction:column;gap:6px;overflow:auto;min-height:0;flex:1;padding-right:2px}
[data-memo-note]{display:flex;flex-direction:row;align-items:flex-start;gap:7px;border:1px solid var(--dsw-alias-border-l1);border-left-width:3px;border-radius:9px;padding:7px 8px;background:transparent}
[data-memo-note][data-pinned]{background:var(--dsw-alias-bg-layer-2)}
[data-memo-note][data-done] [data-memo-text]{opacity:.5;text-decoration:line-through}
[data-memo-main]{flex:1 1 0;min-width:0;display:flex;flex-direction:column;gap:4px;align-items:flex-start}
[data-memo-text]{white-space:pre-wrap;word-break:break-word;line-height:1.55;cursor:text}
[data-memo-tags]{display:flex;flex-wrap:wrap;gap:4px}
[data-memo-tag]{font-size:10.5px;line-height:1.4;padding:1px 6px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);cursor:pointer}
[data-memo-tag]:hover{color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
[data-memo-editbox]{display:flex;flex-direction:column;gap:5px}
[data-memo-acts]{display:flex;gap:2px;flex-direction:column;align-items:center;flex:0 0 auto;margin-left:auto;align-self:flex-start}
[data-memo-ico]{width:20px;height:20px;display:flex;align-items:center;justify-content:center;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:12px;line-height:1;opacity:.65}
[data-memo-ico]:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);opacity:1}
[data-memo-ico][data-on]{opacity:1;color:var(--dsw-alias-brand-primary)}
[data-memo-ico]:disabled{opacity:.3;cursor:not-allowed}
[data-memo-err]{font-size:11.5px;color:var(--dsw-alias-state-error-primary)}
[data-memo-empty]{font-size:11.5px;color:var(--dsw-alias-label-secondary);text-align:center;padding:18px 6px;line-height:1.6}
[data-memo-edit]{width:100%;box-sizing:border-box;font:inherit;font-size:12.5px;line-height:1.55;resize:vertical;min-height:44px;border:1px solid var(--dsw-alias-brand-primary);border-radius:6px;background:transparent;color:inherit;padding:4px 6px;outline:none}
[data-memo-hint]{font-size:10.5px;color:var(--dsw-alias-label-secondary);opacity:.8}
[data-memo-note][data-done]{padding:4px 7px;gap:5px;border-radius:8px}
[data-memo-note][data-done] [data-memo-text]{font-size:11.5px;line-height:1.4}
[data-memo-note][data-done] [data-memo-acts]{flex-direction:row}
[data-memo-clamp]{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
[data-memo-more]{font-size:10.5px;color:var(--dsw-alias-brand-primary);cursor:pointer;background:none;border:0;padding:0;align-self:flex-start;line-height:1.2}
[data-memo-stats]{display:flex;flex-wrap:wrap;gap:2px 7px;align-items:center;border-top:1px dashed var(--dsw-alias-border-l1);padding-top:4px;font-size:10.5px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
[data-memo-warn]{color:var(--dsw-alias-state-warn-primary)}
[data-memo-mini]{margin-left:auto;font-size:10.5px;padding:2px 8px;border-radius:6px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;white-space:nowrap}
[data-memo-mini]:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
[data-memo-hit]{display:inline-flex;align-items:center;flex:0 0 auto;width:max-content;max-width:100%;box-sizing:border-box;margin:0 6px 2px auto;padding:0 6px;height:16px;line-height:14px;border:1px solid rgba(240,180,41,.4);border-radius:999px;background:rgba(240,180,41,.12);font-size:9.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-secondary);cursor:pointer;font-family:inherit}
`

    const COST_LIMIT = 1
    const FOLD_LIMIT = 5

    function fmtNum(n) {
      const v = Number(n) || 0
      return v >= 10000 ? (v / 10000).toFixed(1) + ' 万' : String(v)
    }

    // ---- 标签 ----
    const MAX_TAGS = 12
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

    // ---- 关键词命中（与宿主侧同一套规则）----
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
    function matchNotes(text, notes, sessionId) {
      const input = String(text || '').toLowerCase()
      if (!input.trim()) return []
      const hits = []
      for (const n of notes) {
        if (!n || n.deletedAt || n.done) continue
        const inScope = n.scope === 'wall' || (n.scope === 'session' && sessionId && n.sessionId === sessionId)
        if (!inScope) continue
        if (memoKeywords(n).some((k) => input.includes(k))) hits.push(n)
        if (hits.length >= 5) break
      }
      return hits
    }

    // ---- 面板作用域请求：输入框提示条点击后，让已挂载或新挂载的 MemoView 切到对应页 ----
    const scopeRequests = new Set()
    let pendingScope = null
    function requestMemoScope(scope) {
      pendingScope = scope
      for (const fn of scopeRequests) fn(scope)
    }
    function takePendingScope() {
      const scope = pendingScope
      pendingScope = null
      return scope
    }

    async function api(body) {
      const res = await fetch('/memo/api', body === undefined
        ? { credentials: 'same-origin' }
        : {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json || !json.ok) throw new Error((json && json.message) || 'HTTP ' + res.status)
      return json.notes || []
    }

    function useNotes() {
      const [notes, setNotes] = useState([])
      const [error, setError] = useState('')
      const [loading, setLoading] = useState(true)
      const load = useCallback(async () => {
        try {
          setNotes(await api())
          setError('')
        } catch (e) {
          setError(String((e && e.message) || e))
        } finally {
          setLoading(false)
        }
      }, [])
      useEffect(() => {
        load()
        // 轮询：agent 自动写进便签后，已打开的便签面板也能及时看到新便签。
        const timer = setInterval(() => {
          if (document.visibilityState !== 'hidden') load()
        }, 4000)
        return () => clearInterval(timer)
      }, [load])
      const write = useCallback(async (body) => {
        try {
          setNotes(await api(body))
          setError('')
          return true
        } catch (e) {
          setError(String((e && e.message) || e))
          return false
        }
      }, [])
      return { notes, error, loading, load, write }
    }

    function sortNotes(list) {
      return list.slice().sort((a, b) =>
        Number(a.done) - Number(b.done) ||
        Number(b.pinned) - Number(a.pinned) ||
        b.createdAt - a.createdAt)
    }

    function NoteEditor({ note, onsave, oncancel }) {
      const [text, setText] = useState(note.text)
      const [tags, setTags] = useState((note.tags || []).join(', '))
      const ref = useRef(null)
      useEffect(() => {
        const el = ref.current
        if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length) }
      }, [])
      const save = () => {
        const next = text.replace(/\s+$/, '')
        const nextTags = normTags(tags)
        const tagsChanged = JSON.stringify(nextTags) !== JSON.stringify(note.tags || [])
        if ((next && next !== note.text) || tagsChanged) onsave(next, nextTags)
        else oncancel()
      }
      return h('div', {
        'data-memo-editbox': '',
        onBlur: (e) => {
          if (!e.relatedTarget || !e.currentTarget.contains(e.relatedTarget)) save()
        },
      }, [
        h('textarea', {
          'data-memo-edit': '',
          ref,
          value: text,
          onChange: (e) => setText(e.target.value),
          onKeyDown: (e) => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save() }
            if (e.key === 'Escape') { e.preventDefault(); oncancel() }
          },
        }),
        h('input', {
          'data-memo-tagsinput': '',
          placeholder: '标签（逗号分隔，如：工作, 周会）',
          value: tags,
          onChange: (e) => setTags(e.target.value),
          onKeyDown: (e) => {
            if (e.key === 'Enter') { e.preventDefault(); save() }
            if (e.key === 'Escape') { e.preventDefault(); oncancel() }
          },
        }),
      ])
    }

    function buildMarkdown(scope, notes, sessionLabel) {
      const now = new Date()
      const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
      const live = sortNotes(notes.filter((n) => !n.deletedAt))
      const lines = ['# ' + (scope === 'wall' ? '便签墙' : '本会话备忘') + (sessionLabel ? ' · ' + sessionLabel : '') + ` (${stamp})`, '']
      if (!live.length) lines.push('（空）')
      for (const n of live) {
        const tags = (n.tags || []).map((t) => ' #' + t).join('')
        lines.push('- ' + (n.done ? '[x]' : '[ ]') + ' ' + n.text.replace(/\n/g, '\n ') + tags)
      }
      return lines.join('\n') + '\n'
    }

    function download(name, text) {
      const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    }

    function MemoView(props) {
      const { sessionId, inputActions, initialScope } = props
      const { notes, error, loading, write } = useNotes()
      const [scope, setScope] = useState(() => takePendingScope() || initialScope || 'wall')
      const [query, setQuery] = useState('')
      const [draft, setDraft] = useState('')
      const [draftTags, setDraftTags] = useState('')
      const [color, setColor] = useState('amber')
      const [editing, setEditing] = useState('')
      const [trash, setTrash] = useState(false)
      const [openIds, setOpenIds] = useState({})
      const [stats, setStats] = useState(null)
      const sessionKey = scope === 'session' ? sessionId : ''

      useEffect(() => {
        const listener = (next) => {
          if (next === 'wall' || next === 'session') { setTrash(false); setScope(next) }
        }
        scopeRequests.add(listener)
        return () => { scopeRequests.delete(listener) }
      }, [])

      // 本会话的成本与节俭收益：两个插件都提供只读快照，装没装都能跑。
      useEffect(() => {
        let alive = true
        if (!sessionKey) { setStats(null); return }
        setStats(null)
        void (async () => {
          const out = { cost: 0, turns: 0, cacheHit: null, folds: 0, chars: 0 }
          try {
            const res = await fetch(`/token-ledger/api?days=30&summary=1&session=${encodeURIComponent(sessionKey)}`, { credentials: 'same-origin' })
            const json = await res.json()
            if (json && json.ok) {
              out.cost = Number(json.totals?.cost) || 0
              out.turns = Number(json.bySession?.[0]?.turns) || 0
              const read = Number(json.totals?.cacheRead) || 0
              const unc = Number(json.totals?.uncached) || 0
              out.cacheHit = read + unc > 0 ? read / (read + unc) : null
            }
          } catch { /* 没装用量明细：只显示折叠 */ }
          try {
            const res2 = await fetch(`/frugal/api?session=${encodeURIComponent(sessionKey)}`, { credentials: 'same-origin' })
            const json2 = await res2.json()
            if (json2 && json2.ok) {
              out.folds = Number(json2.stats?.session?.folds ?? 0)
              out.chars = Number(json2.stats?.session?.chars ?? 0)
              out.savedTokens = Number(json2.stats?.session?.measuredTokensSaved) || Number(json2.stats?.session?.tokensSaved) || 0
              out.layers = json2.layers || null
              out.braking = Boolean(json2.braking && json2.braking.brake)
              if (out.cacheHit == null && json2.live && Number.isFinite(Number(json2.live.cacheHitRate))) {
                out.cacheHit = Number(json2.live.cacheHitRate)
              }
            }
          } catch { /* 没装节俭：留 0 */ }
          if (alive) setStats(out)
        })()
        return () => { alive = false }
      }, [sessionKey, notes.length])

      const toggleOpen = useCallback((id) => {
        setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }))
      }, [])

      const hasCause = notes.some((n) => n.scope === 'session' && n.sessionId === sessionId
        && !n.deletedAt && n.text.startsWith('【成本归因】'))
      const suggestCause = Boolean(stats) && scope === 'session'
        && stats.cost >= COST_LIMIT && stats.folds >= FOLD_LIMIT && !hasCause

      const writeReview = async () => {
        if (!stats || !sessionId) return
        const stamp = new Date().toISOString().slice(0, 10)
        const parts = [`${stats.turns} 轮`, `$${stats.cost.toFixed(2)}`]
        if (stats.folds) parts.push(`折叠 ${stats.folds} 次省 ${fmtNum(stats.chars)} 字符`)
        if (stats.savedTokens) parts.push(`实测估算省 ${fmtNum(stats.savedTokens)} token`)
        if (stats.layers) parts.push(`L1/L2/L3 ${stats.layers.l1?.count || 0}/${stats.layers.l2?.count || 0}/${stats.layers.l3?.count || 0}`)
        if (stats.braking) parts.push('物理刹车已触发')
        if (stats.cacheHit != null) parts.push(`缓存命中 ${Math.round(stats.cacheHit * 100)}%`)
        await write({ op: 'add', scope: 'session', sessionId, color: 'blue', text: `【成本复盘】${parts.join(' · ')}（${stamp}）\n原因：` })
      }

      const writeCause = async () => {
        if (!stats || !sessionId) return
        const stamp = new Date().toISOString().slice(0, 10)
        await write({
          op: 'add', scope: 'session', sessionId, color: 'gray',
          text: `【成本归因】${stamp} ${stats.cost.toFixed(2)} · ${stats.turns} 轮 · 折叠 ${stats.folds} 次省 ${fmtNum(stats.chars)} 字符${stats.savedTokens ? ' · 实测估算省 ' + fmtNum(stats.savedTokens) + ' token' : ''}${stats.braking ? ' · 物理刹车已触发' : ''}（${stamp}）\n建议：拆会话 / 查询只给结论 / 大文件用 offset 读`,
        })
      }

      const q = query.trim().toLowerCase()
      const visible = notes.filter((n) => {
        if (scope === 'wall' ? n.scope !== 'wall' : !(n.scope === 'session' && n.sessionId === sessionId)) return false
        if (trash ? !n.deletedAt : Boolean(n.deletedAt)) return false
        if (q) {
          if (q.startsWith('#')) {
            const tag = q.slice(1)
            if (tag && !(n.tags || []).some((t) => t.toLowerCase().includes(tag))) return false
          } else {
            const inText = String(n.text).toLowerCase().includes(q)
            const inTags = (n.tags || []).some((t) => t.toLowerCase().includes(q))
            if (!inText && !inTags) return false
          }
        }
        return true
      })
      const shown = sortNotes(visible)
      const liveCount = notes.filter((n) => !n.deletedAt && (scope === 'wall' ? n.scope === 'wall' : n.scope === 'session' && n.sessionId === sessionId)).length
      const trashCount = notes.filter((n) => n.deletedAt && (scope === 'wall' ? n.scope === 'wall' : n.scope === 'session' && n.sessionId === sessionId)).length

      const submit = useCallback(async () => {
        const text = draft.replace(/\s+$/, '')
        if (!text.trim()) return
        const ok = await write({ op: 'add', scope, sessionId: scope === 'session' ? sessionId : undefined, text, tags: normTags(draftTags), color })
        if (ok) { setDraft(''); setDraftTags('') }
      }, [draft, draftTags, scope, sessionId, color, write])

      const quote = useCallback((note) => {
        try {
          if (inputActions && typeof inputActions.insertQuote === 'function') {
            if (inputActions.insertQuote(note.text)) return
          }
          if (inputActions && typeof inputActions.setDraft === 'function') inputActions.setDraft(note.text)
        } catch { /* 输入框不可写时静默 */ }
      }, [inputActions])

      const moveNote = useCallback(async (note) => {
        if (note.scope === 'wall') {
          if (!sessionId) return
          await write({ op: 'move', id: note.id, to: 'session', sessionId })
        } else {
          await write({ op: 'move', id: note.id, to: 'wall' })
        }
      }, [sessionId, write])

      const exportMd = () => {
        const label = scope === 'session' ? String(sessionId || '').slice(0, 8) : ''
        download(`memo-${scope}-${new Date().toISOString().slice(0, 10)}.md`, buildMarkdown(scope, visible, label))
      }

      return h('div', { 'data-memo': '' },
        h('div', { 'data-memo-head': '' },
          h('button', { 'data-memo-tab': '', 'data-on': scope === 'wall' ? '' : undefined, onClick: () => { setScope('wall'); setTrash(false) } }, '便签墙'),
          h('button', { 'data-memo-tab': '', 'data-on': scope === 'session' ? '' : undefined, onClick: () => { setScope('session'); setTrash(false) } }, '本会话'),
          h('span', { 'data-memo-count': '' }, trash ? `回收站 ${trashCount}` : `${liveCount} 条`),
          h('button', { 'data-memo-btn': '', title: '导出 Markdown', onClick: exportMd }, '导出'),
          h('button', { 'data-memo-btn': '', 'data-on': trash ? '' : undefined, title: '回收站', onClick: () => setTrash(!trash) }, '回收站'),
          h('input', {
            'data-memo-search': '',
            placeholder: '搜索便签（#标签 或关键词）…',
            value: query,
            onChange: (e) => setQuery(e.target.value),
          }),
        ),
        !trash && h('div', { 'data-memo-new': '' },
          h('textarea', {
            'data-memo-input': '',
            placeholder: scope === 'wall' ? '记一条便签，Ctrl+Enter 保存' : '记一条本会话备忘，Ctrl+Enter 保存',
            value: draft,
            rows: 2,
            onChange: (e) => setDraft(e.target.value),
            onKeyDown: (e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit() }
            },
          }),
          h('input', {
            'data-memo-tagsinput': '',
            placeholder: '标签（逗号分隔，如：工作, 周会）',
            value: draftTags,
            onChange: (e) => setDraftTags(e.target.value),
          }),
          h('div', { 'data-memo-row': '' },
            COLORS.map((c) => h('button', {
              key: c,
              'data-memo-dot': '',
              'data-on': color === c ? '' : undefined,
              title: c,
              style: { background: COLOR_HEX[c] },
              onClick: () => setColor(c),
            })),
            h('span', { style: { flex: 1 } }),
            h('button', { 'data-memo-btn': '', 'data-primary': '', disabled: !draft.trim(), onClick: submit }, '添加')),
        ),
        error ? h('div', { 'data-memo-err': '' }, error) : null,
        h('div', { 'data-memo-list': '' },
          loading ? h('div', { 'data-memo-empty': '' }, '读取中…')
            : !shown.length ? h('div', { 'data-memo-empty': '' }, trash ? '回收站是空的' : q ? '没有匹配的便签' : scope === 'wall' ? '便签墙还是空的，上面写一条' : '这个会话还没有备忘')
            : shown.map((n) => h('div', {
                key: n.id,
                'data-memo-note': '',
                'data-pinned': n.pinned ? '' : undefined,
                'data-done': n.done ? '' : undefined,
                style: { borderLeftColor: COLOR_HEX[n.color] || COLOR_HEX.amber },
              },
                h('div', { 'data-memo-main': '' },
                  editing === n.id
                    ? h(NoteEditor, {
                        note: n,
                        onSave: async (text, tags) => { setEditing(''); await write({ op: 'update', id: n.id, text, tags }) },
                        onCancel: () => setEditing(''),
                      })
                    : h(React.Fragment, null,
                        h('div', {
                          'data-memo-text': '',
                          'data-memo-clamp': n.done && !openIds[n.id] && (n.text.length > 80 || n.text.includes('\n')) ? '' : undefined,
                          title: n.done ? '点击展开/收起' : '点击编辑',
                          onClick: () => {
                            if (trash) return
                            if (n.done) { if (n.text.length > 80 || n.text.includes('\n')) toggleOpen(n.id) }
                            else setEditing(n.id)
                          },
                        }, n.text),
                        n.done && (n.text.length > 80 || n.text.includes('\n'))
                          ? h('button', {
                              'data-memo-more': '',
                              onClick: (e) => { e.stopPropagation(); toggleOpen(n.id) },
                            }, openIds[n.id] ? '收起' : '展开')
                          : null,
                        (n.tags || []).length ? h('div', { 'data-memo-tags': '' },
                          (n.tags || []).map((t) => h('button', {
                            key: t,
                            'data-memo-tag': '',
                            title: '按此标签筛选',
                            onClick: (e) => { e.stopPropagation(); setQuery('#' + t) },
                          }, '#' + t))) : null,
                        h('div', { 'data-memo-acts': '' },
                          trash
                            ? h(React.Fragment, null,
                                h('button', { 'data-memo-ico': '', title: '恢复', onClick: () => write({ op: 'restore', id: n.id }) }, '↩'),
                                h('button', { 'data-memo-ico': '', title: '永久删除', onClick: () => write({ op: 'purge', id: n.id }) }, '✕'))
                            : h(React.Fragment, null,
                                h('button', { 'data-memo-ico': '', title: '编辑', onClick: () => setEditing(n.id) }, '✎'),
                                h('button', { 'data-memo-ico': '', 'data-on': n.pinned ? '' : undefined, title: n.pinned ? '取消置顶' : '置顶', onClick: () => write({ op: 'update', id: n.id, pinned: !n.pinned }) }, '📌'),
                                h('button', { 'data-memo-ico': '', 'data-on': n.done ? '' : undefined, title: n.done ? '取消完成' : '标记完成', onClick: () => write({ op: 'update', id: n.id, done: !n.done }) }, '✓'),
                                h('button', {
                                  'data-memo-ico': '',
                                  'data-memo-move': '',
                                  title: n.scope === 'wall' ? (sessionId ? '移到本会话便签' : '移到本会话便签（当前没有在屏会话）') : '移到便签墙',
                                  disabled: n.scope === 'wall' && !sessionId,
                                  onClick: () => { void moveNote(n) },
                                }, '⇄'),
                                h('button', { 'data-memo-ico': '', title: '引用到输入框', onClick: () => quote(n) }, '❞'),
                                h('button', { 'data-memo-ico': '', title: '移入回收站', onClick: () => write({ op: 'remove', id: n.id }) }, '🗑')),
                        ),
                      ),
                ))
          ),
          trash && trashCount ? h('button', { 'data-memo-btn': '', style: { alignSelf: 'center' }, onClick: () => write({ op: 'emptyTrash' }) }, '清空回收站') : null,
        ),
        scope === 'session' && stats
          ? h('div', { 'data-memo-stats': '' },
              h('span', null, `${stats.turns} 轮 · $${stats.cost.toFixed(2)}`),
              stats.folds ? h('span', null, `折叠 ${stats.folds} 次 · 省 ${fmtNum(stats.chars)} 字符`) : null,
              stats.savedTokens ? h('span', null, `实测估算省 ${fmtNum(stats.savedTokens)} token`) : null,
              stats.layers ? h('span', null, `L1/L2/L3 ${stats.layers.l1?.count || 0}/${stats.layers.l2?.count || 0}/${stats.layers.l3?.count || 0}`) : null,
              stats.braking ? h('span', null, '物理刹车已触发') : null,
              stats.cacheHit != null ? h('span', null, `命中 ${Math.round(stats.cacheHit * 100)}%`) : null,
              suggestCause ? h('span', { 'data-memo-warn': '' }, '贵在输出体积') : null,
              h('button', {
                'data-memo-mini': '',
                title: suggestCause ? '写一条成本归因便签' : '把这组数字写成一条复盘便签',
                onClick: suggestCause ? writeCause : writeReview,
              }, suggestCause ? '归因' : '复盘'))
          : null,
        h('div', { 'data-memo-hint': '' }, '点击正文可改字，⇄ 把便签在便签墙与本会话之间移动，❞ 把这条引用进输入框，Ctrl+Enter 发送。'))
    }

    // ---- 输入框关键词命中提示：挂在官方 conversation.composer.dock 子槽里 ----
    function DockHint(props) {
      const [notes, setNotes] = useState([])
      const input = props && typeof props.useInput === 'function' ? props.useInput((s) => s) : null
      const draft = input && typeof input.draft === 'string' ? input.draft : ''
      useEffect(() => {
        let alive = true
        const load = async () => {
          try {
            const res = await fetch('/memo/api', { credentials: 'same-origin' })
            const json = await res.json().catch(() => null)
            if (alive && json && json.ok) setNotes(json.notes || [])
          } catch { /* 网络失败时下个轮询再试 */ }
        }
        load()
        const timer = setInterval(load, 4000)
        return () => { alive = false; clearInterval(timer) }
      }, [])
      const hits = draft.trim() ? matchNotes(draft, notes, props.sessionId) : []
      if (!hits.length) return null
      const first = hits[0]
      const label = first.tags && first.tags.length ? '#' + first.tags[0] : String(first.text).replace(/\s+/g, ' ').slice(0, 10)
      const tip = hits.map((n) => '· [' + (n.scope === 'session' ? '本会话' : '便签墙') + '] ' + String(n.text).replace(/\s+/g, ' ').slice(0, 80) + (n.tags && n.tags.length ? ' #' + n.tags.join(' #') : '')).join('\n')
      return h('button', {
        type: 'button',
        'data-memo-hit': '',
        title: tip,
        onClick: () => {
          if (typeof props.onOpen === 'function') props.onOpen(hits.some((n) => n.scope === 'session') ? 'session' : 'wall')
        },
      }, `便签 ${hits.length}`)
    }


    return {
      inject: ['slots', 'sidebarRightTabs', 'sidebarRight'],
      apply(ctx) {
        const style = document.createElement('style')
        style.setAttribute('data-plugin-css', 'dsh-memo')
        style.textContent = CSS
        document.head.appendChild(style)
        try { ctx.effect(() => () => style.remove(), 'dsh-memo: 样式') } catch { /* ignore */ }

        const slots = (typeof ctx.get === 'function' ? ctx.get('slots') : undefined) || ctx.slots
        if (!slots) return
        console.log('[dsh-memo] slots ready', Boolean(slots))

        const tabs = ctx.sidebarRightTabs
        const right = ctx.sidebarRight
        const openTab = (scope) => {
          if (scope === 'wall' || scope === 'session') requestMemoScope(scope)
          try {
            const service = ctx.sidebarRight
            if (service && typeof service.openTab === 'function') service.openTab('dsh-memo')
          } catch { /* 没有在屏会话时忽略 */ }
        }

        if (tabs && typeof tabs.register === 'function') {
          try {
            ctx.effect(() => tabs.register({
              id: 'dsh-memo',
              kind: 'dsh-memo',
              title: () => '便签',
              guide: [{ id: 'dsh-memo', order: 320, title: () => '便签', description: () => '便签墙与会话备忘' }],
            }), 'dsh-memo: 标签类型')
          } catch (error) { console.warn('dsh-memo: 标签类型注册失败', error) }
        }

        try {
          ctx.effect(() => slots.inject('sidebar.right.pane.tab', () => slots.register({
            name: 'sidebar.right.pane.tab',
            key: 'dsh-memo',
          }, (props) => h(MemoView, { ...props, initialScope: 'wall' }))), 'dsh-memo: 标签页')
        } catch (error) { console.warn('dsh-memo: 标签页注册失败', error) }

        const HeaderButton = () => h('button', {
          'data-memo-head-btn': '',
          type: 'button',
          title: '便签（便签墙 / 本会话）',
          'aria-label': '便签',
          style: {
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 26, height: 26, borderRadius: 7, border: '1px solid transparent',
            background: 'transparent', color: 'var(--dsw-alias-label-secondary)', cursor: 'pointer',
          },
          onClick: () => openTab(),
        }, h(Icon))

        try {
          ctx.effect(() => slots.inject('conversation.session.header.utilities', () => slots.register({
            name: 'conversation.session.header.utilities', id: 'dsh-memo', order: 60, label: '便签',
          }, HeaderButton)), 'dsh-memo: 头部按钮')
        } catch (error) { console.warn('dsh-memo: 头部按钮注册失败', error) }

        // 输入框（composer）内的关键词命中提示条
        try {
          ctx.effect(() => slots.inject('conversation.composer.dock', () => slots.register({
            name: 'conversation.composer.dock',
            id: 'dsh-memo-hit',
            order: 40,
          }, (props) => h(DockHint, { ...props, onOpen: openTab }))), 'dsh-memo: 输入框关键词提示')
        } catch (error) { console.warn('dsh-memo: 输入框提示注册失败', error) }

        if (!tabs) console.warn('dsh-memo: 右侧栏标签服务不可用，标签页不会出现')
        if (!right) console.warn('dsh-memo: 右侧栏导航服务不可用')
      },
    }
  },
})
