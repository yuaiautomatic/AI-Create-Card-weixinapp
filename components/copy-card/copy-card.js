Component({
  properties: {
    title: { type: String, value: '' },
    text: { type: String, value: '' },
    styleLabel: { type: String, value: '' },
    score: { type: Number, value: 0 },
    reason: { type: String, value: '' },
    recommended: { type: Boolean, value: false },
    lengthLabel: { type: String, value: '' },
    meta: { type: String, value: '' },
    favorited: { type: Boolean, value: false },
    manage: { type: Boolean, value: false },
    selected: { type: Boolean, value: false },
    showRewrite: { type: Boolean, value: true },
    showReuse: { type: Boolean, value: false },
    showEdit: { type: Boolean, value: false }
  },
  methods: {
    onCardTap: function () {
      if (this.data.manage) this.triggerEvent('select', { text: this.data.text })
    },
    onCopy: function () { this.triggerEvent('copy', { text: this.data.text }) },
    onFavorite: function () { this.triggerEvent('favorite', { text: this.data.text }) },
    onCard: function () { this.triggerEvent('card', { text: this.data.text }) },
    onRewrite: function () { this.triggerEvent('rewrite', { text: this.data.text }) },
    onReuse: function () { this.triggerEvent('reuse', { text: this.data.text }) },
    onEdit: function () { this.triggerEvent('edit', { text: this.data.text }) }
  }
})
