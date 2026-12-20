const options = require('../../utils/options')
const ai = require('../../utils/ai')
const store = require('../../utils/store')
const analytics = require('../../utils/analytics')
const history = require('../../utils/history')
const { cloud } = require('../../utils/cloud')

const COUNT = 4
const PERSONAL_FIELDS = ['recipientName', 'signature', 'memory', 'mustInclude', 'avoid']
const REWRITE_DIRECTIONS = [
  { key: 'shorter', label: '更简短', desc: '压缩篇幅，保留核心祝福', instruction: '压缩篇幅，保留核心祝福' },
  { key: 'formal', label: '更正式', desc: '措辞更正式得体', instruction: '调整得更正式得体' },
  { key: 'humor', label: '更俏皮', desc: '轻松幽默但不过火', instruction: '调整得轻松俏皮，但不过分玩梗' },
  { key: 'detail', label: '增加细节', desc: '带入个性化素材', instruction: '增加已有个性化素材中的具体细节，不得编造' },
  { key: 'address', label: '加上称呼', desc: '开头加称呼、结尾加署名', instruction: '在正文开头自然加上对对方的称呼，必要时在结尾加上署名' },
  { key: 'restrained', label: '更克制', desc: '减少夸张和堆砌', instruction: '语气更克制内敛，减少夸张和堆砌的形容词' },
  { key: 'warm', label: '更热烈', desc: '情感更浓仍保持得体', instruction: '语气更热烈真挚，增强情感浓度但保持得体' },
  { key: 'reply', label: '回复口吻', desc: '改成收到祝福后的回复', instruction: '改写成收到祝福后的回复口吻，表达感谢与回祝，不要重复原句' }
]

function pickValid(list, value) {
  for (let i = 0; i < list.length; i++) {
    if (list[i].value === value) return value
  }
  return ''
}

function pad(n) { return n < 10 ? '0' + n : '' + n }

function formatTime(ts) {
  const d = new Date(ts)
  return pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
}

