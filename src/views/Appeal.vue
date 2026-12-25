<template>
  <div class="body">

    <v-dialog v-model="dialogShow" :persistent="submit.loading" width="500">

      <v-card color="primary" v-if="submit.loading">
        <v-card-text>
          Please stand by
          <v-progress-linear indeterminate color="white" class="mb-0"></v-progress-linear>
        </v-card-text>
      </v-card>

      <v-card v-else-if="submit.status">
        <v-card-title class="text-h5 bg-light-green">提交成功</v-card-title>
        <v-card-text>
          <p class="mb-0">{{ submit.result }}</p>
          <p class="mb-0"> 请保留申诉编号，方便联系管理员查询处理进度。 </p>
        </v-card-text>
        <v-divider></v-divider>
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn color="primary" variant="text" @click="dialogShow = false">确认</v-btn>
        </v-card-actions>
      </v-card>

      <v-card v-else>
        <v-card-title class="text-h5 bg-red">提交失败</v-card-title>
        <v-card-text>
          <p class="mt-5 mb-0">{{ submit.result }}</p>
        </v-card-text>
        <v-divider></v-divider>
        <v-card-actions>
          <v-spacer></v-spacer>
          <v-btn color="primary" variant="text" @click="dialogShow = false">确认</v-btn>
        </v-card-actions>
      </v-card>

    </v-dialog>


    <v-card max-width="1280" class="mx-auto">
      <v-container fluid>
        <!-- 页面标题 -->
        <v-card-title class="text-h4 text-primary">
          签到时长申诉申请
        </v-card-title>

        <v-divider></v-divider>

        <v-card-text class="text text-primary" v-if="appealedSignRecordId">
          本次申诉对应的签到记录编号：{{ appealedSignRecordId }}
        </v-card-text>

        <v-card-text class="text-red" v-else>
          如果你是被恶意举报了，请去签到记录界面找到被举报的对应记录点击申诉，而不是直接在这里申请补加！！！
        </v-card-text>

        <!-- 申诉表单 -->
        <v-form ref="formRef" @submit.prevent="submitAppeal">
          <v-row class="mt-4">
            <v-col cols="12" md="6">
              <v-text-field v-model="form.appealUser.id" label="学号" :rules="requiredRule" variant="outlined" density="compact"></v-text-field>
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field v-model="form.appealUser.name" label="姓名" :rules="requiredRule" variant="outlined"
                density="compact"></v-text-field>
            </v-col>

            <v-col cols="12">
              <v-text-field v-model="form.appealUser.email" label="邮箱" :rules="emailRules" hint="请输入有效邮箱地址" variant="outlined"
                density="compact"></v-text-field>
            </v-col>

            <v-col cols="12" md="6">
              <v-select v-model="form.appealUser.dept" :items="optionList.departments" @update:model-value="form.appealUser.learn = ''" label="选择部门"
                :rules="requiredRule" variant="outlined" density="compact"></v-select>
            </v-col>

            <!-- 方向选择 -->
            <v-col cols="12" md="6">
              <v-select v-model="form.appealUser.learn" :items="optionList.learn[form.appealUser.dept]"
                :disabled="!form.appealUser.dept" label="选择方向" :rules="requiredRule" variant="outlined" density="compact" hint="请根据部门选择方向"
               ></v-select>
            </v-col>

            <v-col cols="12">
              <v-select v-model="form.appealUser.location" :items="optionList.classrooms"
                label="选择你在哪个教室" :rules="requiredRule" variant="outlined" density="compact"></v-select>
            </v-col>

            <v-col cols="12">
              <v-text-field v-model="form.requireAddTime" label="需要补加时长,以时（h）为单位" hint="填写一个数字即可。比如要加2.5h便填写2.5即可"
                :rules="hourRules" variant="outlined" density="compact"></v-text-field>
            </v-col>

            <v-col cols="12">
              <v-textarea v-model="form.reason" label="补加详细原因描述" :rules="requiredRule" variant="outlined" rows="3" counter="300"
                maxlength="300" hint="请详细说明为什么你需要补加此次时长"></v-textarea>
            </v-col>

            <v-col cols="12">
              <!-- 文件上传组件 -->
              <v-file-input v-model="files" label="点击上传证明材料（仅支持JPG/PNG图片）" multiple variant="outlined" show-size
                :accept="allowedTypes" :rules="fileRules"></v-file-input>

              <!-- 预览区域 -->
              <v-row v-if="previews.length" class="mt-2">
                <v-col v-for="(preview, index) in previews" :key="index" cols="6" sm="4" md="2">
                  <v-card class="preview-card">
                    <v-img :src="preview" aspect-ratio="1" class="bg-grey-lighten-2">
                      <template v-slot:placeholder>
                        <v-row class="fill-height" justify="center" align="center">
                          <v-progress-circular indeterminate color="grey-lighten-5" />
                        </v-row>
                      </template>
                    </v-img>

                    <v-btn icon size="small" position="absolute" location="top right" aria-label="移除图片" color="red" @click="removeFile(index)">
                      <v-icon :icon="mdiClose" />
                    </v-btn>
                  </v-card>
                </v-col>
              </v-row>
            </v-col>


            <v-col cols="12" class="text-right">
              <v-btn type="submit" color="primary" :loading="submit.loading" size="large">
                提交申诉
              </v-btn>
            </v-col>
          </v-row>
        </v-form>

      </v-container>
    </v-card>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { mdiClose } from '@mdi/js'
