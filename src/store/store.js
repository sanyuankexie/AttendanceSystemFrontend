import { reactive } from 'vue'

function readItem(key) {
    try {
        return localStorage.getItem(key)
    } catch {
        return null
    }
}

function writeItem(key, value) {
    try {
        localStorage.setItem(key, String(value))
    } catch {
        // Ignore storage errors in restricted browser contexts.
    }
}

function deleteItem(key) {
    try {
        localStorage.removeItem(key)
    } catch {
        // Ignore storage errors in restricted browser contexts.
    }
}

const store = {
    state: reactive({
        student: {
            id: readItem('id') || '',
            name: readItem('name') || '',
            isLogin: readItem('isLogin') === 'true',
            logined: Boolean(readItem('id'))
        },
    }),
    setLogin(val) {
        this.state.student.id = val.id
        this.state.student.name = val.name
        this.state.student.isLogin = true
        this.state.student.logined = true

        writeItem('id', val.id)
        writeItem('name', val.name)
        writeItem('isLogin', 'true')
    },
    setLogOut() {
        // 签退后保留学号，仍可查询个人记录。
        this.state.student.name = ''
        this.state.student.isLogin = false

        deleteItem('name')
        writeItem('isLogin', 'false')
    },
}

export default store