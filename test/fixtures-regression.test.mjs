// 捕获 fixture 回归：用脱敏合成的 Surge/Loon 请求/响应样本驱动真实脚本（vm），锁住抓包与改写行为。
// fixture 说明见 test/fixtures/sanitized/README.md。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadScript } from "./_load.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIX = path.join(ROOT, "test/fixtures/sanitized");
const readFixture = (name) => JSON.parse(fs.readFileSync(path.join(FIX, name), "utf8"));
const clone = (v) => JSON.parse(JSON.stringify(v));

function memoryPrefs(initial = {}) {
  const data = { ...initial };
  return {
    data,
    valueForKey(k) {
      return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null;
    },
    setValueForKey(v, k) {
      data[k] = v == null ? "" : String(v);
      return true;
    },
  };
}

function runAdFixture(fx) {
  let doneArg;
  const ctx = loadScript("cmcc/cmcc-ad-clean.js", {
    $argument: fx.argument,
    $request: clone(fx.request),
    $response: clone(fx.response),
    $done: (r) => {
      doneArg = r;
    },
  });
  return { ctx, result: doneArg };
}

function decryptAdResult(ctx, fx, result) {
  const key = ctx.cmHex(fx.keyPair.keyHex);
  const iv = ctx.cmHex(fx.keyPair.ivHex);
  let cipherB64 = result.body;
  if (fx.keyPair.name === "1" && String(cipherB64).trim().startsWith("{")) {
    const env = JSON.parse(cipherB64);
    cipherB64 = env.body;
  }
  const pt = ctx.CM_AES.decrypt(ctx.cmB64Dec(cipherB64), key, iv);
  assert.ok(pt, "密文应可解密");
  return JSON.parse(ctx.cmUtf8Dec(pt));
}

function runSignFixture(fx, file) {
  const initial = {
    cmcc_sign_qx_v1: JSON.stringify(fx.initialStore),
  };
  if (fx.initialPaperclipLogin !== undefined) initial.cmcc_login = fx.initialPaperclipLogin;
  const prefs = memoryPrefs(initial);
  const notes = [];
  const ctx = loadScript(file, {
    $prefs: prefs,
    $notify: (title, subtitle, message) => notes.push({ title, subtitle, message }),
  });
  ctx.$response = undefined;
  if (fx.hook === "http-response") {
    ctx.$request = clone(fx.request);
    ctx.$response = clone(fx.response);
  } else {
    ctx.$request = clone(fx.request);
  }
  ctx.cmccRewrite();
  const db = JSON.parse(prefs.valueForKey("cmcc_sign_qx_v1") || "{}");
  return { prefs, notes, db };
}

// ------------------------------ 脱敏 / 完整性守卫 ------------------------------

