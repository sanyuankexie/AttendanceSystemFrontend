import { reactive } from 'vue'

const store = {
    state: reactive({
        student: {
            id: localStorage.getItem('id') || '',
            name: localStorage.getItem('name') || '',
            isLogin: localStorage.getItem('isLogin') === 'true',
            logined: Boolean(localStorage.getItem('id'))
        },
    }),
    setLogin(val) {
        this.state.student.id = val.id
        this.state.student.name = val.name
        this.state.student.isLogin = true
        this.state.student.logined = true

        localStorage.setItem('id', val.id)
        localStorage.setItem('name', val.name)
        localStorage.setItem('isLogin', 'true')
    },
    setLogOut() {
        // 签退后保留学号，仍可查询个人记录。
        this.state.student.name = ''
        this.state.student.isLogin = false

        localStorage.removeItem('name')
        localStorage.setItem('isLogin', 'false')
    },
}

export default store