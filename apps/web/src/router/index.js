// src/router/index.js
import { createRouter, createWebHistory } from 'vue-router';

// 1. 导入页面组件
import { pavilions } from '../data/atlas/pavilions.js'
import HomeView from '../views/HomeView.vue';

// 2. 定义路由规则
const routes = [
    { path: '/', component: HomeView }, // 访问根路径时，显示 HomeView
    { path: '/feiyi', component: () => import('../views/FeiyiView.vue') },
    ...Object.values(pavilions).map(pavilion => ({
        path: pavilion.path, meta: { pavilion }, props: { pavilion },
        component: () => import('../views/CityPavilion.vue'),
    })),
    { path: '/pavilion', name: 'pavilion-index', component: () => import('../views/PavilionIndex.vue') },
    { path: '/pavilion/:city', redirect: '/pavilion' },
    { path: '/passport', component: () => import('../views/PassportView.vue') },
    { path: '/culture', component: () => import('../views/CultureLibraryView.vue') },
    { path: '/design', component: () => import('../views/AiDesignView.vue') },
    { path: '/works', component: () => import('../views/WorksView.vue') },
    { path: '/login', component: () => import('../views/LoginView.vue') },
    { path: '/recover', component: () => import('../views/AccountRecoveryView.vue') },
    { path: '/profile/recovery', component: () => import('../views/AccountRecoveryView.vue'), props: { setup: true }, meta: { requiresAuth: true } },
    { path: '/creators/:id', component: () => import('../views/CreatorView.vue') },
    {
        path: '/profile',
        component: () => import('../views/ProfileView.vue'),
        meta: { requiresAuth: true } // 需要登录才能访问
    },
    { path: '/celebrities', component: () => import('../views/JiangsuCelebritiesView.vue') },
    { path: '/traditional-arts', component: () => import('../views/TraditionalArtsView.vue') },
    { path: '/intangible-heritage', component: () => import('../views/IntangibleHeritageView.vue') },
    { path: '/gallery', component: () => import('../views/GalleryView.vue') },
    { path: '/news', component: () => import('../views/NewsView.vue') },
    { path: '/admin', component: () => import('../views/AdminView.vue'), meta: { requiresAuth: true } },
    { path: '/admin/news', component: () => import('../views/NewsEditorView.vue'), meta: { requiresAuth: true } }
];

// 3. 创建并导出路由实例
const router = createRouter({
    history: createWebHistory('/'),
    routes,
    scrollBehavior(to, from, savedPosition) {
        if (savedPosition) return savedPosition;
        // The pavilion focuses and scrolls to the requested exhibit on mount.
        if (to.meta.pavilion && to.query.exhibit) return;
        if (to.path !== from.path) return { top: 0 };
    }
});

// 4. 添加路由守卫
router.beforeEach((to, from, next) => {
    // 检查是否需要登录
    if (to.matched.some(record => record.meta.requiresAuth)) {
        // 检查是否已登录
        const isLogin = localStorage.getItem('isLogin') === 'true';
        if (!isLogin) {
            // 未登录，重定向到登录页面
            next({
                path: '/login',
                query: { redirect: to.fullPath }
            });
        } else {
            // 已登录，继续访问
            next();
        }
    } else {
        // 不需要登录的页面，直接访问
        next();
    }
});

const siteTitle = document.title
router.afterEach((to, from, failure) => {
    if (failure) return
    if (to.name === 'pavilion-index') {
        document.title = '十三城数字展馆 · 江苏文创'
        return
    }
    const hall = to.meta.pavilion
    const city = to.path === '/' && to.query.atlas === '1' && pavilions[to.query.city]
    document.title = hall ? hall.title + ' · ' + hall.name + '数字展馆 · 江苏文创'
        : city?.name ? city.name + '城市展场 · 江苏文创' : siteTitle
})

export default router;