test("fixtures：存储目录内全部样本均为合法 JSON，且标注脱敏合成来源", () => {
  const files = fs.readdirSync(FIX).filter((f) => f.endsWith(".json")).sort();
  assert.ok(files.length >= 7, `fixture 数量应 >= 7，实际 ${files.length}`);
  for (const f of files) {
    const fx = readFixture(f);
    assert.equal(typeof fx.name, "string", f);
    assert.equal(typeof fx.platform, "string", f);
    assert.equal(typeof fx.hook, "string", f);
    assert.match(fx.note || "", /脱敏合成样本/, `${f} 应注明脱敏合成来源`);
    // 除测试占位号 13800000000 / 13900000000 外，明文与请求/响应头中不应出现其它 11 位手机号形态
    // （密文 base64 与毫秒时间戳不做扫描，避免误报）
    const texts = [];
    const walk = (v) => {
      if (typeof v === "string") texts.push(v);
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(fx.plaintext);
    walk(fx.request?.headers);
    walk(fx.response?.headers);
    for (const t of texts) {
      const phones = (t.match(/(?<!\d)1[3-9]\d{9}(?!\d)/g) || []).filter((p) => p !== "13800000000" && p !== "13900000000");
      assert.equal(phones.length, 0, `${f} 疑似包含未脱敏手机号: ${phones.join(",")}`);
    }
  }
});

// ------------------------------ cmcc-ad-clean 响应改写 ------------------------------

test("fixtures：ad-clean DN/init/getNavigation（X-Pen=2，raw base64，插件参数隐藏入口）", () => {
  const fx = readFixture("cmcc_ad_init_getNavigation.json");
  const { ctx, result } = runAdFixture(fx);
  assert.ok(result && typeof result.body === "string", "应返回改写后的响应");
  assert.equal(ctx.CM_CFG.HideTopFamily, true);
  assert.equal(ctx.CM_CFG.HideBottomVideo, true);
  assert.equal(ctx.CM_CFG.HideBottomAI, true);

  const plain = decryptAdResult(ctx, fx, result);
  const nav = plain.rspBody.bnavigationService.navigationList;
  assert.deepEqual(nav.map((x) => x.navigationTitle), fx.expected.bottomTitles);
  const comm = nav.find((x) => x.navigationId === "CT00010");
  assert.equal(comm.bubble, fx.expected.commBubble);
  assert.equal(comm.imgSelected, fx.expected.commImgSelected);
  assert.equal(comm.imgUnSelected, ctx.CM_COMM_UNSEL_URL);
  assert.deepEqual(plain.rspBody.labelList.topTabList.map((t) => t.wordTitle), fx.expected.topTitles);
  assert.equal(plain.rspBody.labelList.topTabList[0].labe, null);
  assert.equal(plain.rspBody.labelList.topTabList[0].bubble, fx.expected.topTabBubble);
  assert.equal(plain.rspBody.labelList.topTabList[0].labelState, "1");
  assert.equal(plain.rspBody.keep, fx.expected.keep);
  assert.equal(plain.retCode, "000000");
  // r-token 重算：md5(x-nonce + "+" + 最终响应体)
  const rk = ctx.cmHeader(result.headers, "r-token");
  assert.equal(result.headers[rk], ctx.cmMd5(fx.request.headers["x-nonce"] + "+" + result.body));
  // 原 fixture 响应体不被就地修改
  assert.equal(fx.response.body, readFixture("cmcc_ad_init_getNavigation.json").response.body);
});

test("fixtures：ad-clean DN/myPageNew/getMyPageNew（X-Pen=1，信封重加密，注入设置入口）", () => {
  const fx = readFixture("cmcc_ad_myPageNew_getMyPageNew.json");
  const { ctx, result } = runAdFixture(fx);
  assert.ok(result && typeof result.body === "string");
  const envelope = JSON.parse(result.body);
  assert.equal(typeof envelope.body, "string", "X-Pen=1 应保持 {body} 信封");
  const plain = decryptAdResult(ctx, fx, result);
  assert.deepEqual(plain.rspBody.areaList.map((a) => a.areaName), fx.expected.areaNames);
  assert.equal(plain.rspBody.cubeList.length, fx.expected.cubeCount);
  assert.equal(plain.rspBody.cubeList[0].cornerIsShow, fx.expected.cubeCornerIsShow);
  const adver = plain.rspBody.areaList[0].moduleList[0].adverList;
  assert.equal(adver.length, fx.expected.adverCount);
  const injected = adver.find((a) => a.markId === fx.expected.injectedMarkId);
  assert.ok(injected, "应注入净化设置入口");
  assert.equal(injected.linkUrl, ctx.CM_SETTINGS_URL);
  assert.equal(injected.imageUrl, ctx.CM_ICON_URL);
  assert.deepEqual(adver.map((a) => a.adverLocation), ["01", "02"]);
  const rk = ctx.cmHeader(result.headers, "r-token");
  assert.equal(result.headers[rk], ctx.cmMd5(fx.request.headers["x-nonce"] + "+" + result.body));
});

// ------------------------------ cmcc_sign 抓包钩子 ------------------------------

for (const file of ["cmcc/cmcc_sign_loon.js", "cmcc/cmcc_sign.js"]) {
  test(`fixtures：${file} 活动 mark 请求头捕获（h5Token/h5Cookie + 学习 activityId/channelId）`, () => {
    const fx = readFixture("cmcc_sign_request_mark.json");
    const { db, notes } = runSignFixture(fx, file);
    const st = db.accounts[fx.initialStore.active];
    assert.equal(st.h5Token, fx.expected.h5Token);
    assert.equal(st.h5Cookie, fx.expected.h5Cookie);
    assert.equal(st.referer, fx.expected.referer);
    assert.equal(st.activityId, fx.expected.activityId);
    assert.equal(st.channelId, fx.expected.channelId);
    assert.equal(notes.at(-1).subtitle, fx.expected.notifySubtitle);
  });

  test(`fixtures：${file} qwhdmark 响应头 Set-Cookie 捕获并合成 h5Cookie`, () => {
    const fx = readFixture("cmcc_sign_response_qwhdmark.json");
    const { db, notes } = runSignFixture(fx, file);
    const st = db.accounts[fx.initialStore.active];
    assert.equal(st.h5Token, fx.expected.h5Token);
    assert.equal(st.h5Cookie, fx.expected.h5Cookie);
    assert.equal(st.referer, fx.expected.referer);
    assert.equal(notes.at(-1).subtitle, fx.expected.notifySubtitle);
  });

  test(`fixtures：${file} appTokenLogin 请求体捕获（jwt/appToken/base，userCheckId → 手机号账号）`, () => {
    const fx = readFixture("cmcc_sign_request_appTokenLogin.json");
    const { db } = runSignFixture(fx, file);
    const st = db.accounts[fx.expected.accountKey];
    assert.ok(st, "应按手机号建立账号");
    assert.equal(st.phone, fx.expected.phone);
    assert.equal(st.jwt, fx.expected.jwt);
    assert.equal(st.appToken, fx.expected.appToken);
    assert.deepEqual(clone(st.base), fx.expected.base);
    assert.equal(st.h5Ua, fx.expected.h5Ua);
    assert.deepEqual(db.order, [fx.expected.accountKey]);
    assert.equal(db.active, fx.expected.accountKey);
  });

  test(`fixtures：${file} appTokenLogin 加密响应捕获（AES 解密 + Set-Cookie JSESSIONID）`, () => {
    const fx = readFixture("cmcc_sign_response_appTokenLogin.json");
    const { db, notes } = runSignFixture(fx, file);
    const st = db.accounts[fx.initialStore.active];
    assert.equal(st.appToken, fx.expected.appToken);
    assert.equal(st.phone, fx.expected.phone);
    assert.equal(notes.at(-1).subtitle, fx.expected.notifySubtitle);
  });

  test(`fixtures：${file} autoLogin 加密请求体捕获模板（Loon 同步 Paperclip / Surge 不写 cmcc_login）`, () => {
    const fx = readFixture("cmcc_sign_request_autoLogin.json");
    const { db, prefs, notes } = runSignFixture(fx, file);
    const st = db.accounts[fx.expected.accountKey];
    assert.ok(st, "应按模板 tel 建立账号");
    assert.equal(st.phone, fx.expected.phone);
    assert.equal(st.tpl, fx.expected.tpl);
    assert.equal(st.xk, fx.expected.xk);
    assert.equal(st.tplUrl, fx.expected.tplUrl);
    assert.equal(st.tplUa, fx.request.headers["User-Agent"]);
    assert.equal(notes.at(-1).subtitle, "账号 1 · CK 已获取");

    const paper = prefs.valueForKey("cmcc_login");
    if (file.endsWith("cmcc_sign_loon.js")) {
      assert.deepEqual(JSON.parse(paper), fx.expected.loonPaperclipLogin);
      // 同 tel 只保留一份（替换旧模板，不重复追加）
      assert.equal(JSON.parse(paper).filter((s) => s === fx.expected.tpl).length, 1);
    } else {
      assert.equal(paper, fx.expected.surgePaperclipLogin, "Surge 版不得改写 Paperclip 的 cmcc_login");
    }
  });
}
