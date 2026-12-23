# 中国移动签到（Loon）

基于 [`ZenmoFeiShi/Qx`](https://github.com/ZenmoFeiShi/Qx) 的 `cmcc_sign.js` v1.0.1（2026-12-23），只加了 Loon API 兼容层（`$prefs` / `$task.fetch` / `$notify` → Loon API），未改业务逻辑。

## 文件

- `cmcc_sign_loon.js`：Qx 原脚本 + Loon 兼容层
- `cmcc_sign_loon.lpx`：Loon 插件配置（6 条抓取规则 + cron + MITM）

## 安装

在 Loon 中通过 URL 导入插件：

```
https://raw.githubusercontent.com/justin0406/Scripts/main/cmcc/cmcc_sign_loon.lpx
```

要求 Loon ≥ 3.5.1(983)。

## 使用

1. 确认 Loon MITM 已开启并信任证书，hostname 包含 `wx.10086.cn`、`client.app.coc.10086.cn`。
2. 打开中国移动 App → 我的 → 签到有礼，进入活动页一次，出现「中国移动签到 · CK 已获取」通知。
3. 之后每天 8:05 自动签到并领取累计奖励；也可在 Loon 脚本列表手动运行「中国移动签到」。

> v1.0.1 起优先直接签到，只有 CK 失效时才刷新 CK 并重试；接口下发的会话 Cookie 会同步更新。

## 说明

- 原脚本：<https://github.com/ZenmoFeiShi/Qx/blob/main/cmcc_sign.js>
- 适配版仅用于 Loon；Quantumult X 请直接使用 Qx 原脚本。