import http from '@/http'

const route = useRoute()
const appealedSignRecordId = computed(() => route.params.id || undefined)
const dialogShow = ref(false)
const submit = reactive({ loading: false, status: false, result: '' })
const formRef = ref()
const form = reactive({
  appealUser: { id: '', name: '', dept: '', location: '', email: '', learn: '' },
  requireAddTime: '',
  reason: ''
})
const optionList = {
  departments: ['软件部', '硬件部', '多媒体部', '安全部'],
  learn: {
    软件部: ['App开发', '深度学习', '游戏开发'],
    硬件部: ['嵌入式开发'],
    多媒体部: ['网站开发', '小程序开发', '视频剪辑', 'UI设计', '编辑'],
    安全部: ['逆向工程', '密码学', 'Web 安全', 'PWN']
  },
  classrooms: ['5108', '5109', '5110', '5111']
}
const requiredRule = [v => !!v?.trim() || '此项为必填项']
const emailRules = [...requiredRule, v => /.+@.+\..+/.test(v) || '邮箱格式不正确']
const hourRules = [
  ...requiredRule,
  v => (/^\d{1,3}(\.\d{1,2})?$/.test(v) && Number(v) > 0 && Number(v) <= 168) ||
    '请输入大于 0 且不超过 168 的时长，最多两位小数'
]
const files = ref([])
const previews = ref([])
const allowedTypes = 'image/png,image/jpeg'
const fileRules = [
  list => list.every(file => ['image/png', 'image/jpeg'].includes(file.type) &&
    /\.(png|jpe?g)$/i.test(file.name)) || '仅支持 JPG 和 PNG 格式图片',
  list => list.every(file => file.size > 0 && file.size <= 5 * 1024 * 1024) || '图片不能为空或超过 5 MB',
  list => list.reduce((size, file) => size + file.size, 0) < 20 * 1024 * 1024 || '图片总大小需小于 20 MB'
]

watch(files, (list, _, onCleanup) => {
  const urls = list.map(file => URL.createObjectURL(file))
  previews.value = urls
  onCleanup(() => urls.forEach(url => URL.revokeObjectURL(url)))
})

function removeFile(index) {
  files.value = files.value.filter((_, i) => i !== index)
}

// 申诉提交失败后重试时复用已上传的图片。
const uploaded = new WeakMap()
async function uploadImages() {
  const pending = files.value.filter(file => !uploaded.has(file))
  if (pending.length) {
    const body = new FormData()
    pending.forEach(file => body.append('images', file))
    const { data } = await http.post('/api/appeal/uploadImage', body, { timeout: 60000 })
    if (data.code !== 0 || !Array.isArray(data.data) || data.data.length !== pending.length) {
      throw new Error(data.msg || '上传图片失败')
    }
    pending.forEach((file, i) => uploaded.set(file, data.data[i]))
  }
  return files.value.map(file => uploaded.get(file))
}

async function submitAppeal(event) {
  if (submit.loading || !(await event).valid) return
  submit.loading = true
  submit.status = false
  dialogShow.value = true
  try {
    const appealImageUrls = await uploadImages()
    if (!formRef.value) return
    const { data } = await http.post('/api/appeal/uploadAppeal', {
      ...form, signRecordId: appealedSignRecordId.value, appealImageUrls
    })
    if (data.code !== 0) throw new Error(data.msg)
    submit.status = true
    submit.result = '本次申诉的编号: ' + data.data
    formRef.value?.reset()
    files.value = []
  } catch (error) {
    submit.result = error.response?.data?.msg || error.message || '提交申诉失败'
  } finally {
    submit.loading = false
  }
}
</script>

<style scoped>
.v-card__title {
  padding-bottom: 0.5rem;
}

.v-divider {
  border-color: rgba(0, 0, 0, 0.1);
}

.body {
  margin: 20px 0;
}

.preview-card {
  position: relative;
  overflow: hidden;
  transition: 0.3s;
}

.preview-card:hover {
  transform: translateY(-5px);
}
</style>
