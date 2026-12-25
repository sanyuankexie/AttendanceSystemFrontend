import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'

export default [
  { ignores: ['dist/**', 'playwright-report/**', 'test-results/**'] },
  js.configs.recommended,
  ...vue.configs['flat/essential'],
  { files: ['*.js', 'tests/**/*.js'], languageOptions: { globals: globals.node } },
  {
    files: ['src/**/*.{vue,js}'],
    languageOptions: { globals: globals.browser },
    rules: { 'vue/multi-word-component-names': 'off' }
  }
]
