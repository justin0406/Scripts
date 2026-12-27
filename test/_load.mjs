// 测试辅助：在 vm 里加载代理脚本（脚本环境没有 module/require），提供最小全局桩。
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * 加载脚本到独立 vm 上下文。脚本顶层的 var / function 声明会挂到返回的 ctx 上。
 * 默认提供 $request（空 URL）让 cmcc 脚本走「钩子分支」而不触发定时签到任务，提供 $done 空实现。
 */
export function loadScript(relPath, globals = {}) {
  const file = path.join(ROOT, relPath);
  const code = fs.readFileSync(file, "utf8");
  const ctx = vm.createContext({
    console: { log() {}, warn() {}, error() {} },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    $done() {},
    $request: { url: "" },
    ...globals,
  });
  vm.runInContext(code, ctx, { filename: relPath });
  return ctx;
}

/** vm 里创建的 Uint8Array 转 hex 字符串（跨 realm 用 Array.from）。 */
export function toHex(u8) {
  return Buffer.from(Array.from(u8 || [])).toString("hex");
}

/** 在指定上下文里求值表达式（用于读取 const 常量）。 */
export function evalIn(ctx, expr) {
  return vm.runInContext(expr, ctx);
}
