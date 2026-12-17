# Cultural Web

江苏文化传承与创新平台的 Vue 3 前端，使用 Vite、Vue Router 和 Element Plus。

首页使用视频轮播和十三市立体文化图鉴。地图在进入图鉴时加载，主路径无需地图服务密钥。专题和图库使用 `?id=` 直达详情，图鉴使用 `?atlas=1&city=suzhou&item=suzhou-kunqu`。从图鉴进入画室会保留条目来源，公开发布后可从作品详情返回图鉴。正式环境的 `/admin/news` 支持编辑和审核分工。

## 本地运行

从仓库根目录执行：

```bash
npm run install:all
npm run dev:web
```

开发环境默认请求 `http://localhost:8787/api`。如需连接远程 API，可设置：

```text
VITE_API_BASE_URL=https://你的后端域名/api
```

生产构建：

```bash
npm run build:web
```

辅助脚本位于 `scripts/`：`npm run crawl:images` 下载图库素材，`npm run serve:dist` 预览已构建的静态文件。
