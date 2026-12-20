const THEMES = [
  { value: 'mint', label: '薄荷', colors: ['#F0FBF6', '#BFE9D8'] },
  { value: 'blush', label: '樱粉', colors: ['#FFF7F3', '#F8D6DA'] },
  { value: 'dusk', label: '暮蓝', colors: ['#F4F7FF', '#D2DEF8'] },
  { value: 'sunset', label: '暖阳', colors: ['#FFF9E9', '#F4D49D'] }
]
const FONTS = [
  { value: 'sans', label: '黑体', canvas: 'sans-serif' },
  { value: 'serif', label: '宋体', canvas: 'serif' },
  { value: 'kaiti', label: '楷体', canvas: 'KaiTi, serif' }
]
const TEXTURES = [{ value: 'none', label: '纯净' }, { value: 'dots', label: '波点' }, { value: 'lines', label: '斜纹' }, { value: 'grid', label: '网格' }]
const RATIOS = [{ value: 'share', label: '分享图 3:4' }, { value: 'wallpaper', label: '壁纸 9:16' }]
const COLORS = [{ value: '#233A34', label: '墨色' }, { value: '#725044', label: '暖棕' }, { value: '#344D78', label: '深蓝' }]
const LAYOUTS = [{ value: 'classic', label: '经典' }, { value: 'postcard', label: '明信片' }, { value: 'letter', label: '信纸' }]
const FRAMES = [{ value: 'none', label: '无' }, { value: 'line', label: '细线框' }, { value: 'double', label: '双线框' }, { value: 'dashed', label: '虚线框' }]
const STAMPS = [{ value: 'none', label: '无' }, { value: '福', label: '福' }, { value: '囍', label: '囍' }, { value: '安', label: '安' }, { value: '念', label: '念' }]
const DRAFT_KEY = 'card_editor_draft_v2'
const SLOTS_KEY = 'card_saved_drafts_v2'
const MAX_SLOTS = 6

function find(list, value) { return list.find(function (item) { return item.value === value }) || list[0] }

function pad(n) { return n < 10 ? '0' + n : '' + n }

function stampText(now) {
  return pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes())
}

