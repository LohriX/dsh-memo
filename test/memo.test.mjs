import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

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