Page({
  data: {
    targets: options.TARGETS,
    scenes: options.SCENES,
    styles: options.STYLES,
    lengths: options.LENGTHS,
    relations: options.RELATIONS,
    intents: options.INTENTS,
    mode: 'simple',
    form: {
      target: 'friend',
      scene: 'birthday',
      style: 'warm',
      length: 'medium',
      personal: {
        recipientName: '', signature: '', relation: 'ordinary', intent: 'blessing',
        memory: '', mustInclude: '', avoid: '', useEmoji: false, rhyme: false, publicSafe: true
      }
    },
    summary: '', loading: false, stageText: '', results: [], hasGenerated: false,
    skeletonRows: [1, 2, 3, 4], resultMeta: null, sourceText: '',
    signedIn: false, loggingIn: false, loginError: '',
    showStats: false, stats: analytics.getSummary(), behaviorEnabled: analytics.isBehaviorEnabled(),
    prefillTip: '',
    history: [], showHistory: false,
    rewriteOpen: false, rewriteIndex: -1, rewriteDirections: REWRITE_DIRECTIONS
  },

  onLoad: function (opts) {
    this.requestSerial = 0
    const q = opts || {}
    const patch = {}
    const target = pickValid(options.TARGETS, q.target)
    const scene = pickValid(options.SCENES, q.scene)
    const style = pickValid(options.STYLES, q.style)
    const length = pickValid(options.LENGTHS, q.length)
    if (target) patch['form.target'] = target
    if (scene) patch['form.scene'] = scene
    if (style) patch['form.style'] = style
    if (length) patch['form.length'] = length
    if (Object.keys(patch).length) patch.prefillTip = '已按分享链接预填条件，点击下方按钮即可生成'
    if (Object.keys(patch).length) this.setData(patch)
    this.updateSummary()
    this.refreshHistory()
  },

  onShow: function () {
    this.restoreSession()
    this.refreshStats()
    this.refreshHistory()
    if (this.data.results.length) {
      const results = this.data.results.map(function (item) {
        return Object.assign({}, item, { favorited: store.has(item.text) })
      })
      this.setData({ results: results })
    }
    this.consumePendingReuse()
  },

  consumePendingReuse: function () {
    let pending = null
    try {
      pending = wx.getStorageSync('blessing_reuse_v2')
      if (pending) wx.removeStorageSync('blessing_reuse_v2')
    } catch (e) { pending = null }
    if (!pending || !pending.form) return
    const that = this
    const patch = this.conditionPatch(pending.form, pending.form.mode === 'personal' ? 'personal' : 'simple')
    if (!Object.keys(patch).length) return
    patch.prefillTip = pending.autoGenerate ? '' : '已按分享条件预填，可直接生成'
    this.setData(patch, function () {
      that.updateSummary()
      if (pending.autoGenerate) that.runGenerate(that.buildParams([], false))
    })
  },

  conditionPatch: function (source, mode) {
    const patch = {}
    const map = { target: options.TARGETS, scene: options.SCENES, style: options.STYLES, length: options.LENGTHS }
    Object.keys(map).forEach(function (key) {
      const value = pickValid(map[key], source && source[key])
      if (value) patch['form.' + key] = value
    })
    if (mode === 'simple' || mode === 'personal') patch.mode = mode
    return patch
  },

  restoreSession: async function () {
    try {
      const result = await getApp().ensureSession()
      this.setData({ signedIn: !!(result && result.data), loginError: result && result.error ? '登录状态暂未恢复' : '' })
    } catch (e) {
      this.setData({ signedIn: false })
    }
  },

  onModeTap: function (e) {
    this.setData({ mode: e.currentTarget.dataset.mode })
    this.updateSummary()
  },

  onTargetChange: function (e) { this.setData({ 'form.target': e.detail.value }); this.updateSummary() },
  onSceneChange: function (e) { this.setData({ 'form.scene': e.detail.value }); this.updateSummary() },
  onStyleChange: function (e) { this.setData({ 'form.style': e.detail.value }); this.updateSummary() },
  onLengthChange: function (e) { this.setData({ 'form.length': e.detail.value }); this.updateSummary() },
  onRelationChange: function (e) { this.setData({ 'form.personal.relation': e.detail.value }) },
  onIntentChange: function (e) { this.setData({ 'form.personal.intent': e.detail.value }) },

  onPersonalInput: function (e) {
    const field = e.currentTarget.dataset.field
    if (PERSONAL_FIELDS.indexOf(field) < 0) return
    this.setData({ ['form.personal.' + field]: e.detail.value })
  },

  onPersonalSwitch: function (e) {
    const field = e.currentTarget.dataset.field
    if (['useEmoji', 'rhyme', 'publicSafe'].indexOf(field) < 0) return
    this.setData({ ['form.personal.' + field]: e.detail.value })
  },

  updateSummary: function () {
    const f = this.data.form
    let summary = '为「' + options.labelOf(options.TARGETS, f.target) + '」写' +
      options.labelOf(options.SCENES, f.scene) + '祝福 · ' +
      options.labelOf(options.STYLES, f.style) + ' · ' + options.labelOf(options.LENGTHS, f.length)
    if (this.data.mode === 'personal') summary += ' · 个性化'
    this.setData({ summary: summary })
  },

  buildParams: function (exclude, regenerate) {
    const form = this.data.form
    return {
      target: form.target, scene: form.scene, style: form.style, length: form.length,
      count: COUNT, exclude: exclude || [], regenerate: regenerate === true,
      personal: this.data.mode === 'personal' ? form.personal : {}
    }
  },

  onGenerate: function () { if (!this.data.loading) this.runGenerate(this.buildParams([], false)) },

  onRegenerate: function () {
    if (this.data.loading) return
    const context = this.data.form
    this.data.results.forEach(function () { analytics.track('skip', context) })
    const exclude = this.data.results.map(function (item) { return item.text })
    this.runGenerate(this.buildParams(exclude, true))
  },

  runGenerate: async function (params) {
    const serial = ++this.requestSerial
    const that = this
    params.onStage = function (text) { if (serial === that.requestSerial) that.setData({ stageText: text }) }
    this.setData({ loading: true, stageText: '正在校验参数', resultMeta: null })
    try {
      const res = await ai.generate(params)
      if (serial !== this.requestSerial) return
      const list = (res.data && res.data.list) || []
      const meta = res.data.meta || {}
      const stamp = Date.now()
      const results = list.map(function (item, index) {
        return {
          id: 'r_' + stamp + '_' + index,
          title: item.title || (index === 0 ? '推荐版本' : '祝福版本 ' + (index + 1)),
          text: item.text,
          styleLabel: item.styleLabel || options.labelOf(options.STYLES, params.style),
          score: item.score || 0,
          reason: item.reason || '对象与场景匹配',
          recommended: index === 0,
          lengthLabel: item.text.length + ' 字',
          favorited: store.has(item.text)
        }
      })
      const sourceText = { model: 'AI 模型生成', mixed: 'AI + 本地补充', local: '本地语料生成' }[meta.source] || '生成完成'
      const badge = sourceText + ' · ' + (meta.durationMs / 1000).toFixed(1) + ' 秒'
      this.setData({
        results: results, hasGenerated: true, loading: false, stageText: '', resultMeta: meta,
        sourceText: badge,
        signedIn: this.data.signedIn || !meta.authRequired,
        prefillTip: ''
      })
      if (results.length) {
        history.add({
          summary: this.data.summary,
          source: badge,
          durationMs: meta.durationMs,
          form: { target: params.target, scene: params.scene, style: params.style, length: params.length, mode: this.data.mode },
          list: results
        })
        this.refreshHistory()
      }
      if (!results.length) wx.showToast({ title: '未筛出合适结果，请换一批', icon: 'none' })
    } catch (error) {
      if (serial !== this.requestSerial) return
      this.setData({ loading: false, stageText: '' })
      wx.showToast({ title: error.message || '生成失败，请稍后重试', icon: 'none', duration: 2500 })
    }
    this.refreshStats()
  },

  onCancel: function () {
    ai.cancel()
    this.setData({ stageText: '正在取消模型请求并切换本地生成' })
  },

  onCopy: function (e) {
    const index = e.currentTarget.dataset.index
    const item = this.data.results[index]
    if (!item) return
    wx.setClipboardData({ data: item.text })
    analytics.track('copy', this.data.form)
  },

  onFavorite: function (e) {
    const index = e.currentTarget.dataset.index
    const item = this.data.results[index]
    if (!item) return
    const form = this.data.form
    if (item.favorited) {
      store.removeByText(item.text)
      this.setData({ ['results[' + index + '].favorited']: false })
      wx.showToast({ title: '已取消收藏', icon: 'none' })
    } else {
      store.add({
        text: item.text,
        targetLabel: options.labelOf(options.TARGETS, form.target),
        sceneLabel: options.labelOf(options.SCENES, form.scene),
        styleLabel: options.labelOf(options.STYLES, form.style),
        target: form.target,
        scene: form.scene,
        style: form.style,
        recipientName: form.personal.recipientName,
        signature: form.personal.signature,
        mode: this.data.mode
      })
      this.setData({ ['results[' + index + '].favorited']: true })
      analytics.track('favorite', form)
      wx.showToast({ title: '已加入收藏', icon: 'none' })
    }
    this.refreshStats()
  },

  onRewrite: function (e) {
    const index = Number(e.currentTarget.dataset.index)
    if (!this.data.results[index] || this.data.loading) return
    this.setData({ rewriteOpen: true, rewriteIndex: index })
  },

  onRewriteClose: function () {
    this.setData({ rewriteOpen: false, rewriteIndex: -1 })
  },

  onRewritePick: function (e) {
    const direction = REWRITE_DIRECTIONS[Number(e.currentTarget.dataset.index)]
    const index = this.data.rewriteIndex
    const item = this.data.results[index]
    if (!direction || !item || this.data.loading) return
    const params = this.buildParams([], false)
    params.count = 1
    params.rewrite = { text: item.text, instruction: direction.instruction }
    this.setData({ rewriteOpen: false, rewriteIndex: -1 })
    this.runRewrite(index, params)
  },

  runRewrite: async function (index, params) {
    const that = this
    this.setData({ loading: true, stageText: '正在改写第 ' + (index + 1) + ' 条' })
    params.onStage = function (text) { that.setData({ stageText: text }) }
    try {
      const res = await ai.generate(params)
      const item = res.data.list[0]
      if (!item) throw new Error('改写结果未通过检查，请重试')
      const old = this.data.results[index]
      this.setData({
        ['results[' + index + ']']: Object.assign({}, old, {
          title: item.title || '改写版本', text: item.text, score: item.score,
          reason: item.reason, styleLabel: item.styleLabel,
          lengthLabel: item.text.length + ' 字', favorited: store.has(item.text)
        }),
        loading: false, stageText: ''
      })
      analytics.track('rewrite', this.data.form)
    } catch (error) {
      this.setData({ loading: false, stageText: '' })
      wx.showToast({ title: error.message || '改写失败', icon: 'none' })
    }
    this.refreshStats()
  },

  onCard: function (e) {
    const index = e.currentTarget.dataset.index
    const item = this.data.results[index]
    if (!item) return
    const form = this.data.form
    wx.setStorageSync('card_draft', {
      text: item.text,
      targetLabel: options.labelOf(options.TARGETS, form.target),
      sceneLabel: options.labelOf(options.SCENES, form.scene),
      styleLabel: options.labelOf(options.STYLES, form.style),
      recipientName: form.personal.recipientName,
      signature: form.personal.signature,
      target: form.target,
      scene: form.scene
    })
    wx.navigateTo({ url: '/pages/card/card' })
  },

  refreshHistory: function () {
    const list = history.list().map(function (item) {
      const first = item.list && item.list[0] ? item.list[0].text : ''
      return {
        id: item.id,
        summary: item.summary,
        sourceText: item.source || '本地记录',
        count: item.list ? item.list.length : 0,
        timeText: formatTime(item.createdAt),
        preview: first.length > 42 ? first.slice(0, 42) + '…' : first,
        raw: item
      }
    })
    this.setData({ history: list })
  },

  onToggleHistory: function () {
    this.setData({ showHistory: !this.data.showHistory })
  },

  onHistoryRestore: function (e) {
    const index = Number(e.currentTarget.dataset.index)
    const entry = this.data.history[index]
    if (!entry || !entry.raw) return
    const patch = this.conditionPatch(entry.raw.form, entry.raw.form.mode === 'personal' ? 'personal' : 'simple')
    const that = this
    this.setData(patch, function () {
      that.updateSummary()
      wx.pageScrollTo({ scrollTop: 0, duration: 200 })
      wx.showToast({ title: '已恢复生成条件', icon: 'none' })
    })
  },

  onHistoryReuse: function (e) {
    const index = Number(e.currentTarget.dataset.index)
    const entry = this.data.history[index]
    if (!entry || !entry.raw) return
    const form = entry.raw.form || {}
    const stamp = Date.now()
    const results = (entry.raw.list || []).map(function (item, i) {
      return {
        id: 'h_' + stamp + '_' + i,
        title: item.title || (i === 0 ? '推荐版本' : '祝福版本 ' + (i + 1)),
        text: item.text,
        styleLabel: item.styleLabel || options.labelOf(options.STYLES, form.style),
        score: item.score || 0,
        reason: item.reason || '历史记录',
        recommended: item.recommended === true || i === 0,
        lengthLabel: item.text.length + ' 字',
        favorited: store.has(item.text)
      }
    })
    const patch = this.conditionPatch(form, form.mode === 'personal' ? 'personal' : 'simple')
    const that = this
    this.setData(Object.assign(patch, {
      results: results,
      hasGenerated: true,
      sourceText: entry.sourceText + ' · 历史记录',
      resultMeta: { notice: '来自历史记录，收藏状态已同步', authRequired: false, rejectedCount: 0 },
      prefillTip: ''
    }), function () {
      that.updateSummary()
      wx.showToast({ title: '已载入历史结果', icon: 'none' })
    })
  },

  onHistoryDelete: function (e) {
    const index = Number(e.currentTarget.dataset.index)
    const entry = this.data.history[index]
    if (!entry) return
    history.remove(entry.id)
    this.refreshHistory()
  },

  onHistoryClear: function () {
    const that = this
    wx.showModal({
      title: '清空历史记录',
      content: '将删除本机全部最近生成记录，不影响收藏与贺卡草稿。',
      confirmColor: '#E06C5A',
      success: function (res) {
        if (!res.confirm) return
        history.clear()
        that.setData({ showHistory: false })
        that.refreshHistory()
        wx.showToast({ title: '已清空历史', icon: 'none' })
      }
    })
  },

  onLogin: function () {
    if (this.data.loggingIn || this.data.signedIn) return
    const that = this
    this.setData({ loggingIn: true, loginError: '' })
    wx.login({
      success: async function (res) {
        try {
          const appid = wx.getAccountInfoSync().miniProgram.appId
          const result = await cloud.auth.signInWithWechat(res.code, appid)
          getApp().resetSession()
          that.setData({ loggingIn: false, signedIn: !result.error, loginError: result.error ? '微信登录未完成，可继续使用本地生成' : '' })
          if (!result.error) wx.showToast({ title: '微信登录成功', icon: 'none' })
        } catch (e) {
          console.error('[WorkBuddy Cloud] login failed', JSON.stringify({ stage: 'wechat-login-handler', message: e.message || '微信登录失败' }))
          that.setData({ loggingIn: false, loginError: '微信登录失败，可继续使用本地生成' })
        }
      },
      fail: function () {
        that.setData({ loggingIn: false, loginError: '当前预览环境无法完成微信登录，可继续本地生成' })
      }
    })
  },

  onToggleStats: function () { this.setData({ showStats: !this.data.showStats }); this.refreshStats() },

  onToggleBehavior: function () {
    const that = this
    if (this.data.behaviorEnabled) {
      analytics.setBehaviorEnabled(false)
      this.setData({ behaviorEnabled: false }); this.refreshStats()
      return
    }
    wx.showModal({
      title: '开启本地偏好学习',
      content: '仅在本机记录复制、收藏、改写和跳过所对应的对象、场景及风格，用于推荐排序；不保存文案原文，不上传行为记录。可随时关闭并清除。',
      confirmText: '同意并开启',
      success: function (res) {
        if (res.confirm) {
          analytics.setBehaviorEnabled(true)
          that.setData({ behaviorEnabled: true }); that.refreshStats()
        }
      }
    })
  },

  onClearStats: function () {
    const that = this
    wx.showModal({
      title: '清除统计与偏好',
      content: '将删除本机的生成统计和偏好学习记录，不影响已收藏文案与贺卡草稿。',
      confirmColor: '#D9534F',
      success: function (res) {
        if (res.confirm) {
          analytics.clearAll()
          that.setData({ behaviorEnabled: false }); that.refreshStats()
          wx.showToast({ title: '已清除', icon: 'none' })
        }
      }
    })
  },

  refreshStats: function () { this.setData({ stats: analytics.getSummary() }) },
  onGoFavorite: function () { wx.switchTab({ url: '/pages/favorites/favorites' }) },

  noop: function () {},

  onShareAppMessage: function () {
    const f = this.data.form
    const first = this.data.results.length ? this.data.results[0].text : ''
    const title = first
      ? (first.length > 26 ? first.slice(0, 26) + '…' : first)
      : '帮我写一句' + options.labelOf(options.SCENES, f.scene) + '祝福，四类条件直接出 4 条'
    return {
      title: title,
      path: '/pages/index/index?target=' + f.target + '&scene=' + f.scene + '&style=' + f.style + '&length=' + f.length
    }
  },

  onShareTimeline: function () {
    const f = this.data.form
    const first = this.data.results.length ? this.data.results[0].text : ''
    const title = first
      ? (first.length > 26 ? first.slice(0, 26) + '…' : first)
      : 'AI 祝福文案生成器：选四个条件，一次出四条'
    return {
      title: title,
      query: 'target=' + f.target + '&scene=' + f.scene + '&style=' + f.style + '&length=' + f.length
    }
  }
})
