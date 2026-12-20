/**
 * 本地收藏存储（wx.getStorageSync / wx.setStorageSync）
 * 后续要换成云数据库时，只需把这里的实现替换为云函数调用，页面不用改。
 */

const KEY = 'blessing_favorites'
const MAX = 200

function list() {
  try {
    const data = wx.getStorageSync(KEY)
    return Array.isArray(data) ? data : []
  } catch (e) {
    return []
  }
}

function save(items) {
  try {
    wx.setStorageSync(KEY, items.slice(0, MAX))
  } catch (e) {
    // 存储写入失败时静默，页面会有 toast 提示
  }
}

function has(text) {
  const items = list()
  for (let i = 0; i < items.length; i++) {
    if (items[i].text === text) return true
  }
  return false
}

function add(item) {
  const items = list()
  if (has(item.text)) return items

  items.unshift({
    id: 'f_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    text: item.text,
    targetLabel: item.targetLabel || '',
    sceneLabel: item.sceneLabel || '',
    styleLabel: item.styleLabel || '',
    target: item.target || '',
    scene: item.scene || '',
    style: item.style || '',
    recipientName: item.recipientName || '',
    signature: item.signature || '',
    mode: item.mode === 'personal' ? 'personal' : 'simple',
    note: item.note || '',
    createdAt: Date.now()
  })
  save(items)
  return items
}

function update(id, patch) {
  const items = list()
  const allowed = ['text', 'note', 'targetLabel', 'sceneLabel', 'styleLabel', 'target', 'scene', 'style', 'recipientName', 'signature']
  const next = items.map(function (item) {
    if (item.id !== id) return item
    const merged = Object.assign({}, item)
    allowed.forEach(function (key) {
      if (patch && typeof patch[key] === 'string') merged[key] = patch[key]
    })
    merged.updatedAt = Date.now()
    return merged
  })
  save(next)
  return next
}

function removeByText(text) {
  const items = list().filter(function (i) {
    return i.text !== text
  })
  save(items)
  return items
}

function removeById(id) {
  const items = list().filter(function (i) {
    return i.id !== id
  })
  save(items)
  return items
}

function removeMany(ids) {
  const set = {}
  ;(ids || []).forEach(function (id) { set[id] = true })
  const items = list().filter(function (i) { return !set[i.id] })
  save(items)
  return items
}

function clear() {
  save([])
  return []
}

module.exports = {
  list: list,
  has: has,
  add: add,
  update: update,
  removeByText: removeByText,
  removeById: removeById,
  removeMany: removeMany,
  clear: clear
}
