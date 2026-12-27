# Supabase 数据库与 Edge Function 规约（`apps/api/supabase`）

本规约适用于 `apps/api/supabase/migrations/` 下的 PostgreSQL 迁移脚本与 `apps/api/supabase/functions/` 下的 Supabase Edge Functions。

---

## 1. 目录职责

- `migrations/`：按文件名时间戳严格有序执行的 PostgreSQL DDL、RLS 策略、RPC 事务函数、视图、初始文化目录数据与检索索引（当前共 14 份，从 `001_initial_schema.sql` 至 `20261227000000_search_trgm_indexes.sql`）。
- `functions/cleanup-work-images/index.ts` 与 `functions/_shared/cleanup-work-images.js`：孤立作品图片定时清理 Edge Function 及其可独立测试的共享核心逻辑。
- `config.toml`：本地 Supabase CLI 项目配置。

---

## 2. 数据库变更与安全硬约束

1. **迁移只追加、不篡改**：
   - 严禁修改已经发布或提交的历史迁移文件；任何表结构、索引、权限或函数修正必须新建 `YYYYMMDDHHMMSS_<descriptive_name>.sql`。
   - 每次新增迁移后，必须同步更新根目录 [README.md](../../../README.md)、[apps/api/README.md](../README.md) 与 [docs/product/PRD.md](../../../docs/product/PRD.md) 中的最新迁移文件名说明。
2. **RLS 与函数/视图最小权限（`SEC-01` 红线）**：
   - 所有 `public` schema 业务表必须开启 Row Level Security（`enable row level security`）。
   - 所有仅供服务端 API 调用的 PostgreSQL 函数（如 `toggle_like`、`toggle_collection`、`increment_counter`、`reserve_ai_generation`、`get_operational_metrics`、`merge_passport`、`change_staff_role`、`review_content_report`）与内部视图（`visible_collections`、`search_catalog`）**必须显式执行**：
     ```sql
     revoke all on function public.<fn>(...) from public, anon, authenticated;
     grant execute on function public.<fn>(...) to service_role;
     ```
     绝不可仅 `revoke from public`（Supabase 默认会向 `anon`、`authenticated` 单独授予权限）。
   - 函数定义必须显式设置 `set search_path = public` 防止 search_path 劫持。
3. **原子事务与并发安全**：
   - 涉及权限变更（`change_staff_role`）、举报处理（`review_content_report`）的操作必须将行级锁检查（`for share` / `for update`）、业务状态更新与 `operation_logs` 写入置于同一数据库事务中，冲突时返回 `false` 而非静默覆盖。
   - 互动计数切换（点赞/收藏）必须做好同键并发串行化与唯一约束保护，防止并发重复写入报错（参见 `DATA-02`）。
4. **检索索引与性能（`PERF-01`）**：
   - 面向公共子串模糊检索的列使用带公开可见过滤条件（`where status = 1 and deleted = false` 等）的局部 GIN `pg_trgm` 索引，控制索引体积并避免大表顺序扫描。
5. **私有 Storage 与清理鉴权**：
   - `user-works` 与 `ai-generations` 桶必须保持私有（`public = false`），访问仅通过服务端签发短期签名链接。
   - `cleanup-work-images` Edge Function 必须校验 `x-cleanup-run` 对应 `work_image_cleanup_runs` 中的一次性未过期运行 ID 并消费删除，严禁放开匿名无鉴权触发。

---

## 3. 验证要求

- 修改 `functions/_shared/cleanup-work-images.js` 后，必须运行：`node --test apps/api/test/cleanup-work-images.test.js`。
- 新增函数或视图权限变更后，必须在目标/隔离 PostgreSQL 实例中使用 [docs/technical/首轮联调与发布检查.md](../../../docs/technical/%E9%A6%96%E8%BD%AE%E8%81%94%E8%B0%83%E4%B8%8E%E5%8F%91%E5%B8%83%E6%A3%80%E6%9F%A5.md) 提供的只读 `has_function_privilege` / `has_table_privilege` SQL 验证 `anon=false, authenticated=false, service_role=true`。
