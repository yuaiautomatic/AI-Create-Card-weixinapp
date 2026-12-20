# AI 祝福文案生成器（微信小程序）

一个基于规则兜底 + 云端大模型生成的中文祝福文案工具，支持对象/场景/风格/字数选择、个性化模式、推荐排序、收藏、历史记录与贺卡编辑导出。

## 功能

- **生成**：14 类对象 × 26 个场景 × 5 种风格 × 3 档字数，共 5460 种参数组合
- **简单 / 个性化模式**：可填写称呼、署名、关系、重点、共同经历，以及必含词、避免词、Emoji 等约束
- **AI 处理流水线**：参数校验 → 提示词构建 → 模型生成 → 内容检查 → 相似度去重 → 质量评分 → 输出 4 条
- **推荐排序**：按质量分排序并给出推荐理由，可对单条执行「改写」或「换一批」
- **收藏与历史**：本地收藏、搜索筛选、历史记录、本地统计面板（来源占比、失败率、重新生成率）
- **贺卡编辑器**：版式/主题/字体/纹理/边框/印章、草稿箱、Canvas 高清导出
- **离线降级**：未登录或云端调用失败时自动改用本地语料生成，并在界面明确标注结果来源

## 目录结构

```
pages/index       首页：条件选择、生成结果、历史、统计
pages/favorites   我的收藏：搜索、筛选、管理、做贺卡
pages/card        贺卡编辑器：样式、草稿箱、导出
components/       option-group / copy-card / card-preview / empty-state
utils/            ai.js / pipeline.js / copywriting.js / analytics.js / store.js / history.js / options.js
运行截图/          模拟器实际运行截图（6 张）
```

## 运行方式

1. 用微信开发者工具导入本项目，AppID 使用 `project.config.json` 中的账号或改用测试号。
2. 在「工具 → 构建 npm」生成 `miniprogram_npm`（依赖见 `package.json`）。
3. 云端能力通过 `@tencent-ai/workbuddy-cloud-sdk` 接入，由 WorkBuddy 云服务提供模型与微信登录；个人自行部署时需重新配置 `utils/cloud.js` 中的云服务。
4. 未接入云端时功能仍可完整运行，结果会标注为「本地语料生成」。

## 说明

- AppSecret 不包含在代码中。
- `node_modules`、`miniprogram_npm` 未纳入版本管理，导入后构建一次即可。
