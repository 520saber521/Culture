import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import './styles/brand.css';
import mediaGuard from './directives/mediaGuard';

createApp(App).use(router).directive('media-guard', mediaGuard).mount('#app');
