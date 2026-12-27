// SC-7 / SC-6 回归：pdddk_loon.js 的 Cookie 抓取（api 域 cookie 明确忽略、遗留 apiCookies 清理）
// 及日志脱敏辅助函数。
import test from "node:test";
import assert from "node:assert/strict";
import { loadScript } from "./_load.mjs";

const FILE = "pdddk/pdddk_loon.js";
const KEY = "pdd_qx_state_v1";
const IPHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";

function setup(initial = {}) {
  const data = { ...initial };
  const notes = [];
  const ctx = loadScript(FILE, {
    $prefs: {
      valueForKey: (k) => (k in data ? data[k] : null),
      setValueForKey: (v, k) => {
        data[k] = String(v);
        return true;
      },
    },
    $notify: (...args) => notes.push(args),
    $httpClient: { get() {}, post() {} },
    $request: { url: "https://m.pinduoduo.net/", headers: {} },
  });
  const state = () => {
    try {
      return JSON.parse(data[KEY] || "{}");
    } catch {
      return {};
    }
  };
  return { ctx, data, notes, state };
}

test("pddParseCookie / pddCookieLine / pddHeader / pddParseQuery", () => {
  const { ctx } = setup();
  const map = ctx.pddParseCookie("a=1; b=two=2; ; bad; c=");
  assert.equal(map.a, "1");
  assert.equal(map.b, "two=2");
  assert.equal(map.c, "");
  assert.ok(!("bad" in map));
  assert.equal(ctx.pddCookieLine({ a: "1", c: "", d: "3", u: undefined }), "a=1; d=3");
  assert.equal(ctx.pddHeader({ Cookie: "x=1", "anti-token": "abc" }, "cookie"), "x=1");
  assert.equal(ctx.pddHeader({ Cookie: "x=1" }, "missing"), "");
  const q = ctx.pddParseQuery("https://m.pinduoduo.net/x?a=1&b=hello%20world&a=2#frag");
  assert.equal(q.a, "2");
  assert.equal(q.b, "hello world");
});

test("pddMaskUid / pddBodyDigest 不泄露完整 uid 与响应体原文", () => {
  const { ctx } = setup();
  assert.equal(ctx.pddMaskUid("1234567890"), "****7890");
  assert.equal(ctx.pddMaskUid("123"), "****");
  assert.equal(ctx.pddMaskUid(""), "(空)");
  const digest = ctx.pddBodyDigest(JSON.stringify({ success: false, error_code: 40001, secret: "SENSITIVE-BODY" }));
  assert.match(digest, /len=\d+/);
  assert.match(digest, /success=false/);
  assert.match(digest, /error_code=40001/);
  assert.ok(!digest.includes("SENSITIVE-BODY"));
  assert.ok(!ctx.pddBodyDigest("not json SECRET-RAW").includes("SECRET-RAW"));
});

test("网页域请求：从 Cookie 头抓 token/uid/uin/etag/UA/referer 并落盘", () => {
  const { ctx, notes, state } = setup();
  const referer = "https://m.pinduoduo.net/tandy_vase.html?__rp_name=xbrand_points_landing&_x=1";
  ctx.pddCaptureRequest({
    url: "https://m.pinduoduo.net/tandy_vase.html?pdduid=0",
    headers: {
      Cookie: "PDDAccessToken=tok1; pdd_user_id=123456; pdd_user_uin=uin1; ETag=etag1; other=x; empty=",
      "User-Agent": IPHONE_UA,
      Referer: referer,
      "anti-token": "anti-token-0123456789abcdef",
    },
  });
  const st = state();
  assert.equal(st.token, "tok1");
  assert.equal(st.uid, "123456");
  assert.equal(st.uin, "uin1");
  assert.equal(st.etag, "etag1");
  assert.equal(st.ua, IPHONE_UA);
  assert.equal(st.pageUrl, referer);
  assert.equal(st.antiToken, "anti-token-0123456789abcdef");
  assert.equal(st.cookies.other, "x");
  assert.equal(st.cookies.PDDAccessToken, "tok1");
  assert.equal(st.apiCookies, undefined);
  assert.equal(notes.length, 1);
  assert.equal(notes[0][1], "CK 获取成功");
  // 构建 Cookie 头时带上 token/uid/uin
  const line = ctx.pddBuildCookie(st);
  assert.ok(line.includes("PDDAccessToken=tok1"));
  assert.ok(line.includes("pdd_user_id=123456"));
  assert.ok(line.includes("pdd_user_uin=uin1"));
  assert.ok(line.includes("other=x"));
  // 二次捕获相同的值不重复写盘/通知
  ctx.pddCaptureRequest({
    url: "https://m.pinduoduo.net/tandy_vase.html?pdduid=0",
    headers: {
      Cookie: "PDDAccessToken=tok1; pdd_user_id=123456; pdd_user_uin=uin1; ETag=etag1; other=x",
      "User-Agent": IPHONE_UA,
      Referer: referer,
      "anti-token": "anti-token-0123456789abcdef",
    },
  });
  assert.equal(notes.length, 1);
});

test("api.pinduoduo.com 的 Cookie 明确忽略：仅在 API 域 Cookie 出现的 token 不会被捕获", () => {
  const { ctx, notes, state } = setup();
  ctx.pddCaptureRequest({
    url: "https://api.pinduoduo.com/api/foo?pdduid=999",
    headers: {
      Cookie: "PDDAccessToken=api-only-token; pdd_user_id=999; foo=bar; ETag=api-etag",
      "User-Agent": IPHONE_UA,
    },
  });
  const st = state();
  assert.equal(st.token, undefined);
  assert.equal(st.cookies, undefined);
  assert.equal(st.etag, undefined);
  assert.equal(st.ua, undefined);
  assert.equal(st.apiCookies, undefined);
  assert.equal(notes.length, 0);
  // 非 cookie 载体的 accesstoken 头仍可捕获（原行为保留）
  ctx.pddCaptureRequest({
    url: "https://api.pinduoduo.com/api/foo",
    headers: { accesstoken: "hdr-token", Cookie: "PDDAccessToken=cookie-token" },
  });
  const st2 = state();
  assert.equal(st2.token, "hdr-token");
  assert.equal(st2.cookies.PDDAccessToken, "hdr-token");
  assert.ok(!("Cookie" in st2.cookies));
});

test("旧版本遗留的 apiCookies 死桶在下次捕获时被清理，网页域 cookies 保留", () => {
  const { ctx, state } = setup({
    [KEY]: JSON.stringify({
      token: "keep-token",
      cookies: { PDDAccessToken: "keep-token", keep: "1" },
      apiCookies: { PDDAccessToken: "stale", foo: "bar" },
    }),
  });
  ctx.pddCaptureRequest({ url: "https://m.pinduoduo.net/tandy_vase.html", headers: {} });
  const st = state();
  assert.equal(st.apiCookies, undefined);
  assert.equal(st.cookies.keep, "1");
  assert.equal(st.token, "keep-token");
  const line = ctx.pddBuildCookie(st);
  assert.ok(line.includes("keep=1"));
  assert.ok(!line.includes("foo=bar"));
  assert.ok(!line.includes("stale"));
});
