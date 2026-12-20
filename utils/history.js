/**
 * 最近生成历史（仅保存在本机）
 * 只记录生成条件与文案结果，不保存个性化输入原文（共同经历、必含内容等）。
 */

const KEY = 'blessing_history_v2'
const MAX = 30
const MAX_ITEMS = 4

function read() {
  try {
    const data = wx.getStorageSync(KEY)
    return Array.isArray(data) ? data : []
  } catch (e) {
    return []
  }
}

function write(items) {
  try {
    wx.setStorageSync(KEY, items.slice(0, MAX))
  } catch (e) {}
}

function cleanForm(form) {
  const f = form || {}
  return {
    target: f.target || 'friend',
    scene: f.scene || 'birthday',
    style: f.style || 'warm',
    length: f.length || 'medium',
    mode: f.mode === 'personal' ? 'personal' : 'simple'
  }
}

function list() {
  return read()
}

function get(id) {
  const items = read()
  for (let i = 0; i < items.length; i++) {
    if (items[i].id === id) return items[i]
  }
  return null
}

function add(entry) {
  const source = entry || {}
  const results = (Array.isArray(source.list) ? source.list : []).slice(0, MAX_ITEMS).map(function (item) {
    return {
      title: item.title || '',
      text: item.text || '',
      styleLabel: item.styleLabel || '',
      score: Number(item.score) || 0,
      reason: item.reason || '',
      recommended: item.recommended === true
    }
  }).filter(function (item) { return item.text })
  if (!results.length) return null
  const record = {
    id: 'h_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    createdAt: Date.now(),
    summary: source.summary || '',
    source: source.source || '',
    durationMs: Number(source.durationMs) || 0,
    form: cleanForm(source.form),
    list: results
  }
  const items = read()
  items.unshift(record)
  write(items)
  return record
}

function remove(id) {
  write(read().filter(function (item) { return item.id !== id }))
}

function clear() {
  write([])
}

module.exports = {
  list: list,
  get: get,
  add: add,
  remove: remove,
  clear: clear,
  MAX: MAX
}
