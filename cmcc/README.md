# 中国移动 App：净化 + 多账号签到

吸收自 [Tag36/Surge](https://github.com/Tag36/Surge) 的 `cmcc.sgmodule` 统一模块（2026-12-27 抓取，`cmcc-ad-clean.js` v1.3.1 / `cmcc_sign.js` v1.1.0），脚本自托管于本仓库，并额外提供 Loon 统一插件。原作者：[ZenMoFeiShi/Qx](https://github.com/ZenmoFeiShi/Qx)、[ccyykk666](https://github.com/ccyykk666)、[Tag36/Surge](https://github.com/Tag36/Surge)。

## 文件

| 文件 | 说明 |
|---|---|
| `cmcc-ad-clean.js` | **生成产物**：App 去广告净化 + 「我的 → 我的服务 → 净化设置」页面与设置接口（单源 `src/cmcc/ad-clean.js` + 共享 `src/cmcc/crypto.js`） |
| `cmcc_sign.js` | **生成产物**：多账号签到 Surge 版（单源 `src/cmcc/sign-core.js` + `sign-adapter-surge.js`；供 Surge 模块引用） |
| `cmcc_sign_loon.js` | **生成产物**：多账号签到 Loon 版（同一业务核心 + `sign-adapter-loon.js`；`timeout` 毫秒、`$httpClient` 关闭自动重定向/自动 Cookie 后手动跟随，且额外带 Paperclip `cmcc_login` 模板同步钩子） |
| `cmcc.sgmodule` | Surge 统一模块（净化 + 签到 + App 内设置；仅脚本地址改指本仓库） |
| `cmcc_sign_loon.lpx` | Loon 统一插件（净化 + 签到 + App 内设置；文件名沿用旧版，装过旧签到插件的更新同一 URL 即升级） |

## 构建（单源生成）

`cmcc-ad-clean.js`、`cmcc_sign.js`、`cmcc_sign_loon.js` 都是 `src/cmcc/` 单源经 `tools/build.mjs` 生成的产物，**不要直接改产物**：

```sh
node tools/build.mjs            # 重新生成三个脚本
node tools/build.mjs --check    # 校验产物与单源一致（漂移退出 1）
```

- 加密栈唯一真源 `src/cmcc/crypto.js`（三个产物内联同一份）；签到业务核心 `src/cmcc/sign-core.js` 双版本共享。
- Surge / Loon 签到脚本仅头注释与兼容层不同；Loon 兼容层包含 `cmccOnAutoLoginCaptured`（同步 Paperclip `cmcc_login`），Surge 版为同名空实现以保持核心单源。
- 上游参考 [Tag36/Surge](https://github.com/Tag36/Surge)（2026-12-27，commit `c48cac0`）：上游更新时把差异合入 `src/cmcc/` 对应源码后重新生成并跑测试，不再直接覆盖产物，也不承诺与上游逐字节一致。
- 脱敏捕获 fixture 回归见 `test/fixtures/sanitized/` 与 `test/fixtures-regression.test.mjs`；构建漂移见 `test/build-drift.test.mjs`。

## 安装

**Surge**（模块 URL）

```
https://raw.githubusercontent.com/justin0406/Scripts/main/cmcc/cmcc.sgmodule
```

**Loon**（≥ 3.5.1(983)）

```
https://raw.githubusercontent.com/justin0406/Scripts/main/cmcc/cmcc_sign_loon.lpx
```

> 旧的 Loon 插件（仅签到）安装地址不变，更新插件即可升级为统一版；插件参数会新增净化与抓包开关。不要同时启用其他中国移动去广告/签到模块，避免规则重复。

## 使用

1. 开启 MITM 并信任证书，hostname 需包含 `wx.10086.cn`、`client.app.coc.10086.cn`、`h.app.coc.10086.cn`（两个配置里都已写好）。
2. 打开中国移动 App → 我的 → 我的服务 → **净化设置**：开关去广告净化、每日签到、签到 CK 抓包、首页顶部栏 6 个入口、底栏 AI/视频；查看或清空已保存的签到账号。
3. 抓签到 CK：进入 App → 我的 → 签到有礼活动页一次（多账号逐个登录对应手机号各进一次），收到「账号 N · CK 已获取」通知即完成；之后可在「净化设置」关闭「开启签到 CK 抓包」。
4. 每天 08:05 自动多账号签到（失败才刷新 CK 并重试）；也可在 Surge / Loon 脚本列表手动运行「中国移动签到」。

## 参数（模块 / 插件设置界面）

| 参数 | 默认 | 说明 |
|---|---|---|
| `capture` | `true` | 签到 CK 抓包开关 |
| `HideTopFamily` | `false` | 隐藏首页顶部「爱家」 |
| `HideTopAge` | `false` | 隐藏首页顶部「网龄」 |
| `HideTopPhone` | `false` | 隐藏首页顶部「手机」 |
| `HideTopNearby` | `false` | 隐藏首页顶部「附近厅」 |
| `HideTopAI` | `false` | 隐藏首页顶部「AI 尝鲜」 |
| `HideTopEnterprise` | `false` | 隐藏首页顶部「政企」 |
| `HideBottomAI` | `true` | 隐藏底部 AI / 灵犀入口 |
| `HideBottomVideo` | `false` | 隐藏底栏「视频 / 探索 / 娱乐」 |

App 内「净化设置」保存的开关（含 `EnableAdClean`、`EnableSign`、`SignCapture`）优先于模块/插件参数；点「恢复默认」可清除 App 内保存的覆盖。

## 说明

- 净化脚本会对接口响应做 AES 解密 / 改写 / 再加密并重算 `r-token` 签名，依赖 `client.app.coc.10086.cn`、`h.app.coc.10086.cn` 的 MITM；Loon 版用 `mock-response-body` 内嵌 3 张 PNG 图标（与 Surge `[Map Local]` 的 base64 完全一致）。
- 设置页 `/cmccpure/settings` 为只读 GET；写接口 `/cmccpure/save`、`/reset`、`/clear_sign` 仅接受 POST（GET 返回 405）。
- 签到状态存于持久化键 `cmcc_sign_qx_v1`（多账号 v2 结构），净化设置存于 `CMCC_PURE_SETTINGS`；Surge 与 Loon 各自在本机存储，互不影响；Loon 抓包时同时把 autoLogin 模板按手机号同步到 Paperclip 的 `cmcc_login`（仅 Loon 版兼容层钩子执行，Surge 版不写）。
- Loon 兼容层的 `$task.fetch` 按 fetch 语义跟随重定向（301/302 的 POST 改 GET 去体、303 改 GET、307/308 保留方法与请求体，上限 5 跳），维护 Cookie Jar 并把 Set-Cookie 注入下一跳；单测见根目录 `test/cmcc-loon-fetch.test.mjs`。
- 自托管范围：仅将上游 `script-path` 改到本仓库；本地修复（审计项）只修改 `src/cmcc/` 单源后构建，产物头注释带构建说明与上游基线 commit，不再与上游逐字节一致。上游参考：<https://github.com/Tag36/Surge>（2026-12-27，commit `c48cac0`）。
- 仅用于本人设备、本人账号。
