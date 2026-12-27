# 脱敏捕获 fixture 集（Surge / Loon）

本目录是 `cmcc` 脚本抓包与响应改写的离线回归样本，`test/fixtures-regression.test.mjs` 会直接把它们送进真实脚本（`node:vm`）跑一遍。

- **来源**：按现有测试覆盖的 Surge/Loon 钩子请求/响应形状构造的**脱敏合成样本**；所有手机号（仅 `13800000000` / `13900000000` 占位）、Cookie、token、`xk`、JWT、URL 参数均为占位值，不含任何真实账号或线上抓包原文。
- **覆盖**：
  - `cmcc_ad_init_getNavigation.json`：`http-response` + `X-Pen=2`（raw base64）+ 插件参数 `HideTopFamily/HideBottomVideo`，验证顶栏隐藏、底栏删项/图标修复、`r-token` 重算。
  - `cmcc_ad_myPageNew_getMyPageNew.json`：`http-response` + `X-Pen=1`（`{body:"<base64>"}` 信封），验证区域清理、设置入口注入、信封重加密与 `r-token` 重算。
  - `cmcc_sign_request_mark.json`：`http-request` 活动接口，从 Cookie 抓 `QWHD_SESSION_TOKEN` 并从 referer 学习 `activityId/channelId`。
  - `cmcc_sign_response_qwhdmark.json`：`http-response` 数组形态 `Set-Cookie`，合成 `h5Cookie`。
  - `cmcc_sign_request_appTokenLogin.json`：`http-request` 登录请求体（`userCheckId` 十六进制手机号 → 账号键）。
  - `cmcc_sign_response_appTokenLogin.json`：`http-response` AES 密文响应 + `Set-Cookie: JSESSIONID=...`。
  - `cmcc_sign_request_autoLogin.json`：`http-request` AES 加密的 autoLogin 模板；Loon 版同步 Paperclip `cmcc_login`（按 tel 去重替换），Surge 版不改写。
- **字段**：`platform`/`hook` 标识钩子环境，`request`/`response` 为脚本收到的原始形状，`plaintext` 是密文对应的脱敏明文（便于人工核对），`expected` 是回归断言依据。
- **更新**：从真机重新脱敏采样时保持同结构即可，替换 `request`/`response`（及对应 `plaintext`/`expected`），跑 `node --test test/` 全绿后提交；切勿把真实手机号、Cookie、token 写入 fixture。
