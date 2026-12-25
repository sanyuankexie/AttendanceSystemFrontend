import { createRouter, createWebHashHistory } from 'vue-router'
import Home from '../views/Home.vue'
import store from '../store/store'

const routes = [{
        path: '/',
        name: 'Home',
        component: Home,
    },
    {
        path: '/rank',
        name: 'Rank',
        meta: { requiresAuth: true },
        component: () =>
            import('../views/Rank.vue'),
    },
    {
        path: '/old-man-rank',
        name: 'OldManRank',
        meta: { requiresAuth: true },
        component: () =>
            import('../views/OldManRank.vue')
    },
    {
        path: '/record',
        name: 'Record',
        component: () =>
            import('../views/Record.vue')
    },
    {
        path: '/appeal/:id?',
        name: 'Appeal',
        component: () => import('../views/Appeal.vue')
    },
    {
        path: '/about',
        name: 'About',
        // route level code-splitting
        // this generates a separate chunk (about.[hash].js) for this route
        // which is lazy-loaded when the route is visited.
        meta: { requiresAuth: true },
        component: () =>
            import('../views/About.vue'),
    },
]

const router = createRouter({
    history: createWebHashHistory(),
    routes,
})

router.beforeEach(to => {
    if (to.meta.requiresAuth && !store.state.student.logined) {
        alert('请先签到')
        return '/'
    }
})

export default router