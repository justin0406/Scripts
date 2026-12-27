# 拼多多打卡（Loon）

基于 [`ZenmoFeiShi/Qx`](https://github.com/ZenmoFeiShi/Qx) 的 `pdddk.js` v1.2.0（2026-12-21），增加 Loon API 兼容层（`$prefs` / `$task.fetch` / `$notify` → Loon API，并补 `clearTimeout` 缺失保护），业务逻辑与原版一致。

## 文件

- `pdddk_loon.js`：Qx 原脚本 + Loon 兼容层
- `pdddk_loon.lpx`：Loon 插件配置（3 条抓 CK 规则 + 每天 08:18 cron + MITM）

## 安装

在 Loon 中通过 URL 导入插件：

```
https://raw.githubusercontent.com/justin0406/Scripts/main/pdddk/pdddk_loon.lpx
```

要求 Loon ≥ 3.5.1(983)。

## 使用

1. 确认 Loon MITM 已开启并信任证书，hostname 包含 `m.pinduoduo.net`、`api.pinduoduo.com`、`mobile.yangkeduo.com`。
2. 打开拼多多 App → 百亿补贴会员页/打卡页逛一下，应弹「拼多多打卡 · CK 获取成功」。
3. 每天 08:18 自动执行每日打卡 + 消费券点亮；也可在 Loon 脚本列表手动运行「拼多多打卡」。
4. 如果没抓到 CK，打开拼多多 App 的百亿补贴/打卡/消费券页面一次，再去 Loon 日志查看 `[拼多多打卡]`。

## 功能

- 拼多多每日打卡（`bybt_point`）
- 消费券点亮任务（`special-sale-coupon`）

## 说明

- 仅抓取网页域（如 `m.pinduoduo.net`）的 Cookie 到 `cookies` 桶；`api.pinduoduo.com` 的 Cookie 明确忽略（不再维护只写不读的 `apiCookies` 桶，旧状态中的该桶会在下次抓取时清理）。
- 原脚本：<https://github.com/ZenmoFeiShi/Qx/blob/main/pdddk.js>
- 插件写法参考：<https://github.com/csjoyxy/loon-scripts>
- 本适配版仅用于 Loon；Quantumult X 请直接使用 Qx 原脚本。
