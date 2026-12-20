const store = require('../../utils/store')
const options = require('../../utils/options')

function valueByLabel(list, label) {
  for (let i = 0; i < list.length; i++) {
    if (list[i].label === label) return list[i].value
  }
  return ''
}

function labelOf(list, value, fallbackLabel) {
  return options.labelOf(list, value) || fallbackLabel || ''
}

Page({
  data: {
    items: [],
    count: 0,
    filteredCount: 0,
    keyword: '',
    targetIndex: 0,
    sceneIndex: 0,
    styleIndex: 0,
    targetOptions: ['全部对象'].concat(options.TARGETS.map(function (i) { return i.label })),
    sceneOptions: ['全部场景'].concat(options.SCENES.map(function (i) { return i.label })),
    styleOptions: ['全部风格'].concat(options.STYLES.map(function (i) { return i.label })),
    hasFilter: false,
    manage: false,
    selectedCount: 0,
    allSelected: false,
    editingId: '',
    editDraft: ''
  },

  onLoad: function () {
    this.rawItems = []
  },

  onShow: function () {
    this.load()
  },

  load: function () {
    const raw = store.list().map(function (item) {
      const targetValue = item.target || valueByLabel(options.TARGETS, item.targetLabel)
      const sceneValue = item.scene || valueByLabel(options.SCENES, item.sceneLabel)
      const styleValue = item.style || valueByLabel(options.STYLES, item.styleLabel)
      const targetLabel = labelOf(options.TARGETS, targetValue, item.targetLabel)
      const sceneLabel = labelOf(options.SCENES, sceneValue, item.sceneLabel)
      const styleLabel = labelOf(options.STYLES, styleValue, item.styleLabel)
      const parts = []
      if (sceneLabel) parts.push(sceneLabel)
      if (targetLabel) parts.push('致 ' + targetLabel)
      if (styleLabel) parts.push(styleLabel)
      if (item.note) parts.push('备注：' + item.note)
      return Object.assign({}, item, {
        targetLabel: targetLabel,
        sceneLabel: sceneLabel,
        styleLabel: styleLabel,
        targetValue: targetValue,
        sceneValue: sceneValue,
        styleValue: styleValue,
        meta: parts.join(' · '),
        lengthLabel: item.text.length + ' 字',
        selected: false
      })
    })
    this.rawItems = raw
    this.applyFilter()
  },

  applyFilter: function () {
    const keyword = String(this.data.keyword || '').trim().toLowerCase()
    const targets = options.TARGETS
    const scenes = options.SCENES
    const styles = options.STYLES
    const targetValue = this.data.targetIndex > 0 ? targets[this.data.targetIndex - 1].value : ''
    const sceneValue = this.data.sceneIndex > 0 ? scenes[this.data.sceneIndex - 1].value : ''
    const styleValue = this.data.styleIndex > 0 ? styles[this.data.styleIndex - 1].value : ''
    const hasFilter = !!(keyword || targetValue || sceneValue || styleValue)
    const items = (this.rawItems || []).filter(function (item) {
      if (targetValue && item.targetValue !== targetValue) return false
      if (sceneValue && item.sceneValue !== sceneValue) return false
      if (styleValue && item.styleValue !== styleValue) return false
      if (keyword) {
        const haystack = [item.text, item.meta, item.recipientName, item.signature].join(' ').toLowerCase()
        if (haystack.indexOf(keyword) < 0) return false
      }
      return true
    })
    const selectedCount = items.filter(function (item) { return item.selected }).length
    this.setData({
      items: items,
      count: (this.rawItems || []).length,
      filteredCount: items.length,
      hasFilter: hasFilter,
      selectedCount: selectedCount,
      allSelected: items.length > 0 && selectedCount === items.length
    })
  },

  onSearchInput: function (e) {
    this.setData({ keyword: e.detail.value })
    this.applyFilter()
  },

  onClearSearch: function () {
    this.setData({ keyword: '' })
    this.applyFilter()
  },

  onPickerChange: function (e) {
    const kind = e.currentTarget.dataset.kind
    const index = Number(e.detail.value) || 0
    if (kind === 'target') this.setData({ targetIndex: index })
    else if (kind === 'scene') this.setData({ sceneIndex: index })
    else if (kind === 'style') this.setData({ styleIndex: index })
    this.applyFilter()
  },

  onResetFilter: function () {
    this.setData({ keyword: '', targetIndex: 0, sceneIndex: 0, styleIndex: 0 })
    this.applyFilter()
  },

  onToggleManage: function () {
    const next = !this.data.manage
    this.rawItems = (this.rawItems || []).map(function (item) {
      return Object.assign({}, item, { selected: false })
    })
    this.setData({ manage: next, selectedCount: 0, allSelected: false })
    this.applyFilter()
  },

  onSelect: function (e) {
    const index = Number(e.currentTarget.dataset.index)
    const items = this.data.items.slice()
    const item = items[index]
    if (!item) return
    const nextSelected = !item.selected
    items[index] = Object.assign({}, item, { selected: nextSelected })
    const selectedCount = items.filter(function (x) { return x.selected }).length
    const selectedId = item.id
    this.rawItems = (this.rawItems || []).map(function (raw) {
      return raw.id === selectedId ? Object.assign({}, raw, { selected: nextSelected }) : raw
    })
    this.setData({
      items: items,
      selectedCount: selectedCount,
      allSelected: selectedCount === items.length && items.length > 0
    })
  },

  onSelectAll: function () {
    const selectAll = !this.data.allSelected
    const ids = {}
    this.data.items.forEach(function (item) { ids[item.id] = true })
    const items = this.data.items.map(function (item) {
      return Object.assign({}, item, { selected: selectAll })
    })
    this.rawItems = (this.rawItems || []).map(function (raw) {
      return ids[raw.id] ? Object.assign({}, raw, { selected: selectAll }) : raw
    })
    this.setData({
      items: items,
      selectedCount: selectAll ? items.length : 0,
      allSelected: selectAll && items.length > 0
    })
  },

  onDeleteSelected: function () {
    const ids = this.data.items.filter(function (item) { return item.selected }).map(function (item) { return item.id })
    if (!ids.length) {
      wx.showToast({ title: '请先选择要删除的收藏', icon: 'none' })
      return
    }
    const that = this
    wx.showModal({
      title: '删除所选收藏',
      content: '将删除 ' + ids.length + ' 条收藏，且无法恢复。',
      confirmText: '删除',
      confirmColor: '#E06C5A',
      success: function (res) {
        if (!res.confirm) return
        store.removeMany(ids)
        that.setData({ manage: false, selectedCount: 0, allSelected: false })
        that.load()
        wx.showToast({ title: '已删除 ' + ids.length + ' 条', icon: 'none' })
      }
    })
  },

  onCopy: function (e) {
    wx.setClipboardData({ data: e.detail.text })
  },

  /** 收藏页里点「已收藏」= 移出收藏 */
  onFavorite: function (e) {
    const index = Number(e.currentTarget.dataset.index)
    const item = this.data.items[index]
    if (!item) return
    store.removeById(item.id)
    wx.showToast({ title: '已移出收藏', icon: 'none' })
    this.load()
  },

  onEdit: function (e) {
    const index = Number(e.currentTarget.dataset.index)
    const item = this.data.items[index]
    if (!item) return
    this.setData({ editingId: item.id, editDraft: item.text })
    wx.pageScrollTo({ scrollTop: 0, duration: 200 })
  },

  onEditInput: function (e) {
    this.setData({ editDraft: e.detail.value })
  },

  onEditCancel: function () {
    this.setData({ editingId: '', editDraft: '' })
  },

  onEditSave: function () {
    const id = this.data.editingId
    const text = String(this.data.editDraft || '').trim()
    if (!id) return
    if (text.length < 4) {
      wx.showToast({ title: '文案内容过短', icon: 'none' })
      return
    }
    if (text.length > 500) {
      wx.showToast({ title: '文案请控制在 500 字以内', icon: 'none' })
      return
    }
    store.update(id, { text: text })
    this.setData({ editingId: '', editDraft: '' })
    this.load()
    wx.showToast({ title: '已保存修改', icon: 'none' })
  },

  onReuse: function (e) {
    const index = Number(e.currentTarget.dataset.index)
    const item = this.data.items[index]
    if (!item) return
    wx.setStorageSync('blessing_reuse_v2', {
      form: {
        target: item.targetValue || 'friend',
        scene: item.sceneValue || 'birthday',
        style: item.styleValue || 'warm',
        length: 'medium',
        mode: 'simple'
      },
      autoGenerate: true
    })
    wx.switchTab({ url: '/pages/index/index' })
  },

  onCard: function (e) {
    const index = Number(e.currentTarget.dataset.index)
    const item = this.data.items[index]
    if (!item) return

    wx.setStorageSync('card_draft', {
      text: item.text,
      targetLabel: item.targetLabel,
      sceneLabel: item.sceneLabel,
      styleLabel: item.styleLabel,
      recipientName: item.recipientName || '',
      signature: item.signature || '',
      target: item.targetValue || '',
      scene: item.sceneValue || ''
    })
    wx.navigateTo({ url: '/pages/card/card' })
  },

  onClear: function () {
    const that = this
    if (!this.data.count) return

    wx.showModal({
      title: '清空收藏',
      content: '将删除全部 ' + this.data.count + ' 条收藏，且无法恢复。',
      confirmText: '清空',
      confirmColor: '#E06C5A',
      success: function (res) {
        if (!res.confirm) return
        store.clear()
        that.setData({ manage: false, editingId: '', editDraft: '', keyword: '', targetIndex: 0, sceneIndex: 0, styleIndex: 0 })
        that.load()
        wx.showToast({ title: '已清空', icon: 'none' })
      }
    })
  },

  onGoIndex: function () {
    wx.switchTab({ url: '/pages/index/index' })
  }
})
