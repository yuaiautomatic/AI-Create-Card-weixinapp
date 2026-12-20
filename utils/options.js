/**
 * 选项配置
 * 新增对象 / 场景 / 风格只需在这里加一项，页面会自动渲染
 * 注意：场景 value 需要与 utils/copywriting.js 中的 SCENE_WISH key 保持一致
 */

const TARGETS = [
  { value: 'parents', label: '父母' },
  { value: 'grandparents', label: '祖辈' },
  { value: 'elder', label: '长辈' },
  { value: 'partner', label: '伴侣' },
  { value: 'friend', label: '朋友' },
  { value: 'classmate', label: '同学' },
  { value: 'colleague', label: '同事' },
  { value: 'boss', label: '领导' },
  { value: 'client', label: '客户' },
  { value: 'collaborator', label: '合作伙伴' },
  { value: 'neighbor', label: '邻居' },
  { value: 'kid', label: '孩子' },
  { value: 'teacher', label: '老师' },
  { value: 'group', label: '群聊/朋友圈' }
]

const SCENES = [
  { value: 'birthday', label: '生日' },
  { value: 'spring', label: '春节' },
  { value: 'lantern', label: '元宵' },
  { value: 'valentine', label: '情人节' },
  { value: 'qixi', label: '七夕' },
  { value: 'dragon', label: '端午' },
  { value: 'midautumn', label: '中秋' },
  { value: 'national', label: '国庆' },
  { value: 'christmas', label: '圣诞' },
  { value: 'newyear', label: '元旦' },
  { value: 'mothersday', label: '母亲节' },
  { value: 'fathersday', label: '父亲节' },
  { value: 'teachersday', label: '教师节' },
  { value: 'laba', label: '腊八' },
  { value: 'xiaonian', label: '小年' },
  { value: 'chongyang', label: '重阳' },
  { value: 'dongzhi', label: '冬至' },
  { value: 'graduation', label: '毕业' },
  { value: 'newjob', label: '入职/升职' },
  { value: 'housewarming', label: '乔迁' },
  { value: 'wedding', label: '结婚/纪念日' },
  { value: 'newborn', label: '生子/满月' },
  { value: 'recovery', label: '康复' },
  { value: 'retire', label: '退休' },
  { value: 'exam', label: '考试加油' },
  { value: 'opening', label: '开业' }
]

const STYLES = [
  { value: 'warm', label: '温情真挚' },
  { value: 'humor', label: '轻松俏皮' },
  { value: 'poetic', label: '文艺诗意' },
  { value: 'formal', label: '正式得体' },
  { value: 'brief', label: '简短有力' }
]

const LENGTHS = [
  { value: 'short', label: '短句' },
  { value: 'medium', label: '适中' },
  { value: 'long', label: '长文' }
]

const RELATIONS = [
  { value: 'new', label: '初次认识' },
  { value: 'ordinary', label: '普通关系' },
  { value: 'close', label: '关系亲近' },
  { value: 'family', label: '亲密家人' },
  { value: 'longtime', label: '多年相识' }
]

const INTENTS = [
  { value: 'blessing', label: '真诚祝福' },
  { value: 'thanks', label: '表达感谢' },
  { value: 'encourage', label: '鼓励支持' },
  { value: 'miss', label: '思念牵挂' },
  { value: 'apology', label: '表达歉意' }
]

/** 按 value 取 label，找不到时回落为空串 */
function labelOf(list, value) {
  for (let i = 0; i < list.length; i++) {
    if (list[i].value === value) return list[i].label
  }
  return ''
}

module.exports = {
  TARGETS: TARGETS,
  SCENES: SCENES,
  STYLES: STYLES,
  LENGTHS: LENGTHS,
  RELATIONS: RELATIONS,
  INTENTS: INTENTS,
  labelOf: labelOf
}