Page({
  data: {
    text: '', targetLabel: '', sceneLabel: '', styleLabel: '', recipientName: '', signature: '', dateText: '',
    targetValue: '', sceneValue: '', styleValue: '',
    theme: 'mint', fontClass: 'sans', fontSize: 32, textColor: '#233A34', texture: 'none', ratio: 'share',
    layout: 'classic', frame: 'none', stamp: 'none',
    themes: THEMES, fonts: FONTS, fontSizes: [30, 34, 38], textures: TEXTURES, ratios: RATIOS, colors: COLORS,
    layouts: LAYOUTS, frames: FRAMES, stamps: STAMPS,
    overflow: false, charLimit: 190, exporting: false, savedAt: '',
    canvasWidth: 750, canvasHeight: 1000,
    slots: [], currentSlotId: '', showSlots: false
  },

  onLoad: function (options) {
    const opts = options || {}
    if (opts.share === '1') {
      const form = {}
      if (opts.target) form.target = opts.target
      if (opts.scene) form.scene = opts.scene
      if (opts.style) form.style = opts.style
      try { wx.setStorageSync('blessing_reuse_v2', { form: form, autoGenerate: false }) } catch (e) {}
      wx.switchTab({ url: '/pages/index/index' })
      return
    }
    const incoming = wx.getStorageSync('card_draft') || {}
    const saved = wx.getStorageSync(DRAFT_KEY) || {}
    const draft = incoming.text ? Object.assign({}, saved, incoming) : saved
    this.applyDraft(draft)
    this.refreshSlots()
  },

  onUnload: function () { this.saveCurrent(false) },

  sizeForRatio: function (ratio) {
    return { canvasWidth: 750, canvasHeight: ratio === 'wallpaper' ? 1334 : 1000 }
  },

  formatDate: function (date) { return date.getFullYear() + ' 年 ' + (date.getMonth() + 1) + ' 月 ' + date.getDate() + ' 日' },

  applyDraft: function (draft, extra) {
    const d = draft || {}
    const ratio = d.ratio === 'wallpaper' ? 'wallpaper' : 'share'
    const size = this.sizeForRatio(ratio)
    this.setData(Object.assign({
      text: d.text || '愿你所愿皆成，所行皆坦途。',
      targetLabel: d.targetLabel || '', sceneLabel: d.sceneLabel || '', styleLabel: d.styleLabel || '',
      recipientName: d.recipientName || '', signature: d.signature || '',
      dateText: d.dateText || this.formatDate(new Date()),
      targetValue: d.target || '', sceneValue: d.scene || '', styleValue: d.style || '',
      theme: d.theme || 'mint', fontClass: d.fontClass || 'sans',
      fontSize: Number(d.fontSize) || 32, textColor: d.textColor || '#233A34',
      texture: d.texture || 'none', ratio: ratio,
      layout: d.layout || 'classic', frame: d.frame || 'none', stamp: d.stamp || 'none',
      savedAt: d.savedAt || '',
      canvasWidth: size.canvasWidth, canvasHeight: size.canvasHeight
    }, extra || {}))
    this.updateOverflow()
  },

  onFieldInput: function (e) {
    const field = e.currentTarget.dataset.field
    if (['text', 'recipientName', 'signature', 'dateText'].indexOf(field) < 0) return
    this.setData({ [field]: e.detail.value })
    if (field === 'text') this.updateOverflow()
  },

  onOption: function (e) {
    const key = e.currentTarget.dataset.key
    if (['theme', 'fontClass', 'fontSize', 'textColor', 'texture', 'ratio', 'layout', 'frame', 'stamp'].indexOf(key) < 0) return
    let value = e.currentTarget.dataset.value
    if (key === 'fontSize') value = Number(value)
    const patch = { [key]: value }
    if (key === 'ratio') Object.assign(patch, this.sizeForRatio(value))
    this.setData(patch)
    if (key === 'ratio' || key === 'fontSize') this.updateOverflow()
    this.saveCurrent(false)
  },

  updateOverflow: function () {
    const base = this.data.ratio === 'wallpaper' ? 320 : 190
    const limit = Math.floor(base * 34 / this.data.fontSize)
    this.setData({ charLimit: limit, overflow: this.data.text.length > limit })
  },

  draftData: function () {
    return {
      text: this.data.text, targetLabel: this.data.targetLabel, sceneLabel: this.data.sceneLabel, styleLabel: this.data.styleLabel,
      recipientName: this.data.recipientName, signature: this.data.signature, dateText: this.data.dateText,
      target: this.data.targetValue, scene: this.data.sceneValue, style: this.data.styleValue,
      theme: this.data.theme, fontClass: this.data.fontClass, fontSize: this.data.fontSize,
      textColor: this.data.textColor, texture: this.data.texture, ratio: this.data.ratio,
      layout: this.data.layout, frame: this.data.frame, stamp: this.data.stamp,
      savedAt: stampText(new Date())
    }
  },

  saveCurrent: function (notify) {
    const draft = this.draftData()
    try {
      wx.setStorageSync(DRAFT_KEY, draft)
      this.setData({ savedAt: draft.savedAt })
      if (notify !== false) wx.showToast({ title: '草稿已保存到本机', icon: 'none' })
    } catch (e) {
      if (notify !== false) wx.showToast({ title: '草稿保存失败', icon: 'none' })
    }
  },

  readSlots: function () {
    try {
      const data = wx.getStorageSync(SLOTS_KEY)
      return Array.isArray(data) ? data : []
    } catch (e) {
      return []
    }
  },

  writeSlots: function (slots) {
    try { wx.setStorageSync(SLOTS_KEY, slots.slice(0, MAX_SLOTS)) } catch (e) {}
  },

  refreshSlots: function () {
    const currentId = this.data.currentSlotId
    const slots = this.readSlots().map(function (slot) {
      return { id: slot.id, name: slot.name, updatedAt: slot.updatedAt, active: slot.id === currentId }
    })
    this.setData({ slots: slots })
  },

  onToggleSlots: function () {
    this.setData({ showSlots: !this.data.showSlots })
  },

  onSaveDraft: function () {
    const draft = this.draftData()
    this.saveCurrent(false)
    const slots = this.readSlots()
    const name = this.data.recipientName ? '致 ' + this.data.recipientName : (this.data.sceneLabel ? this.data.sceneLabel + '贺卡' : '未命名贺卡')
    const id = this.data.currentSlotId || ('s_' + Date.now())
    const entry = { id: id, name: name, updatedAt: draft.savedAt, state: draft }
    const index = slots.findIndex(function (slot) { return slot.id === id })
    if (index > -1) slots[index] = entry
    else slots.unshift(entry)
    if (slots.length > MAX_SLOTS) {
      wx.showToast({ title: '草稿箱最多保留 ' + MAX_SLOTS + ' 份，请先删除旧草稿', icon: 'none', duration: 2200 })
      return
    }
    this.writeSlots(slots)
    this.setData({ currentSlotId: id })
    this.refreshSlots()
    wx.showToast({ title: '已保存到草稿箱', icon: 'none' })
  },

  onLoadSlot: function (e) {
    const index = Number(e.currentTarget.dataset.index)
    const slots = this.readSlots()
    const slot = slots[index]
    if (!slot) return
    this.setData({ currentSlotId: slot.id })
    this.applyDraft(slot.state)
    this.saveCurrent(false)
    wx.pageScrollTo({ scrollTop: 0, duration: 200 })
    wx.showToast({ title: '已载入「' + slot.name + '」', icon: 'none' })
  },

  onDeleteSlot: function (e) {
    const index = Number(e.currentTarget.dataset.index)
    const that = this
    const slots = this.readSlots()
    const slot = slots[index]
    if (!slot) return
    wx.showModal({
      title: '删除草稿',
      content: '将删除草稿「' + slot.name + '」，且无法恢复。',
      confirmColor: '#E06C5A',
      success: function (res) {
        if (!res.confirm) return
        slots.splice(index, 1)
        that.writeSlots(slots)
        if (that.data.currentSlotId === slot.id) that.setData({ currentSlotId: '' })
        that.refreshSlots()
        wx.showToast({ title: '已删除草稿', icon: 'none' })
      }
    })
  },

  onNewDraft: function () {
    this.setData({ currentSlotId: '', showSlots: false })
    this.applyDraft({ savedAt: '' })
    this.saveCurrent(false)
    wx.pageScrollTo({ scrollTop: 0, duration: 200 })
    wx.showToast({ title: '已新建空白草稿', icon: 'none' })
  },

  onCopy: function () { wx.setClipboardData({ data: this.data.text }) },

  roundedRect: function (ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r)
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r)
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath()
  },

  drawWrapped: function (ctx, text, x, y, maxWidth, lineHeight, maxY) {
    let line = ''
    for (let i = 0; i < text.length; i++) {
      const char = text[i]
      if (char === '\n' || (line && ctx.measureText(line + char).width > maxWidth)) {
        if (y + lineHeight > maxY) throw new Error('文字超出当前卡面，请缩短正文或改用壁纸尺寸')
        ctx.fillText(line, x, y); y += lineHeight; line = char === '\n' ? '' : char
      } else line += char
    }
    if (line) {
      if (y + lineHeight > maxY) throw new Error('文字超出当前卡面，请缩短正文或改用壁纸尺寸')
      ctx.fillText(line, x, y); y += lineHeight
    }
    return y
  },

  drawStamp: function (ctx, char, cx, cy, size) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(-8 * Math.PI / 180)
    ctx.strokeStyle = '#C75B4F'
    ctx.fillStyle = '#C75B4F'
    ctx.lineWidth = 4
    ctx.beginPath(); this.roundedRect(ctx, -size / 2, -size / 2, size, size, 12); ctx.stroke()
    ctx.font = 'bold ' + Math.round(size * 0.56) + 'px serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(char, 0, 4)
    ctx.restore()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
  },

  drawCard: function (ctx, width, height) {
    const d = this.data
    const layout = d.layout || 'classic'
    const theme = find(THEMES, d.theme)
    const gradient = ctx.createLinearGradient(0, 0, width, height)
    gradient.addColorStop(0, theme.colors[0]); gradient.addColorStop(1, theme.colors[1])
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height)
    ctx.save(); ctx.globalAlpha = .24; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2
    if (d.texture === 'dots' || d.texture === 'grid') {
      ctx.fillStyle = '#FFFFFF'
      for (let x = 20; x < width; x += 34) for (let y = 20; y < height; y += 34) {
        if (d.texture === 'dots') { ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill() }
        else { ctx.fillRect(x, 0, 1, height); ctx.fillRect(0, y, width, 1) }
      }
    } else if (d.texture === 'lines') {
      for (let x = -height; x < width; x += 42) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + height, height); ctx.stroke() }
    }
    ctx.restore()
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.arc(width + 10, -10, 140, 0, Math.PI * 2); ctx.stroke()
    ctx.beginPath(); ctx.arc(-40, height + 30, 210, 0, Math.PI * 2); ctx.stroke(); ctx.restore()

    if (layout === 'letter') {
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.55)'
      ctx.beginPath(); this.roundedRect(ctx, 28, 28, width - 56, height - 56, 28); ctx.fill(); ctx.restore()
    }

    if (d.frame && d.frame !== 'none') {
      ctx.save(); ctx.strokeStyle = 'rgba(76,107,98,.30)'; ctx.lineWidth = 2
      if (d.frame === 'dashed') ctx.setLineDash([10, 8])
      ctx.beginPath(); this.roundedRect(ctx, 46, 46, width - 92, height - 92, 22); ctx.stroke()
      if (d.frame === 'double') {
        ctx.setLineDash([])
        ctx.beginPath(); this.roundedRect(ctx, 56, 56, width - 112, height - 112, 18); ctx.stroke()
      }
      ctx.restore()
    }

    const font = find(FONTS, d.fontClass).canvas
    const pad = layout === 'letter' ? 92 : 64
    ctx.fillStyle = '#4C6B62'; ctx.font = '25px ' + font
    ctx.fillText('致 ' + (d.recipientName || d.targetLabel || '珍贵的你'), pad, 82)
    ctx.textAlign = 'right'; ctx.font = '21px ' + font; ctx.fillText(d.sceneLabel || '', width - pad, 82); ctx.textAlign = 'left'

    let textTop = 232
    if (layout === 'postcard') {
      ctx.save(); ctx.strokeStyle = 'rgba(76,107,98,.25)'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(pad, 116); ctx.lineTo(width - pad, 116); ctx.stroke(); ctx.restore()
      textTop = 190
    } else if (layout === 'letter') {
      textTop = 178
    } else {
      ctx.fillStyle = 'rgba(46,158,132,.35)'; ctx.font = '74px serif'; ctx.fillText('“', pad, 172)
    }

    ctx.fillStyle = d.textColor; ctx.font = d.fontSize + 'px ' + font
    this.drawWrapped(ctx, d.text, pad, textTop, width - pad * 2, d.fontSize * 1.85, height - 160)

    ctx.fillStyle = '#4C6B62'; ctx.font = '23px ' + font
    if (d.signature) ctx.fillText('—— ' + d.signature, pad, height - 68)
    if (d.stamp && d.stamp !== 'none') this.drawStamp(ctx, d.stamp, width - pad - 38, height - 126, 74)
    ctx.textAlign = 'right'; ctx.font = '20px ' + font; ctx.fillText(d.dateText, width - pad, height - 68); ctx.textAlign = 'left'
  },

  onExport: function () {
    if (this.data.exporting) return
    if (this.data.overflow) { wx.showToast({ title: '文字较多，请缩短或改用壁纸尺寸', icon: 'none' }); return }
    const that = this
    this.setData({ exporting: true })
    const query = this.createSelectorQuery()
    query.select('#cardCanvas').fields({ node: true, size: true }).exec(function (res) {
      const nodeInfo = res && res[0]
      if (!nodeInfo || !nodeInfo.node) { that.setData({ exporting: false }); wx.showToast({ title: '当前环境不支持贺卡导出', icon: 'none' }); return }
      const canvas = nodeInfo.node
      const ctx = canvas.getContext('2d')
      const size = that.sizeForRatio(that.data.ratio)
      const width = size.canvasWidth, height = size.canvasHeight
      const system = wx.getSystemInfoSync()
      const dpr = Math.min(3, Math.max(2, system.pixelRatio || 2))
      canvas.width = width * dpr; canvas.height = height * dpr; ctx.scale(dpr, dpr)
      try { that.drawCard(ctx, width, height) } catch (e) {
        that.setData({ exporting: false }); wx.showToast({ title: e.message, icon: 'none', duration: 2500 }); return
      }
      setTimeout(function () {
        wx.canvasToTempFilePath({
          canvas: canvas, width: width, height: height, destWidth: width * dpr, destHeight: height * dpr,
          success: function (result) { that.saveImage(result.tempFilePath) },
          fail: function () { that.setData({ exporting: false }); wx.showToast({ title: '图片导出失败，请重试', icon: 'none' }) }
        })
      }, 60)
    })
  },

  saveImage: function (path) {
    const that = this
    wx.saveImageToPhotosAlbum({
      filePath: path,
      success: function () { that.setData({ exporting: false }); wx.showToast({ title: '高清贺卡已保存到相册', icon: 'none' }) },
      fail: function (e) {
        that.setData({ exporting: false })
        if (e.errMsg && e.errMsg.indexOf('cancel') > -1) return
        if (e.errMsg && (e.errMsg.indexOf('auth') > -1 || e.errMsg.indexOf('deny') > -1)) {
          wx.showModal({ title: '需要相册写入权限', content: '请在设置中允许保存图片到相册。', success: function (r) { if (r.confirm) wx.openSetting() } })
        } else wx.showToast({ title: '保存失败，请重试', icon: 'none' })
      }
    })
  },

  shareQuery: function (includeShareFlag) {
    const d = this.data
    const parts = []
    if (includeShareFlag) parts.push('share=1')
    if (d.targetValue) parts.push('target=' + d.targetValue)
    if (d.sceneValue) parts.push('scene=' + d.sceneValue)
    if (d.styleValue) parts.push('style=' + d.styleValue)
    return parts.join('&')
  },

  onShareAppMessage: function () {
    const d = this.data
    const title = d.text.length > 26 ? d.text.slice(0, 26) + '…' : d.text
    const query = this.shareQuery(false)
    return { title: title || '我写了一张祝福贺卡', path: '/pages/index/index' + (query ? '?' + query : '') }
  },

  onShareTimeline: function () {
    const d = this.data
    const title = d.text.length > 26 ? d.text.slice(0, 26) + '…' : d.text
    return { title: title || '我写了一张祝福贺卡', query: this.shareQuery(true) }
  }
})
