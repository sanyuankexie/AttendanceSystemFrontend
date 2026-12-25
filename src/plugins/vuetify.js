import 'vuetify/styles'
import { createVuetify } from 'vuetify'
import { aliases, mdi } from 'vuetify/iconsets/mdi-svg'

export default createVuetify({
    defaults: {
        VTextField: { variant: 'underlined' },
        VSelect: { variant: 'underlined' },
    },
    icons: {
        defaultSet: 'mdi',
        aliases,
        sets: { mdi },
    },
    theme: {
        themes: {
            light: { colors: { primary: '#1976D2' } },
            dark: { colors: { primary: '#2196F3' } },
        },
    },
})
