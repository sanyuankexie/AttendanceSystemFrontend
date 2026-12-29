<template>
  <v-card class="campus postcard" :class="period" rounded="xl">
    <v-card-text v-if="loading">
      正在提交，请稍候
      <v-progress-linear indeterminate class="mt-3" />
    </v-card-text>
    <template v-else>
      <div class="receipt">
        <h2 :class="{ 'text-error': failed }">
          <span v-if="!failed" aria-hidden="true">✓</span>
          {{ outgoing ? '签退' : '签到' }}{{ failed ? '失败' : sample ? '预览' : '成功' }}
        </h2>
        <p v-if="!failed">{{ record.name }} · {{ record.id }}</p>
      </div>
      <v-card-text v-if="failed" role="alert">{{ record.err }}</v-card-text>
      <template v-else>
        <PokemonCard v-if="record.id" :user-id="String(record.id)"
          :date="now" :preview-mode="previewPokemon"
          @highlight="kind => !sample && !outgoing && $emit('highlight', kind)" />
        <dl class="summary">
          <div v-if="outgoing"><dt>本次签到时长</dt><dd>{{ record.accumulatedTime }} h</dd></div>
          <div v-else><dt>签到开始时间</dt><dd>{{ record.currentTime }}</dd></div>
          <div><dt>本周签到总时长</dt><dd>{{ record.totalTime }} h</dd></div>
        </dl>
        <div v-if="record.milestones?.length" class="milestone" data-testid="milestone-banner">
          <strong>✦ 里程碑达成</strong>
          <p v-for="text in record.milestones" :key="text">{{ text }}</p>
        </div>
      </template>
      <v-card-actions>
        <v-btn block @click="$emit('close')">{{ sample ? '关闭预览' : '确认' }}</v-btn>
      </v-card-actions>
    </template>
  </v-card>
</template>

<script setup>
import { inject } from 'vue'
import PokemonCard from './PokemonCard.vue'

defineProps({
  record: { type: Object, required: true },
  previewPokemon: { type: String, default: '' },
  outgoing: Boolean,
  loading: Boolean,
  failed: Boolean,
  sample: Boolean
})
defineEmits(['highlight', 'close'])
const { now, period } = inject('campusClock')
</script>

<style scoped>
.postcard.v-card { padding: 0; background: var(--base); color: var(--ink); overflow-y: auto; }
.postcard > * { flex-shrink: 0; }
.receipt, .summary > div { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px; }
.receipt, .summary { padding: 16px clamp(18px, 6vw, 30px); }
.receipt h2 { margin: 0; font-size: 17px; color: var(--accent); }
.receipt p, .summary dt { font-size: 13px; overflow-wrap: anywhere; }
.summary { border-top: 1px dashed var(--edge); display: grid; gap: 8px; }
.summary dd { font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
.postcard .v-card-actions { padding: 0 18px 16px; }
.postcard .v-btn { background: var(--accent); color: var(--on-accent); border-radius: 14px; height: 44px; }
.milestone {
  margin: 0 18px 16px;
  padding: 12px 16px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--accent) 9%, transparent);
  font-size: 14px;
  line-height: 1.65;
}
.milestone strong { color: var(--accent); }
</style>
