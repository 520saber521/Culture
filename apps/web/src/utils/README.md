# `apps/web/src/utils` 工具层说明

本目录承载前端与后端 API 通信、会话令牌刷新、文化护照状态与导出、详情路由恢复及通用辅助函数。

## 实际目录结构

```text
apps/web/src/utils/
├── api/
│   ├── request.js         # 统一 fetch 封装、Bearer 令牌注入、401 并发共享刷新（pendingRefresh）
│   ├── index.js           # 认证、城市、传统艺术、作品、收藏、评论、搜索、创作者与后台 API 聚合
│   ├── heritage.js        # 非遗文化列表/详情/分类接口封装
│   ├── art.js             # 传统艺术列表/详情接口封装
│   ├── celebrity.js       # 历史名人列表/详情接口封装
│   └── news.js            # 文化动态列表/详情接口封装
├── constants/index.js     # 路由路径、分类、主题与配置常量
├── helpers/index.js       # 日期、字符串、数组、防抖节流、深拷贝等通用工具
├── storage/index.js       # localStorage / sessionStorage 封装与用户/画室/偏好存储
├── culturePassport.js     # 十三市文化护照印章与深游进度纯函数计算、记录合并与容错
├── passportPrint.js       # 城市纪念卡与十三城足迹长图 Canvas PNG 导出
├── useDetailRoute.js      # `?id=` 详情直达与刷新恢复组合式函数（区分静态 ID 与数字 ID）
├── usePassport.js         # 护照响应式状态、游客足迹导入与 `POST /api/passport/sync` 同步
└── README.md              # 本说明文件
```

## 核心开发约束

1. **所有业务网络请求必须走 `api/request.js`**：复用 `VITE_API_BASE_URL` 解析、FormData 边界自动处理与并发 401 令牌轮换逻辑；禁止在视图层自行硬编码后端域名。
2. **存储容错**：读取 `localStorage` / `sessionStorage` 必须做好 `try/catch` 兜底，隐私模式或损坏 JSON 不得阻断页面渲染（参见 `usePassport.js` 与 `storage/index.js`）。
3. **测试要求**：修改本目录任意工具模块时，须同步维护 `apps/web/src/utils/__tests__/` 与 `apps/web/src/data/atlas/passport.test.mjs` 对应单元测试，并通过根目录 `npm test`。
