# raccoon2api 免登录领取脚本

`raccoon_claim.user.js` 是 `raccoon2api-hub` 的 `raccoon_stay.py` 中 `TEMPLATE` 的**固定生产源兜底副本**
（`__GATEWAY_ORIGIN__` → `https://raccoon.343177.xyz`，即脚本内的 `GATEWAY`）。

- **唯一真源**：`raccoon2api-hub/raccoon_stay.py` 的 `TEMPLATE`（以及 `DEFAULT_ORIGIN`）。
- **推荐安装方式**：从 hub 网关动态下发的 `/claim/stay.user.js`（按请求来源渲染 origin，随 hub 更新，无需手动同步本仓）。
- 本文件仅作为 hub 不可用/离线时的固定生产源备份；契约（`GET /claim/bm/<ticket>` 返回 `{ok,uid,token}`、票据字符集、CORS Origin）以 hub 为准。

## 同步与校验（离线）

1. 把 hub `raccoon_stay.py` 的 `TEMPLATE` 原样复制到 `test/fixtures/raccoon_claim.hub_template.js`（保留 `__GATEWAY_ORIGIN__` 占位符）。
2. 用 `DEFAULT_ORIGIN` 替换占位符生成 `raccoon_claim.user.js`；若 hub 的 `DEFAULT_ORIGIN` 变了，同时改脚本里的生产 origin 与本目录说明。
3. 跑校验：

```sh
node --test test/raccoon-claim.test.mjs
# 本机有 raccoon2api-hub 检出时可直接对照真源（无需联网）：
RACCOON_HUB_DIR=/path/to/raccoon2api-hub node --test test/raccoon-claim.test.mjs
```

测试会检查：`raccoon_claim.user.js` 与模板 fixture 逐字一致；若通过 `RACCOON_HUB_DIR` 或相邻目录找到
`raccoon2api-hub/raccoon_stay.py`，再校验 fixture 与 hub `TEMPLATE` / `DEFAULT_ORIGIN` 一致（找不到则跳过真源对照，仅保留 fixture 校验）。
