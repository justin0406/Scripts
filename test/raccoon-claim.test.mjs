// SC-13：raccoon_claim.user.js 是 raccoon2api-hub `raccoon_stay.py` TEMPLATE 固定生产 origin 的兜底副本。
// 本测试离线校验静态脚本与模板 fixture 逐字一致；若本机存在 raccoon2api-hub 检出（环境变量
// RACCOON_HUB_DIR 或相邻目录），再对照 hub 真源校验 fixture 未过期（不访问网络）。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./_load.mjs";

const STATIC_FILE = path.join(ROOT, "raccoon2api", "raccoon_claim.user.js");
const FIXTURE_FILE = path.join(ROOT, "test", "fixtures", "raccoon_claim.hub_template.js");
const PROD_ORIGIN = "https://raccoon.343177.xyz";

function findHub() {
  const candidates = [];
  if (process.env.RACCOON_HUB_DIR) candidates.push(process.env.RACCOON_HUB_DIR);
  candidates.push(
    path.resolve(ROOT, "..", "raccoon2api-hub"),
    path.resolve(ROOT, "..", "..", "raccoon2api-hub"),
    path.resolve(ROOT, "..", "..", "repos", "raccoon2api-hub")
  );
  for (const dir of candidates) {
    const f = path.join(dir, "raccoon_stay.py");
    if (fs.existsSync(f)) return f;
  }
  return null;
}

function parseHub(src) {
  const t = /TEMPLATE = """([\s\S]*?)"""/.exec(src);
  const o = /^DEFAULT_ORIGIN = "([^"]+)"/m.exec(src);
  return { template: t ? t[1] : null, defaultOrigin: o ? o[1] : null };
}

test("raccoon_claim.user.js = hub 模板 fixture 替换生产 origin 后逐字一致", () => {
  const staticScript = fs.readFileSync(STATIC_FILE, "utf8");
  const fixture = fs.readFileSync(FIXTURE_FILE, "utf8");
  assert.equal((fixture.match(/__GATEWAY_ORIGIN__/g) || []).length, 1, "fixture 应恰有 1 个占位符");
  assert.ok(!staticScript.includes("__GATEWAY_ORIGIN__"));
  const expected = fixture.replace("__GATEWAY_ORIGIN__", PROD_ORIGIN);
  if (staticScript !== expected) {
    // 给出首个差异位置，方便定位
    let i = 0;
    while (i < Math.min(staticScript.length, expected.length) && staticScript[i] === expected[i]) i++;
    assert.fail(
      `raccoon_claim.user.js 与模板 fixture 漂移（首个差异 @${i}: static=${JSON.stringify(staticScript.slice(i, i + 60))} expected=${JSON.stringify(expected.slice(i, i + 60))}）。` +
        "请以 raccoon2api-hub/raccoon_stay.py 的 TEMPLATE 为准同步脚本与 fixture。"
    );
  }
  // 硬编码的网关 origin 必须就是生产 origin（换域名时需同步脚本 + fixture + hub）
  assert.ok(staticScript.includes(`var GATEWAY = '${PROD_ORIGIN}';`));
});

test("若本机有 raccoon2api-hub 检出：fixture 与 hub TEMPLATE/DEFAULT_ORIGIN 一致", (t) => {
  const hubFile = findHub();
  if (!hubFile) {
    t.skip("未找到 raccoon2api-hub/raccoon_stay.py（可设 RACCOON_HUB_DIR 指定），跳过真源对照");
    return;
  }
  const hub = parseHub(fs.readFileSync(hubFile, "utf8"));
  assert.ok(hub.template, "hub raccoon_stay.py 中未解析到 TEMPLATE");
  assert.equal(hub.defaultOrigin, PROD_ORIGIN, "hub DEFAULT_ORIGIN 与脚本生产 origin 不一致");
  const fixture = fs.readFileSync(FIXTURE_FILE, "utf8");
  if (fixture !== hub.template) {
    assert.fail(`模板 fixture 已落后于 ${hubFile} 的 TEMPLATE；请把 TEMPLATE 原样复制到 test/fixtures/raccoon_claim.hub_template.js，并同步 raccoon2api/raccoon_claim.user.js。`);
  }
  const staticScript = fs.readFileSync(STATIC_FILE, "utf8");
  assert.equal(staticScript, hub.template.replace("__GATEWAY_ORIGIN__", hub.defaultOrigin));
});
