# Scripts

个人脚本集合。

| 文件 | 说明 | 安装 |
|---|---|---|
| `pdddk/pdddk_loon.lpx` | 拼多多 App 每日打卡 + 消费券点亮（基于 Qx `pdddk.js` v1.2.0 适配 Loon，自动抓 CK） | [安装插件](https://raw.githubusercontent.com/justin0406/Scripts/main/pdddk/pdddk_loon.lpx) |
| `cmcc/cmcc_sign_loon.lpx` | 中国移动 App：去广告净化 + 每日多账号签到（Loon 统一插件，吸收自 Tag36/Surge；App 内「我的 → 我的服务 → 净化设置」） | [安装插件](https://raw.githubusercontent.com/justin0406/Scripts/main/cmcc/cmcc_sign_loon.lpx) |
| `cmcc/cmcc.sgmodule` | 中国移动 App：去广告净化 + 每日多账号签到（Surge 统一模块，脚本自托管） | [安装模块](https://raw.githubusercontent.com/justin0406/Scripts/main/cmcc/cmcc.sgmodule) |
| `scripting/sanwang.zip` | 三网组件（MaYIHEI 3.0.0 本地补丁）：续登 autoLogin 先试 `uamonekeylogin` 再回退 `uamrandcodelogin`，修复 App 12.5.9 抓到的 onekey 模板报 213245 | [Scripting 导入](scripting://import_scripts?urls=%5B%22https%3A%2F%2Fraw.githubusercontent.com%2Fjustin0406%2FScripts%2Fmain%2Fscripting%2Fsanwang.zip%22%5D) |
| `raccoon2api/raccoon_claim.user.js` | 小浣熊（xiaohuanxiong.com）每日积分免登录领取：配合 raccoon2api-hub 面板一次性票据，自动代入该账号 Cookie 并打开官方领取页（验证码仍需手动过；Stay / Tampermonkey / Violentmonkey 通用）。固定生产源兜底副本，推荐优先安装 hub 动态下发的 `/claim/stay.user.js`，同步与校验见 `raccoon2api/README.md` | [安装脚本](https://raw.githubusercontent.com/justin0406/Scripts/main/raccoon2api/raccoon_claim.user.js) |
| `cloud139.js` | 中国移动云盘（139 云盘）自动任务，已修复 JWT 登录端点；仅支持 Surge / Loon / Stash / Egern / Shadowrocket / Quantumult X 等代理脚本环境，不支持 Node.js 直接运行（无 fetch-cookie 等 npm 依赖） | 由订阅引用 |
| `ty_netdisk_checkin.py` | 天翼云盘每日签到（青龙脚本，读取环境变量 `TY_USERNAME`/`TY_PASSWORD`；已适配 2026-12 wap 登录页 v5.0，公钥从 `encryptConf.do` 获取；日志/通知默认账号脱敏，`TY_DEBUG=1` 才输出原文） | 青龙任务执行，依赖 `rsa`、`requests` |

> `cloud139.js` 自 `justin0406/Rules` 迁移而来。
>
> 烧饼论坛自动签到脚本已迁移至 [`justin0406/sb-checkin`](https://github.com/justin0406/sb-checkin)。

## 构建（cmcc 单源）

`cmcc/cmcc_sign.js`、`cmcc/cmcc_sign_loon.js`、`cmcc/cmcc-ad-clean.js` 均为生成产物（**勿直接手改**），由 `src/cmcc/` 单源经纯 Node 构建脚本生成：

- `src/cmcc/crypto.js`：三份产物共用的唯一加密栈（`cmHex`/`CM_AES`/`cmB64*`/`cmUtf8*`/`cmMd5`）
- `src/cmcc/sign-core.js`：签到业务核心（双版本共享）
- `src/cmcc/sign-adapter-surge.js` / `src/cmcc/sign-adapter-loon.js`：各端兼容层；Loon 版兼容层额外含 Paperclip `cmcc_login` 模板同步钩子（Surge 版为空实现）
- `src/cmcc/ad-clean.js`：净化规则与设置页（`/* @include cmcc/crypto.js */` 展开共享加密栈）

```sh
node tools/build.mjs            # 重新生成三个脚本
node tools/build.mjs --check    # 只校验产物与单源一致（漂移退出 1；CI 与测试门禁）
```

Surge/Loon 签到脚本仅头注释与兼容层不同，业务核心逐字节一致。上游参考 [Tag36/Surge](https://github.com/Tag36/Surge)（commit `c48cac0`）：本仓审计修复只改单源，生成产物不再承诺与上游逐字节一致。

## 测试

零 npm 依赖，仅用 Node 内置测试运行器（Node 20+）；脚本通过 `node:vm` 加载并 mock 代理环境全局，不联网：

```sh
node --test test/*.test.mjs
# 或
npm test
```

- `test/build-drift.test.mjs`：三个产物与 `src/cmcc/` 单源生成结果逐字节一致（`--check` 门禁）、双版本仅兼容层不同、三处 crypto 逐字节同源
- `test/cmcc-crypto.test.mjs`：`cmcc_sign.js` / `cmcc_sign_loon.js` / `cmcc-ad-clean.js` 自研 AES/MD5/B64/UTF-8 对照 `node:crypto` 与 `Buffer`
- `test/cmcc-ad-clean.test.mjs`：`CM_RULES` 13 条规则 + `/myPageWaterFall` 清空规则、顶栏/底栏/气泡字段黑名单、`cmParseArgs`/`cmHeader`、设置接口仅 POST
- `test/fixtures-regression.test.mjs`：`test/fixtures/sanitized/` 脱敏捕获 fixture 集端到端回归（ad-clean 两种 `X-Pen` 响应改写 / `r-token` 重算；sign 请求/响应抓包、AES 模板捕获、Loon 同步 Paperclip / Surge 不写 `cmcc_login`）
- `test/cmcc-loon-fetch.test.mjs`：Loon `$task.fetch` 重定向（301/302/303/307/308、5 跳上限）+ Cookie Jar 语义
- `test/pdddk.test.mjs`：pdddk Cookie 抓取（明确忽略 `api.pinduoduo.com` Cookie、清理遗留 `apiCookies`）与日志脱敏
- `test/raccoon-claim.test.mjs`：`raccoon_claim.user.js` 与 hub 模板 fixture 逐字校验（本机有 raccoon2api-hub 时再对照真源）
- 语法检查：`for f in cmcc/*.js pdddk/*.js raccoon2api/*.js cloud139.js; do node --check "$f"; done && python3 -m py_compile ty_netdisk_checkin.py`

CI（`.github/workflows/test.yml`）执行 `node tools/build.mjs --check`、语法检查与 `node --test test/*.test.mjs`。
