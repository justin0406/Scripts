# Scripts

个人脚本集合。

| 文件 | 说明 | 安装 |
|---|---|---|
| `pdddk/pdddk_loon.lpx` | 拼多多 App 每日打卡 + 消费券点亮（基于 Qx `pdddk.js` v1.2.0 适配 Loon，自动抓 CK） | [安装插件](https://raw.githubusercontent.com/justin0406/Scripts/main/pdddk/pdddk_loon.lpx) |
| `cmcc/cmcc_sign_loon.lpx` | 中国移动 App「签到有礼」Loon 插件：基于 Qx `cmcc_sign.js` 适配，自动抓 CK、每日签到、领取累计奖励 | [安装插件](https://raw.githubusercontent.com/justin0406/Scripts/main/cmcc/cmcc_sign_loon.lpx) |
| `cloud139.js` | 中国移动云盘（139 云盘）自动任务，已修复 JWT 登录端点 | 由订阅引用 |
| `ty_netdisk_checkin.py` | 天翼云盘每日签到（青龙脚本，读取环境变量 `TY_USERNAME`/`TY_PASSWORD`；已适配 2026-12 wap 登录页 v5.0，公钥从 `encryptConf.do` 获取） | 青龙任务执行，依赖 `rsa`、`requests` |

> `cloud139.js` 自 `justin0406/Rules` 迁移而来。
>
> 烧饼论坛自动签到脚本已迁移至 [`justin0406/sb-checkin`](https://github.com/justin0406/sb-checkin)。
