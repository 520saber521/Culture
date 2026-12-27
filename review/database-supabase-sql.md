# Supabase PostgreSQL 迁移、RLS 与清理任务评审规范

> 适用范围：`apps/api/supabase/migrations/**`、`apps/api/supabase/functions/**`、`apps/api/supabase/config.toml`
> 参考规约：[apps/api/supabase/AGENTS.md](../apps/api/supabase/AGENTS.md)、[docs/technical/首轮联调与发布检查.md](../docs/technical/%E9%A6%96%E8%BD%AE%E8%81%94%E8%B0%83%E4%B8%8E%E5%8F%91%E5%B8%83%E6%A3%80%E6%9F%A5.md)

---

## 检查清单与判定标准

| 编号 | 级别 | 检查项 | 合格判定标准 |
| :---: | :---: | :--- | :--- |
| `DB-01` | P0 | 迁移只追加不改写 | 严禁编辑已提交/已上线的历史 `.sql` 文件；新变更按 `YYYYMMDDHHMMSS_<name>.sql` 命名并保持幂等（`create ... if not exists` / `create or replace function`） |
| `DB-02` | P0 | 业务表强制开启 RLS | 所有 `public` schema 业务表均执行 `alter table ... enable row level security;`；私密数据（如 `passport_marks`、`ai_generations`、私密 `user_works`、`operation_logs`、`content_reports`）不得对 `anon` 开放读取策略 |
| `DB-03` | P0 | 服务端函数与内部视图权限回收（`SEC-01`） | 凡供后端服务端调用的函数和内部视图（`visible_collections`、`search_catalog`、`change_staff_role`、`review_content_report`、`toggle_like`、`toggle_collection`、`reserve_ai_generation`、`increment_counter`、`get_operational_metrics`、`merge_passport`），必须显式 `revoke all ... from public, anon, authenticated;` 且仅 `grant ... to service_role;` |
| `DB-04` | P0 | SQL 函数 `search_path` 固化 | 所有自定义 PL/pgSQL 函数声明 `set search_path = public`（尤其是 `security definer` 函数），并对所有动态表/列引用显式加 `public.` 前缀，防止 search_path 劫持 |
| `DB-05` | P1 | 管理变更与日志同事务原子性 | 角色调整、举报审核等敏感操作必须在单个数据库函数内使用 `for share` / `for update` 行锁校验前置条件，并在同一事务写入 `operation_logs`；并发冲突时返回 `false` 而非覆盖已有决定 |
| `DB-06` | P1 | 并发写与可见性一致性（`DATA-01` / `DATA-02`） | 点赞/收藏切换具备同键事务串行化保护，并发重复提交不触发未捕获唯一约束 400/500；收藏分页须在数据库侧联结可见目标（`visible_collections`），保证 `total` 与返回 `records` 严格一致 |
| `DB-07` | P2 | 模糊检索与高频查询索引（`PERF-01`） | 面向前端 `ILIKE '%...%'` 的公开文本搜索列应配套带可见过滤条件的局部 GIN `pg_trgm` 索引，避免大表全表顺序扫描（`Seq Scan`） |
| `DB-08` | P0 | 私有 Storage 桶与 Edge Function 一次性鉴权 | `user-works` 与 `ai-generations` 保持 `public = false`；`cleanup-work-images` Edge Function 必须核验并原子消费 `x-cleanup-run` 对应未过期运行记录，无有效 header 必须返回 401/403 |

---

## 正反示例

### 示例 1：服务端独占函数授权（`DB-03` / `DB-04` / `SEC-01`）

```sql
-- ❌ 不合格：仅 revoke from public（Supabase 默认仍允许 anon/authenticated 执行），且未固定 search_path
create or replace function public.review_content_report(p_actor bigint, p_report bigint, p_action text)
returns boolean language plpgsql security definer as $$ ... $$;
revoke all on function public.review_content_report(bigint, bigint, text) from public;

-- ✅ 合格：固定 search_path，显式撤销 public/anon/authenticated，仅授权 service_role
create or replace function public.review_content_report(p_actor bigint, p_report bigint, p_action text)
returns boolean language plpgsql security invoker set search_path = public as $$ ... $$;
revoke all on function public.review_content_report(bigint, bigint, text) from public, anon, authenticated;
grant execute on function public.review_content_report(bigint, bigint, text) to service_role;
```

### 示例 2：局部 `pg_trgm` 索引（`DB-07` / `PERF-01`）

```sql
-- ✅ 合格：与公开查询过滤条件严格一致的局部索引，兼顾命中率与体积
create index if not exists idx_user_works_title_trgm
  on public.user_works using gin (title gin_trgm_ops)
  where status = 1 and deleted = false and is_public = 1;
```
