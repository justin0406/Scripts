#!/usr/bin/env node
// 纯 Node（零依赖）构建脚本：从 src/cmcc/ 单源生成 cmcc/ 下三个自包含脚本。
// 用法：
//   node tools/build.mjs           生成产物并写入 cmcc/
//   node tools/build.mjs --check   只校验仓库里的产物与单源生成结果一致（CI/测试用，漂移退出 1）
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");
const INCLUDE_RE = /^[ \t]*\/\* @include ([A-Za-z0-9_./-]+) \*\/[ \t]*$/gm;

function readSrc(rel) {
  return fs.readFileSync(path.join(SRC, rel), "utf8").replace(/\r\n/g, "\n");
}

/** 展开 /* @include xxx *\/ 指令（脚本环境不能 require，构建期内联）。 */
function expand(rel, stack = []) {
  if (stack.includes(rel)) throw new Error(`循环 include: ${[...stack, rel].join(" -> ")}`);
  const text = readSrc(rel);
  return text.replace(INCLUDE_RE, (_, inc) => expand(inc, [...stack, rel]).replace(/\n+$/, ""));
}

/** 取一个源码块（展开 include），去掉尾部空行后作为独立段落返回。 */
function block(rel) {
  return expand(rel).replace(/\n+$/, "");
}

/**
 * 生成全部产物：{ 相对路径: 文件内容 }。
 * - cmcc_sign.js / cmcc_sign_loon.js：同一份 sign-core.js，仅头注释 + 兼容层（含 Loon 的 Paperclip 钩子）不同；
 * - 三个产物共用同一份 src/cmcc/crypto.js；
 * - Loon 版保留 autoLogin 模板同步到 Paperclip cmcc_login 的钩子（Surge 版为空实现）。
 */
export function buildOutputs() {
  const header = block("cmcc/sign-header.txt");
  const core = block("cmcc/sign-core.js");
  const surge = [header, block("cmcc/sign-adapter-surge.js"), core].join("\n\n") + "\n";
  const loon = [block("cmcc/sign-header-loon-prefix.txt") + "\n" + header, block("cmcc/sign-adapter-loon.js"), core].join("\n\n") + "\n";
  const adClean = block("cmcc/ad-clean.js") + "\n";
  return {
    "cmcc/cmcc_sign.js": surge,
    "cmcc/cmcc_sign_loon.js": loon,
    "cmcc/cmcc-ad-clean.js": adClean,
  };
}

/** 比较两个文本，返回首个差异所在行号（1 起）与两侧摘要；完全一致返回 null。 */
export function firstDiff(actual, expected) {
  if (actual === expected) return null;
  const a = actual.split("\n");
  const b = expected.split("\n");
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (a[i] !== b[i]) {
      return {
        line: i + 1,
        actual: (a[i] ?? "<EOF>").slice(0, 160),
        expected: (b[i] ?? "<EOF>").slice(0, 160),
      };
    }
  }
  return { line: n, actual: "<EOF>", expected: "<EOF>" };
}

export function checkOutputs() {
  const outputs = buildOutputs();
  const drift = [];
  for (const [rel, expected] of Object.entries(outputs)) {
    const full = path.join(ROOT, rel);
    const actual = fs.existsSync(full) ? fs.readFileSync(full, "utf8") : null;
    if (actual === expected) continue;
    drift.push({ file: rel, ...(actual === null ? { line: 0, actual: "<missing>", expected: "" } : firstDiff(actual, expected)) });
  }
  return drift;
}

export function writeOutputs() {
  const outputs = buildOutputs();
  for (const [rel, content] of Object.entries(outputs)) {
    fs.writeFileSync(path.join(ROOT, rel), content, "utf8");
  }
  return Object.keys(outputs);
}

function main(argv) {
  if (argv.includes("--check")) {
    const drift = checkOutputs();
    if (!drift.length) {
      console.log("[build --check] OK：3 个产物与 src/cmcc/ 单源一致");
      return 0;
    }
    for (const d of drift) {
      console.error(`[build --check] 漂移: ${d.file}:${d.line}`);
      console.error(`  actual  : ${d.actual}`);
      console.error(`  expected: ${d.expected}`);
    }
    console.error("[build --check] 失败：请修改 src/cmcc/ 后运行 `node tools/build.mjs` 重新生成，勿直接手改产物");
    return 1;
  }
  const files = writeOutputs();
  for (const rel of files) console.log(`[build] wrote ${rel}`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
