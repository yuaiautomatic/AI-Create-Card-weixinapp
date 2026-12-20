Component({
  properties: {
    title: {
      type: String,
      value: ''
    },
    options: {
      type: Array,
      value: []
    },
    value: {
      type: String,
      value: ''
    },
    tip: {
      type: String,
      value: ''
    }
  },

  methods: {
    onTap: function (e) {
      const value = e.currentTarget.dataset.value
      if (value === this.data.value) return
      this.triggerEvent('change', { value: value })
    }
  }
})
