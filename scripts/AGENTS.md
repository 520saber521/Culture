# 仓库级脚本与地理构建规约（`scripts`）

本规约适用于仓库根目录 `scripts/` 下的本地联调启动脚本与 Python 地理水系数据处理/测试脚本。

---

## 1. 脚本清单与职责

- `dev.mjs`：根目录 `npm run dev` 入口，先探测 `127.0.0.1:8787/api/health` 与 `127.0.0.1:3000/` 存活状态（并识别旧版未配置 API 提示冲突），再按需并发拉起 `dev:api` 与 `dev:web` 并转发 `SIGINT` / `SIGTERM` 清理子进程。
- `extract-atlas-hydro.py`、`build-atlas-hydro.py`、`build-atlas-water.py`、`build-atlas-ocean.py`：基于 `apps/web/src/data/atlas/` 中的源地理数据生成江苏省水系、太湖岛屿、河网流向与海面距离场资产。
- `test-atlas-water.py`：基于 `unittest` + `shapely` 的地理拓扑回归测试（校验 13 市多边形合法性、陆地挖空无重叠、太湖 60 座干岛、长江岸线约束、河网流向单调性与覆盖量级）。

---

## 2. 编写与安全约束

1. **跨平台兼容**：`dev.mjs` 等 Node 脚本必须兼容 Windows（`npm.cmd`）与 POSIX 环境，禁止写死绝对路径或依赖 Bash 专属命令。
2. **可复现与校验和**：地理构建脚本读取和写入的路径必须相对 `Path(__file__).resolve().parents[1]` 计算；更新上游数据源后须同步更新 `apps/web/src/data/atlas/water-source-checksums.json` 与 `water-sources.md`。
3. **脚本安全**：
   - Python 与 Node 脚本禁止使用 `eval` / `exec` / `shell=True` 拼接不可信用户输入。
   - 禁止在脚本中硬编码任何外部服务密钥或本地个人目录路径；临时抓包、日志与中间产物只能写入被 `.gitignore` 忽略的 `tmp/` 或 `output/`。
4. **禁止将 `__pycache__/*.pyc` 提交到 Git**（`.gitignore` 已忽略，清理缓存后勿强制 `git add -f`）。

---

## 3. 验证命令

- 修改 `dev.mjs` 后检查语法：`node --check scripts/dev.mjs`
- 修改地理构建脚本或水系数据后运行拓扑回归测试（需安装 `shapely`）：`python scripts/test-atlas-water.py`
