<template>
  <div class="doc-content">
    <h2 id="purpose">为什么发布前必须配置收款</h2>
    <p><router-link to="/docs/refunds#credit-proof">更换收款应用、提交凭据与解除上架限制</router-link></p>
    <p class="lead">普通物品和自动发卡物品都通过卖家自己的 LDC 应用收款。已填过旧地址的商家无需修改，也不用重建应用或更换密钥。</p>

    <HelpPath :items="[{ label: '卖家后台', to: '/seller' }, { label: '收款设置', to: '/seller/payment' }]" />

    <h2 id="prepare">准备 LDC 应用</h2>
    <p>在 <a href="https://credit.linux.do/merchant" target="_blank" rel="noopener">LDC 集市</a> 打开用于 LD 士多收款的应用。还没有应用时再创建。</p>

    <h2 id="callback-urls">配置通知地址和回调地址</h2>
    <p>首次接入时，打开<router-link to="/seller/payment">收款设置</router-link>，从「通知与回调」分别复制两个地址，粘贴到 LDC 应用的对应字段并保存。</p>
    <dl class="definition-list">
      <div><dt>通知 URL（Notify URL）</dt><dd>LDC 用它把支付结果发给商城。商城确认收款后，订单进入人工交付或自动发卡流程。</dd></div>
      <div><dt>回调 URL（Return URL）</dt><dd>买家付款后通过这个地址返回商城。没有自动跳回时，可直接打开订单详情查看结果。</dd></div>
    </dl>
    <p>创建新订单时，商城会同时带上最新的通知地址和回调地址。LDC 优先使用订单里的地址，只有订单没提供某个地址时，才会用应用里对应的默认地址。修改默认地址不会改写已生成的支付链接。</p>

    <h2 id="save-credentials">保存收款凭证</h2>
    <HelpSteps :steps="credentialSteps" />
    <HelpCallout title="请保管好 Client Key" tone="danger">
      不要在评论、聊天或截图里提供密钥。怀疑泄露时，请在 LDC 应用中更换密钥，并立即更新本站的收款凭证。
    </HelpCallout>

    <h2 id="test-payment">检查本地收款配置</h2>
    <p>点击「检查本地配置」可确认本站是否已保存收款凭证。这一步不会向 LDC 发送测试通知，也不能验证应用里的地址。实际收款结果请看订单详情。</p>

    <h2 id="result">配置完成后</h2>
    <p>收款设置页显示凭证已验证、收款已启用后，就可以继续发布普通物品或自动发卡物品。</p>

    <h2 id="troubleshooting">收款或通知异常</h2>
    <HelpTable :columns="issueColumns" :rows="issueRows" />
    <HelpCallout title="删除配置会影响后续收款" tone="warning">
      删除或替换凭证前，请先处理未完成的订单。遇到收款问题时，不要反复删除配置。
    </HelpCallout>

    <div class="help-actions">
      <router-link to="/seller/payment">打开收款设置</router-link>
      <router-link to="/docs/publish-product" class="secondary">继续发布物品</router-link>
    </div>
  </div>
</template>

<script setup>
import HelpCallout from './HelpCallout.vue'
import HelpPath from './HelpPath.vue'
import HelpSteps from './HelpSteps.vue'
import HelpTable from './HelpTable.vue'

const credentialSteps = [
  { title: '复制应用凭证', description: '在同一个 LDC 应用的详情页复制 Client ID（PID）和 Client Key。PID 就是 Client ID，只需填写这两项。' },
  { title: '保存配置', description: '回到收款设置，分别填入「LDC 应用凭证」的对应字段，点击「保存配置」。' }
]
const issueColumns = [
  { key: 'symptom', label: '现象' },
  { key: 'check', label: '处理方法' },
  { key: 'risk', label: '注意事项' }
]
const issueRows = [
  { symptom: '提示凭证无效', check: '核对字段是否填反、复制是否完整、应用是否可用', risk: '不要公开 Client Key 求助' },
  { symptom: '已扣款但仍显示待支付', check: '刷新订单详情。仍未更新时，向管理员提供订单号和支付时间', risk: '不要重复付款' },
  { symptom: '付款后未返回商城', check: '从商城的订单列表打开原订单，查看支付状态', risk: '不要重新下单' },
  { symptom: '已支付但未自动发卡', check: '核对发货记录和卡密库存，按订单详情提示处理', risk: '避免重复发货' }
]
</script>
