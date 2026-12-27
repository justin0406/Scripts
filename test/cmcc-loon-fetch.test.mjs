// SC-3：Loon $task.fetch 兼容层重定向 + Cookie 语义（mock $httpClient，不联网）。
import test from "node:test";
import assert from "node:assert/strict";
import { loadScript } from "./_load.mjs";

const FILE = "cmcc/cmcc_sign_loon.js";

/** 建一个按 `METHOD url` 路由的 mock $httpClient，记录每次调用。 */
function makeClient(routes) {
  const calls = [];
  const handler = (method) => (req, cb) => {
    calls.push({
      method,
      url: req.url,
      headers: { ...(req.headers || {}) },
      hasBody: Object.prototype.hasOwnProperty.call(req, "body"),
      body: req.body,
      timeout: req.timeout,
      autoCookie: req["auto-cookie"],
      autoRedirect: req["auto-redirect"],
    });
    const r = routes[`${method.toUpperCase()} ${req.url}`] || routes[req.url];
    if (!r) return cb("no route: " + method.toUpperCase() + " " + req.url, null, "");
    if (r.error) return cb(r.error, null, "");
    cb(null, { status: r.status, headers: r.headers || {} }, r.body == null ? "" : r.body);
  };
  const client = {
    get: handler("get"),
    post: handler("post"),
    put: handler("put"),
    delete: handler("delete"),
    head: handler("head"),
  };
  return { client, calls };
}

function makeFetch(routes) {
  const { client, calls } = makeClient(routes);
  const ctx = loadScript(FILE, { $httpClient: client });
  return { fetch: ctx.$task.fetch, calls, ctx };
}

test("POST 302 → 改 GET 去体；Set-Cookie 注入下一跳 Cookie；相对 Location 解析", async () => {
  const { fetch, calls } = makeFetch({
    "POST https://wx.10086.cn/start?x=1": {
      status: 302,
      headers: { Location: "/next?b=2", "Set-Cookie": ["sid=abc; Path=/; HttpOnly"] },
      body: "redirect-body",
    },
    "GET https://wx.10086.cn/next?b=2": {
      status: 200,
      headers: { "Set-Cookie": ["theme=dark; Path=/"] },
      body: "done",
    },
  });
  const res = await fetch({
    url: "https://wx.10086.cn/start?x=1",
    method: "POST",
    headers: { "X-Test": "1", Cookie: "init=1", "Content-Type": "application/json" },
    body: '{"a":1}',
  });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].method, "post");
  assert.equal(calls[0].hasBody, true);
  assert.equal(calls[0].body, '{"a":1}');
  assert.equal(calls[0].headers.Cookie, "init=1");
  assert.equal(calls[0].autoCookie, false);
  assert.equal(calls[0].autoRedirect, false);
  assert.equal(calls[1].method, "get");
  assert.equal(calls[1].url, "https://wx.10086.cn/next?b=2");
  assert.equal(calls[1].hasBody, false);
  assert.equal(calls[1].headers.Cookie, "init=1; sid=abc");
  assert.equal(calls[1].headers["X-Test"], "1");
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, "done");
  assert.deepEqual(Array.from(res.headers["Set-Cookie"]), ["sid=abc; Path=/; HttpOnly", "theme=dark; Path=/"]);
});

