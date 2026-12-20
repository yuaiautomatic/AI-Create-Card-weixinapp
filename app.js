const { cloud } = require('./utils/cloud')

App({
  globalData: {
    lastCard: null
  },

  onLaunch: function () {
    this.sessionPromise = null
  },

  ensureSession: function () {
    if (!this.sessionPromise) this.sessionPromise = cloud.auth.getSession()
    return this.sessionPromise
  },

  resetSession: function () {
    this.sessionPromise = null
  }
})
