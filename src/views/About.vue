<template>
  <article class="campus-panel rules">
    <h1>签到须知</h1>
    <p v-if="student.isLogin">欢迎你，{{ student.name }}</p>
    <dl>
      <dt>每周时长</dt>
      <dd>新人每周需签到 18 小时，具体要求以管理层通知为准。时长不足将受到相应处罚。</dd>
      <dt>签到与签退时间</dt>
      <dd>周日至周四&emsp;06:00 – 23:30<br>周五至周六&emsp;06:00 – 24:00</dd>
      <dd>请在截止前签退。超时后系统会自动清退并发送邮件提醒，本次时长不计入记录。</dd>
      <dt>考勤纪律</dt>
      <dd>禁止刷时长和恶意举报。</dd>
      <dt>问题反馈</dt>
      <dd>如遇系统故障，请联系技术副主席。</dd>
    </dl>
  </article>
</template>

<script setup>
import store from '@/store/store'

const student = store.state.student
</script>

<style scoped>
.rules { max-width: 800px; line-height: 1.8; }
dt { margin: 20px 0 6px; font-weight: 700; color: var(--accent); }
dd + dd { margin-top: 8px; }
</style>
