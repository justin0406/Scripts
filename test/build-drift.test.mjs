// SC-1：构建漂移门禁 —— 仓库里的三个 cmcc 产物必须与 src/cmcc/ 单源生成结果逐字节一致。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildOutputs, checkOutputs, firstDiff } from "../tools/build.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function sliceBetween(text, startMarker, endMarker) {
  const a = text.indexOf(startMarker);
  const b = text.indexOf(endMarker, a + startMarker.length);
  assert.ok(a >= 0 && b > a, `未找到标记 ${startMarker} → ${endMarker}`);
  return text.slice(a, b);
}

test("build：三个产物与 src/cmcc/ 单源生成结果一致（--check 无漂移）", () => {
  const outputs = buildOutputs();
  assert.deepEqual(Object.keys(outputs).sort(), ["cmcc/cmcc-ad-clean.js", "cmcc/cmcc_sign.js", "cmcc/cmcc_sign_loon.js"]);
  for (const [rel, expected] of Object.entries(outputs)) {
    const actual = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const diff = firstDiff(actual, expected);
    assert.equal(diff, null, `${rel} 与单源生成结果漂移（首个差异行 ${diff?.line}）\n  actual  : ${diff?.actual}\n  expected: ${diff?.expected}`);
  }
  assert.deepEqual(checkOutputs(), []);
});

test("build：node tools/build.mjs --check 进程退出码 0", () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, "tools/build.mjs"), "--check"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /OK/);
});

test("SC-1：cmcc_sign 双版本仅兼容层与头注释不同（共享业务核心逐字节一致）", () => {
  const surge = fs.readFileSync(path.join(ROOT, "cmcc/cmcc_sign.js"), "utf8");
  const loon = fs.readFileSync(path.join(ROOT, "cmcc/cmcc_sign_loon.js"), "utf8");
  const coreOf = (s) => s.slice(s.indexOf("function cmHex(s) {"));
  assert.equal(coreOf(surge), coreOf(loon), "Surge/Loon 共享核心应从 crypto 起逐字节一致");
  // Loon 兼容层保留 Paperclip 模板同步钩子；Surge 只保留同名的空实现以共享核心。
  assert.ok(loon.includes("function cmccSyncPaperclipLogin(plain, tel)"));
  assert.ok(loon.includes("function cmccOnAutoLoginCaptured(plain, tel)"));
  assert.ok(loon.includes("cmccSyncPaperclipLogin(plain, tel);"));
  assert.ok(surge.includes("function cmccOnAutoLoginCaptured() {}"));
  assert.ok(!surge.includes("cmccSyncPaperclipLogin"));
  // 双版本共享同一套核心调用点（含 SC-2 合并保存与钩子调用）
  for (const s of [surge, loon]) {
    assert.ok(s.includes("cmccMergeInto("));
    assert.ok(s.includes("cmccOnAutoLoginCaptured(plain, tel);"));
    assert.ok(s.includes("if (typeof $request === \"undefined\" && typeof $response === \"undefined\")"));
  }
});

test("SC-1：三个产物内联的 crypto 栈逐字节相同（单一真源 src/cmcc/crypto.js）", () => {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
  const crypto = read("src/cmcc/crypto.js");
  const lf = (s) => s.replace(/\r\n/g, "\n");
  const expected = lf(crypto).replace(/\n+$/, "");
  const signSurge = sliceBetween(read("cmcc/cmcc_sign.js"), "function cmHex(s) {", "\nconst CMCC_STORE").replace(/\n+$/, "");
  const signLoon = sliceBetween(read("cmcc/cmcc_sign_loon.js"), "function cmHex(s) {", "\nconst CMCC_STORE").replace(/\n+$/, "");
  const adClean = sliceBetween(read("cmcc/cmcc-ad-clean.js"), "function cmHex(s) {", "\nvar CM_SIGN_STORE").replace(/\n+$/, "");
  assert.equal(signSurge, expected);
  assert.equal(signLoon, expected);
  assert.equal(adClean, expected);
});

test("build：--check 能识别漂移（用临时脚本内容模拟校验逻辑，不改仓库文件）", () => {
  const rel = "cmcc/cmcc_sign.js";
  const actual = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const tampered = actual + "\n// drift\n";
  const diff = firstDiff(tampered, buildOutputs()[rel]);
  assert.ok(diff && diff.line > 0, "篡改后应报告首个差异行");
  assert.equal(firstDiff(tampered, tampered), null);
});