test("307/308 保留 method + body，绝对 Location 跟随，Cookie 继续传递", async () => {
  for (const status of [307, 308]) {
    const { fetch, calls } = makeFetch({
      "POST https://api.example.com/a": {
        status,
        headers: { Location: "https://api.example.com/b", "Set-Cookie": ["s1=v1; Path=/"] },
        body: "",
      },
      "POST https://api.example.com/b": {
        status,
        headers: { Location: "https://api.example.com/c", "Set-Cookie": ["s2=v2"] },
        body: "",
      },
      "POST https://api.example.com/c": { status: 200, headers: {}, body: "ok" },
    });
    const res = await fetch({
      url: "https://api.example.com/a",
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: '{"k":"v"}',
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body, "ok");
    assert.equal(calls.length, 3);
    for (const c of calls) {
      assert.equal(c.method, "post", `status=${status}`);
      assert.equal(c.hasBody, true);
      assert.equal(c.body, '{"k":"v"}');
    }
    assert.equal(calls[1].headers.Cookie, "s1=v1");
    assert.equal(calls[2].headers.Cookie, "s1=v1; s2=v2");
  }
});

test("301 POST → GET；303 任意方法（PUT/HEAD）按语义改写", async () => {
  {
    const { fetch, calls } = makeFetch({
      "POST https://h.example/p": { status: 301, headers: { Location: "/q" }, body: "" },
      "GET https://h.example/q": { status: 200, body: "q" },
    });
    const res = await fetch({ url: "https://h.example/p", method: "POST", body: "data" });
    assert.equal(res.body, "q");
    assert.equal(calls[1].method, "get");
    assert.equal(calls[1].hasBody, false);
  }
  {
    const { fetch, calls } = makeFetch({
      "PUT https://h.example/p": { status: 303, headers: { Location: "/q" }, body: "" },
      "GET https://h.example/q": { status: 200, body: "q" },
    });
    const res = await fetch({ url: "https://h.example/p", method: "PUT", body: "data" });
    assert.equal(res.body, "q");
    assert.equal(calls[1].method, "get");
    assert.equal(calls[1].hasBody, false);
  }
  {
    const { fetch, calls } = makeFetch({
      "HEAD https://h.example/p": { status: 303, headers: { Location: "/q" }, body: "" },
      "HEAD https://h.example/q": { status: 200, body: "" },
    });
    await fetch({ url: "https://h.example/p", method: "HEAD" });
    assert.equal(calls[1].method, "head");
  }
});

test("redirection:false 不跟随，直接返回 3xx", async () => {
  const { fetch, calls } = makeFetch({
    "POST https://h.example/p": { status: 302, headers: { Location: "/q" }, body: "moved" },
  });
  const res = await fetch({ url: "https://h.example/p", method: "POST", body: "x", opts: { redirection: false } });
  assert.equal(calls.length, 1);
  assert.equal(res.statusCode, 302);
  assert.equal(res.body, "moved");
});

test("重定向上限 5 跳：第 6 次请求返回 3xx 原样结束", async () => {
  const routes = {};
  for (let i = 0; i < 6; i++) {
    routes[`GET https://h.example/r${i}`] = {
      status: 302,
      headers: { Location: `/r${i + 1}` },
      body: `hop${i}`,
    };
  }
  const { fetch, calls } = makeFetch(routes);
  const res = await fetch({ url: "https://h.example/r0" });
  assert.equal(calls.length, 6);
  assert.equal(res.statusCode, 302);
  assert.equal(res.body, "hop5");
});

test("相对 Location：无前导斜杠按目录解析，协议相对 // 继承协议", async () => {
  {
    const { fetch, calls } = makeFetch({
      "GET https://h.example/a/b?x=1": { status: 302, headers: { Location: "next" }, body: "" },
      "GET https://h.example/a/next": { status: 200, body: "ok" },
    });
    const res = await fetch({ url: "https://h.example/a/b?x=1" });
    assert.equal(res.body, "ok");
    assert.equal(calls[1].url, "https://h.example/a/next");
  }
  {
    const { fetch, calls } = makeFetch({
      "GET https://h.example/a": { status: 302, headers: { Location: "//cdn.example/z" }, body: "" },
      "GET https://cdn.example/z": { status: 200, body: "cdn" },
    });
    const res = await fetch({ url: "https://h.example/a" });
    assert.equal(res.body, "cdn");
    assert.equal(calls[1].url, "https://cdn.example/z");
  }
});

test("Set-Cookie 删除（Max-Age=0 / 过期 Expires）与同名覆盖；Set-Cookie 支持对象数组头", async () => {
  // 第一跳用数组头形态（[{field, value}]）下发两条 cookie
  const { fetch: fetch1, calls: calls1 } = makeFetch({
    "GET https://h.example/1": {
      status: 302,
      headers: [
        { field: "Set-Cookie", value: "a=1; Path=/" },
        { field: "Set-Cookie", value: "b=2; Path=/" },
        { field: "Location", value: "/2" },
      ],
      body: "",
    },
    "GET https://h.example/2": { status: 200, body: "end" },
  });
  const r1 = await fetch1({ url: "https://h.example/1" });
  assert.equal(r1.body, "end");
  assert.equal(calls1[1].headers.Cookie, "a=1; b=2");

  const { fetch: fetch2, calls: calls2 } = makeFetch({
    "GET https://h.example/1": {
      status: 302,
      headers: { "Set-Cookie": ["a=1; Path=/", "b=2; Path=/"], Location: "/2" },
      body: "",
    },
    "GET https://h.example/2": {
      status: 302,
      headers: { "Set-Cookie": ["a=9; Path=/", "b=; Max-Age=0; Path=/"], Location: "/3" },
      body: "",
    },
    "GET https://h.example/3": {
      status: 302,
      headers: { "Set-Cookie": ["a=; Expires=Thu, 01 Jan 1970 00:00:00 GMT"], Location: "/4" },
      body: "",
    },
    "GET https://h.example/4": { status: 200, body: "end" },
  });
  const r2 = await fetch2({ url: "https://h.example/1" });
  assert.equal(r2.body, "end");
  assert.equal(calls2[1].headers.Cookie, "a=1; b=2"); // /2 请求带第一跳 cookie
  assert.equal(calls2[2].headers.Cookie, "a=9"); // b 被 Max-Age=0 删除，a 被覆盖
  assert.ok(!("Cookie" in calls2[3].headers)); // a 被过期 Expires 删除，无 Cookie 头
});

test("网络错误 reject {error}，不抛出未捕获异常", async () => {
  const { fetch } = makeFetch({
    "GET https://h.example/err": { error: "timed out" },
  });
  await assert.rejects(fetch({ url: "https://h.example/err" }), (e) => e && e.error === "timed out");
});

test("默认超时 15000ms、自定义 timeout 透传；无 Cookie 时不发 Cookie 头", async () => {
  const { fetch, calls } = makeFetch({
    "GET https://h.example/x": { status: 200, body: "ok" },
  });
  await fetch({ url: "https://h.example/x" });
  assert.equal(calls[0].timeout, 15000);
  assert.ok(!("Cookie" in calls[0].headers));
  await fetch({ url: "https://h.example/x", timeout: 5000 });
  assert.equal(calls[1].timeout, 5000);
});
