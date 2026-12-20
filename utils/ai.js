const copywriting = require('./copywriting')
const pipeline = require('./pipeline')
const analytics = require('./analytics')
const { cloud } = require('./cloud')

let activeController = null

function stage(params, text) {
  if (typeof params.onStage === 'function') params.onStage(text)
}

function delay(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms) })
}

function errorCode(error) {
  return (error && error.error && error.error.code) || (error && error.code) || ''
}

function friendlyError(error) {
  const code = errorCode(error)
  if (code === 'login_required') return '微信登录后可使用 AI，本次已使用本地生成'
  if (code === 'capability_disabled') return 'AI 功能暂未开放，本次已使用本地生成'
  if (code === 'model_not_granted' || code === 'model_not_available') return '模型暂时不可用，已切换本地生成'
  if (code.indexOf('quota_') === 0) return '模型调用额度受限，已切换本地生成'
  if (code.indexOf('auth_') === 0) return '模型授权校验未通过，已切换本地生成'
  if (code.indexOf('request_') === 0) return '生成请求未通过校验，已切换本地生成'
  if (error && error.name === 'AbortError') return '已取消模型请求，本次使用本地生成'
  return '模型服务暂时不可用，已切换本地生成'
}

function localRawItems(p, count) {
  return copywriting.buildBlessings({
    target: p.target,
    scene: p.scene,
    style: p.style,
    length: p.length,
    count: Math.max(count + 4, 8),
    exclude: p.exclude
  }).map(function (text) {
    return { title: '', text: text, styleLabel: '' }
  })
}

function rejectCategory(issue) {
  if (/相似|重复/.test(issue)) return '内容重复或相似'
  if (/称呼错位|关系语气/.test(issue)) return '称呼或语气错位'
  if (/避免内容/.test(issue)) return '含避讳内容'
  if (/Emoji/.test(issue)) return '未允许的 Emoji'
  if (/模型说明语/.test(issue)) return '模型说明语'
  if (/过短|过长/.test(issue)) return '篇幅不合规'
  return '其他原因'
}

function summarizeRejects(rejected) {
  const counts = {}
  ;(rejected || []).forEach(function (item) {
    const issues = item && item.issues && item.issues.length ? item.issues : ['其他原因']
    const seen = {}
    issues.forEach(function (issue) {
      const category = rejectCategory(issue)
      if (seen[category]) return
      seen[category] = true
      counts[category] = (counts[category] || 0) + 1
    })
  })
  return counts
}

function fillWithLocal(accepted, p, preference) {
  const output = accepted.slice(0, p.count)
  const rejected = []
  for (let attempt = 0; attempt < 3 && output.length < p.count; attempt++) {
    const fillParams = Object.assign({}, p, {
      count: p.count - output.length,
      exclude: p.exclude.concat(output.map(function (item) { return item.text }))
    })
    const processed = pipeline.processCandidates(localRawItems(fillParams, fillParams.count), fillParams, preference)
    rejected.push.apply(rejected, processed.rejected)
    processed.list.forEach(function (item) {
      if (!output.some(function (old) { return old.text === item.text })) output.push(item)
    })
  }
  return { list: output.slice(0, p.count), rejectedCount: rejected.length, rejected: rejected }
}

async function localGenerate(p, preference, meta) {
  await delay(350 + Math.floor(Math.random() * 250))
  stage(p, '正在使用本地语料生成')
  const filled = fillWithLocal([], p, preference)
  return {
    code: 0,
    data: {
      list: filled.list,
      meta: Object.assign({
        source: 'local',
        durationMs: 0,
        rejectedCount: filled.rejected.length,
        rejectReasons: summarizeRejects(filled.rejected),
        authRequired: false,
        notice: '当前为本地生成结果'
      }, meta || {})
    }
  }
}

async function selectModel() {
  const result = await cloud.llm.models.list()
  const models = Array.isArray(result) ? result : (result && result.data) || []
  const enabled = models.filter(function (item) { return item.disabled !== true && item.enabled !== false })
  if (!enabled.length) {
    const error = new Error('没有可用模型')
    error.code = 'model_not_available'
    throw error
  }
  return enabled.find(function (item) { return item.id === 'auto' }) || enabled[0]
}

