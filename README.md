# Scripts

个人脚本集合。

| 文件 | 说明 | 安装 |
|---|---|---|
| `pdddk/pdddk_loon.lpx` | 拼多多 App 每日打卡 + 消费券点亮（基于 Qx `pdddk.js` v1.2.0 适配 Loon，自动抓 CK） | [安装插件](https://raw.githubusercontent.com/justin0406/Scripts/main/pdddk/pdddk_loon.lpx) |
| `cmcc/cmcc_sign_loon.lpx` | 中国移动 App：去广告净化 + 每日多账号签到（Loon 统一插件，吸收自 Tag36/Surge；App 内「我的 → 我的服务 → 净化设置」） | [安装插件](https://raw.githubusercontent.com/justin0406/Scripts/main/cmcc/cmcc_sign_loon.lpx) |
| `cmcc/cmcc.sgmodule` | 中国移动 App：去广告净化 + 每日多账号签到（Surge 统一模块，脚本自托管） | [安装模块](https://raw.githubusercontent.com/justin0406/Scripts/main/cmcc/cmcc.sgmodule) |
| `raccoon2api/raccoon_claim.user.js` | 小浣熊（xiaohuanxiong.com）每日积分免登录领取：配合 raccoon2api-hub 面板一次性票据，自动代入该账号 Cookie 并打开官方领取页（验证码仍需手动过；Stay / Tampermonkey / Violentmonkey 通用） | [安装脚本](https://raw.githubusercontent.com/justin0406/Scripts/main/raccoon2api/raccoon_claim.user.js) |
| `cloud139.js` | 中国移动云盘（139 云盘）自动任务，已修复 JWT 登录端点；仅支持 Surge / Loon / Stash / Egern / Shadowrocket / Quantumult X 等代理脚本环境，不支持 Node.js 直接运行（无 fetch-cookie 等 npm 依赖） | 由订阅引用 |
| `ty_netdisk_checkin.py` | 天翼云盘每日签到（青龙脚本，读取环境变量 `TY_USERNAME`/`TY_PASSWORD`；已适配 2026-12 wap 登录页 v5.0，公钥从 `encryptConf.do` 获取；日志/通知默认账号脱敏，`TY_DEBUG=1` 才输出原文） | 青龙任务执行，依赖 `rsa`、`requests` |

> `cloud139.js` 自 `justin0406/Rules` 迁移而来。
>
> 烧饼论坛自动签到脚本已迁移至 [`justin0406/sb-checkin`](https://github.com/justin0406/sb-checkin)。
