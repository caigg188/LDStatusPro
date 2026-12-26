export const categories = ['设计创作', '开发调试', '部署运维', '内容翻译', '音视频', '数据处理', '其他']
export function remaining(time, now = Date.now()) {
  if (!time) return '长期有效'
  const hours = (Number(time) - now) / 3600000
  if (hours <= 0) return '已截止'
  if (hours < 1) return '还剩 ' + Math.ceil(hours * 60) + ' 分钟'
  return hours < 24 ? '还剩 ' + Math.floor(hours) + ' 小时' : '还剩 ' + Math.floor(hours / 24) + ' 天'
}
const labels = {
  pending_review: '待人工审核',
  rejected: '审核未通过',
  blocked: '已封禁',
  open: '征集中',
  negotiating: '洽谈中',
  matched: '已成交',
  closed: '已关闭',
  pending: '待付款',
  paid: '已支付',
  completed: '已完成',
  expired: '已过期',
  cancelled: '已取消',
  working: '服务中',
  delivered: '待验收',
  revision: '修改中',
  accepted: '已验收',
  refund_requested: '申请退款中',
  disputed: '平台处理中',
  queued: '等待退款',
  processing: '退款处理中',
  refunded: '已退款',
  review: '待核账',
  unknown: '退款待核实',
  failed: '退款失败',
  external_dispute: '外部争议'
}
export function buyLabel(item) {
  if (!item.reversalStatus) {
    if (item.receiptPending || item.paymentOverdue) return '支付待核账'
    if (item.paymentBlocked) return '支付暂停'
  }
  const state = item.reversalStatus || item.serviceStage || item.status
  if (['open', 'negotiating'].includes(state) && item.deadline && item.deadline <= Date.now()) return '已截止'
  return labels[state] || state
}

// Paid sessions stay open for delivery messages, even when the agreement has been refunded.
export function canNegotiate(request, session) {
  return (
    ['open', 'negotiating'].includes(request?.status) &&
    ['active', 'negotiating'].includes(session?.status) &&
    !['pending', 'paid', 'completed'].includes(session.paymentOrderStatus)
  )
}

// Advisory only. Server validation also covers split messages, quotes and service notes.
export function chatWarning(text) {
  const value = text.normalize('NFKC').toLowerCase().replace(/[\s\p{Cf}\p{M}]/gu, '')
  if (/@[\p{L}\d_.-]{2,}|https?:\/\/|微信|加微(?!调|型|小|距|服务|动画|笑|观)|加v(?![a-uw-z])|闲鱼交易|站外交易|1[3-9]\d{9}(?!\d)/u.test(value))
    return '请移除联系方式、外部链接或站外交易信息'
  if (/傻逼|去死|你妈的|nmsl|fuckyou/u.test(value)) return '请使用文明用语'
  if (/验证码[:=是]|密码[:=是]|助记词[:=是]|私钥[:=是]/u.test(value)) return '请移除账号凭据或验证码'
  return ''
}