async function callModel(p) {
  const model = await selectModel()
  const prompt = pipeline.buildPrompt(p)
  const Controller = typeof AbortController !== 'undefined' ? AbortController : null
  const controller = Controller ? new Controller() : null
  activeController = controller
  const timer = controller ? setTimeout(function () { controller.abort() }, 45000) : null
  let answer = ''
  let usage = null
  try {
    const request = {
      model: model.id,
      messages: [
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user }
      ],
      stream: true,
      stream_options: { include_usage: true },
      response_format: { type: 'json_object' },
      temperature: 0.9
    }
    if (controller) request.signal = controller.signal
    for await (const chunk of cloud.llm.chat.completions.create(request)) {
      const choice = chunk.choices && chunk.choices[0]
      const delta = choice && choice.delta
      if (delta && delta.content) answer += delta.content
      if (chunk.usage) usage = chunk.usage
    }
  } finally {
    if (timer) clearTimeout(timer)
    activeController = null
  }
  const parsed = pipeline.parseModelJson(answer)
  return { items: parsed, model: model.id, usage: usage }
}

async function generate(params) {
  const startedAt = Date.now()
  let p
  try {
    p = pipeline.validate(params)
  } catch (error) {
    analytics.recordGeneration({ durationMs: Date.now() - startedAt, modelAttempted: false, modelSucceeded: false, fallback: false, regenerate: !!(params && params.regenerate) })
    throw error
  }
  const preference = analytics.getProfile()
  stage(p, '参数校验完成，正在构建提示词')
  let sessionResult
  try {
    sessionResult = await cloud.auth.getSession()
  } catch (error) {
    sessionResult = { data: null, error: error }
  }
  const session = sessionResult && sessionResult.data
  if (!session) {
    const result = await localGenerate(p, preference, {
      authRequired: true,
      notice: '未登录，本次为本地生成；微信登录后可使用 AI'
    })
    result.data.meta.durationMs = Date.now() - startedAt
    analytics.recordGeneration({
      durationMs: result.data.meta.durationMs, modelAttempted: false, modelSucceeded: false, fallback: true,
      regenerate: !!params.regenerate, source: result.data.meta.source, rejectReasons: result.data.meta.rejectReasons
    })
    return result
  }

  stage(p, '模型生成中，可随时取消')
  try {
    const remote = await callModel(p)
    stage(p, '正在检查人称、去重并进行质量评分')
    const processed = pipeline.processCandidates(remote.items, p, preference)
    let list = processed.list
    let source = 'model'
    let rejected = processed.rejected.slice()
    let fallback = false
    if (list.length < p.count) {
      const filled = fillWithLocal(list, p, preference)
      list = filled.list
      rejected = rejected.concat(filled.rejected)
      fallback = true
      source = processed.list.length > 0 ? 'mixed' : 'local'
    }
    const rejectReasons = summarizeRejects(rejected)
    const durationMs = Date.now() - startedAt
    analytics.recordGeneration({
      durationMs: durationMs, modelAttempted: true, modelSucceeded: true, fallback: fallback,
      regenerate: !!params.regenerate, source: source, rejectReasons: rejectReasons
    })
    return {
      code: 0,
      data: {
        list: list,
        meta: {
          source: source,
          model: remote.model,
          durationMs: durationMs,
          rejectedCount: rejected.length,
          rejectReasons: rejectReasons,
          usage: remote.usage,
          authRequired: false,
          notice: source === 'model' ? 'AI 生成 · 已完成内容检查与推荐排序' : '部分结果由本地语料补充'
        }
      }
    }
  } catch (error) {
    const result = await localGenerate(p, preference, {
      authRequired: errorCode(error) === 'login_required',
      errorCode: errorCode(error) || 'generation_failed',
      notice: friendlyError(error)
    })
    result.data.meta.durationMs = Date.now() - startedAt
    analytics.recordGeneration({
      durationMs: result.data.meta.durationMs, modelAttempted: true, modelSucceeded: false, fallback: true,
      regenerate: !!params.regenerate, source: result.data.meta.source, rejectReasons: result.data.meta.rejectReasons
    })
    return result
  }
}

function cancel() {
  if (activeController) activeController.abort()
}

module.exports = {
  generate: generate,
  cancel: cancel,
  friendlyError: friendlyError
}
