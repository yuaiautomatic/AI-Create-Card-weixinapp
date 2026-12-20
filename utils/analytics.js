const METRICS_KEY = 'blessing_generation_metrics_v2'
const PROFILE_KEY = 'blessing_preference_profile_v2'
const CONSENT_KEY = 'blessing_behavior_consent_v2'

function read(key, fallback) {
  try {
    const value = wx.getStorageSync(key)
    return value || fallback
  } catch (e) { return fallback }
}

function write(key, value) {
  try { wx.setStorageSync(key, value) } catch (e) {}
}

function emptyMetrics() {
  return {
    generationCount: 0, modelAttempts: 0, modelFailures: 0, localFallbacks: 0,
    regenerateCount: 0, totalDurationMs: 0, copyCount: 0, favoriteCount: 0, rewriteCount: 0, skipCount: 0,
    sources: { model: 0, mixed: 0, local: 0 }, rejectReasons: {}, daily: {}
  }
}

function normalizeMetrics(raw) {
  const m = Object.assign(emptyMetrics(), raw || {})
  m.sources = Object.assign({ model: 0, mixed: 0, local: 0 }, m.sources || {})
  m.rejectReasons = Object.assign({}, m.rejectReasons || {})
  m.daily = Object.assign({}, m.daily || {})
  return m
}

function getMetrics() {
  return normalizeMetrics(read(METRICS_KEY, {}))
}

function dayKey(date) {
  return (date.getMonth() + 1) + '-' + date.getDate()
}

function dayLabel(date) {
  return (date.getMonth() + 1) + '/' + date.getDate()
}

function lastDays(count) {
  const result = []
  const now = new Date()
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    result.push(d)
  }
  return result
}

function getSummary() {
  const m = getMetrics()
  const sourceTotal = m.sources.model + m.sources.mixed + m.sources.local
  const percentOf = function (value, total) { return total ? Math.round(value * 100 / total) : 0 }

  const sources = [
    { key: 'model', label: 'AI 模型', count: m.sources.model, percent: percentOf(m.sources.model, sourceTotal) },
    { key: 'mixed', label: 'AI + 本地补充', count: m.sources.mixed, percent: percentOf(m.sources.mixed, sourceTotal) },
    { key: 'local', label: '本地语料', count: m.sources.local, percent: percentOf(m.sources.local, sourceTotal) }
  ]

  const rejectList = Object.keys(m.rejectReasons).map(function (key) {
    return { label: key, count: m.rejectReasons[key] }
  }).filter(function (item) { return item.count > 0 }).sort(function (a, b) { return b.count - a.count })
  const rejectMax = rejectList.length ? rejectList[0].count : 0
  const rejects = rejectList.slice(0, 5).map(function (item) {
    return { label: item.label, count: item.count, width: Math.max(8, percentOf(item.count, rejectMax)) }
  })

  const days = lastDays(7)
  const counts = days.map(function (d) { return m.daily[dayKey(d)] || 0 })
  const maxDay = Math.max.apply(null, counts.concat([1]))
  const trend = days.map(function (d, index) {
    const count = counts[index]
    return {
      key: dayKey(d),
      label: index === days.length - 1 ? '今天' : dayLabel(d),
      count: count,
      height: count ? Math.max(10, Math.round(count * 100 / maxDay)) : 4,
      isToday: index === days.length - 1
    }
  })

  return {
    generationCount: m.generationCount,
    failureRate: m.modelAttempts ? Math.round(m.modelFailures * 100 / m.modelAttempts) + '%' : '暂无',
    regenerateRate: m.generationCount ? Math.round(m.regenerateCount * 100 / m.generationCount) + '%' : '0%',
    avgDuration: m.generationCount ? (m.totalDurationMs / m.generationCount / 1000).toFixed(1) + ' 秒' : '暂无',
    fallbackCount: m.localFallbacks,
    behaviorEnabled: isBehaviorEnabled(),
    sourceTotal: sourceTotal,
    sources: sources,
    rejects: rejects,
    rejectTotal: rejectList.reduce(function (sum, item) { return sum + item.count }, 0),
    trend: trend,
    copyCount: m.copyCount,
    favoriteCount: m.favoriteCount,
    rewriteCount: m.rewriteCount,
    skipCount: m.skipCount
  }
}

function recordGeneration(event) {
  const m = getMetrics()
  const e = event || {}
  m.generationCount += 1
  m.totalDurationMs += Math.max(0, Number(e.durationMs) || 0)
  if (e.regenerate) m.regenerateCount += 1
  if (e.modelAttempted) m.modelAttempts += 1
  if (e.modelAttempted && !e.modelSucceeded) m.modelFailures += 1
  if (e.fallback) m.localFallbacks += 1
  if (e.source && m.sources[e.source] !== undefined) m.sources[e.source] += 1
  const reasons = e.rejectReasons || {}
  Object.keys(reasons).forEach(function (key) {
    const count = Number(reasons[key]) || 0
    if (count > 0) m.rejectReasons[key] = (m.rejectReasons[key] || 0) + count
  })
  const key = dayKey(new Date())
  m.daily[key] = (m.daily[key] || 0) + 1
  write(METRICS_KEY, m)
}

function isBehaviorEnabled() {
  return read(CONSENT_KEY, false) === true
}

function setBehaviorEnabled(enabled) {
  write(CONSENT_KEY, enabled === true)
  if (!enabled) write(PROFILE_KEY, {})
}

function getProfile() {
  return isBehaviorEnabled() ? read(PROFILE_KEY, {}) : {}
}

function bump(group, key, amount) {
  if (!key) return
  if (!group[key]) group[key] = 0
  group[key] = Math.max(-5, Math.min(20, group[key] + amount))
}

function track(type, context) {
  const m = getMetrics()
  const field = { copy: 'copyCount', favorite: 'favoriteCount', rewrite: 'rewriteCount', skip: 'skipCount' }[type]
  if (field) {
    m[field] += 1
    write(METRICS_KEY, m)
  }
  if (!isBehaviorEnabled()) return
  const profile = read(PROFILE_KEY, {})
  ;['targets', 'scenes', 'styles'].forEach(function (key) { if (!profile[key]) profile[key] = {} })
  const amount = type === 'favorite' ? 2 : type === 'skip' ? -1 : 1
  if (context) {
    bump(profile.targets, context.target, amount)
    bump(profile.scenes, context.scene, amount)
    bump(profile.styles, context.style, amount)
  }
  write(PROFILE_KEY, profile)
}

function clearAll() {
  write(METRICS_KEY, emptyMetrics())
  write(PROFILE_KEY, {})
  write(CONSENT_KEY, false)
}

module.exports = {
  getSummary: getSummary,
  getMetrics: getMetrics,
  getProfile: getProfile,
  recordGeneration: recordGeneration,
  isBehaviorEnabled: isBehaviorEnabled,
  setBehaviorEnabled: setBehaviorEnabled,
  track: track,
  clearAll: clearAll
}
