// src/router/index.js
import { createRouter, createWebHistory } from 'vue-router';

// 1. 导入页面组件
import HomeView from '../views/HomeView.vue';

// 2. 定义路由规则
const routes = [
    { path: '/', component: HomeView }, // 访问根路径时，显示 HomeView
    { path: '/feiyi', component: () => import('../views/FeiyiView.vue') },
    { path: '/pavilion/xuzhou', component: () => import('../views/XuzhouPavilion.vue') },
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

export default router;
