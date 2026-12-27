// SC-14：cmcc 自研加密栈（cmHex / CM_AES / cmMd5 / cmB64 / cmUtf8）对照 node:crypto 与 Buffer。
// 同一份 crypto 同时存在于 cmcc_sign_loon.js 与 cmcc-ad-clean.js，两处都测，防止只修一份。
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { loadScript, toHex } from "./_load.mjs";

const TARGETS = [
  { name: "cmcc_sign.js", file: "cmcc/cmcc_sign.js" },
  { name: "cmcc_sign_loon.js", file: "cmcc/cmcc_sign_loon.js" },
  { name: "cmcc-ad-clean.js", file: "cmcc/cmcc-ad-clean.js" },
];

// 固定样本 + 随机样本（随机样本用固定 seed 产生，失败可复现）。
function seededBytes(seed, n) {
  const out = Buffer.alloc(n);
  let x = seed >>> 0;
  for (let i = 0; i < n; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    out[i] = x & 255;
  }
  return out;
}

function nodeAesEncrypt(pt, key, iv) {
  const c = crypto.createCipheriv("aes-128-cbc", key, iv);
  return Buffer.concat([c.update(pt), c.final()]);
}

for (const { name, file } of TARGETS) {
  test(`${name}: cmHex`, () => {
    const ctx = loadScript(file);
    assert.equal(toHex(ctx.cmHex("00ff10")), "00ff10");
    assert.equal(toHex(ctx.cmHex("52595630684356316c5632354b59564a")), "52595630684356316c5632354b59564a");
  });

  test(`${name}: CM_AES.encrypt 对照 node:crypto AES-128-CBC + PKCS7`, () => {
    const ctx = loadScript(file);
    const key = ctx.cmHex("52595630684356316c5632354b59564a");
    const iv = ctx.cmHex("566a465351315a74566b517852546c51");
    const plaintexts = [
      Buffer.from("", "utf8"),
      Buffer.from("a", "utf8"),
      Buffer.from("hello world", "utf8"),
      Buffer.from("你好，中国移动 😀", "utf8"),
      Buffer.from("0123456789abcdef", "utf8"), // 正好一个分组
      Buffer.from("0123456789abcdefX", "utf8"), // 多 1 字节 → 整块 padding
      Buffer.from(seededBytes(1, 4096)), // 多分组
    ];
    for (const pt of plaintexts) {
      const got = Buffer.from(Array.from(ctx.CM_AES.encrypt(new Uint8Array(pt), key, iv)));
      const want = nodeAesEncrypt(pt, key, iv);
      assert.equal(got.toString("hex"), want.toString("hex"), `plaintext len=${pt.length}`);
    }
  });

  test(`${name}: CM_AES.decrypt 对照 node:crypto 且往返一致`, () => {
    const ctx = loadScript(file);
    const key = crypto.createHash("sha256").update("key").digest().subarray(0, 16);
    const iv = crypto.createHash("sha256").update("iv").digest().subarray(0, 16);
    const samples = [
      Buffer.from("", "utf8"),
      Buffer.from("解密验证", "utf8"),
      Buffer.from(seededBytes(42, 1000)),
      Buffer.from(seededBytes(7, 31)),
    ];
    for (const pt of samples) {
      const ct = nodeAesEncrypt(pt, key, iv);
      const out = ctx.CM_AES.decrypt(new Uint8Array(ct), key, iv);
      assert.ok(out, "decrypt 不应为 null");
      assert.equal(toHex(out), pt.toString("hex"));
      // 自加密自解密
      const enc = ctx.CM_AES.encrypt(new Uint8Array(pt), key, iv);
      assert.equal(toHex(enc), ct.toString("hex"));
      assert.equal(toHex(ctx.CM_AES.decrypt(enc, key, iv)), pt.toString("hex"));
    }
  });

  test(`${name}: CM_AES.decrypt 拒绝非法长度与坏 padding`, () => {
    const ctx = loadScript(file);
    const key = ctx.cmHex("52595630684356316c5632354b59564a");
    const iv = ctx.cmHex("566a465351315a74566b517852546c51");
    assert.equal(ctx.CM_AES.decrypt(new Uint8Array(0), key, iv), null);
    assert.equal(ctx.CM_AES.decrypt(new Uint8Array(15), key, iv), null);
    assert.equal(ctx.CM_AES.decrypt(new Uint8Array(17), key, iv), null);
    // 全 0 密文解密后末字节是 0 → 非法 padding
    assert.equal(ctx.CM_AES.decrypt(new Uint8Array(16), key, iv), null);
    const ct = new Uint8Array(nodeAesEncrypt(Buffer.from("abc"), key, iv));
    ct[ct.length - 1] ^= 0xff; // 破坏 padding
    assert.equal(ctx.CM_AES.decrypt(ct, key, iv), null);
  });

  test(`${name}: cmMd5 对照 node:crypto createHash('md5')`, () => {
    const ctx = loadScript(file);
    const samples = [
      "",
      "a",
      "abc",
      "message digest",
      "Leadeon/SecurityOrganization",
      "中文签名测试",
      "emoji 😀🚀",
      "x".repeat(55),
      "x".repeat(56),
      "x".repeat(64),
      "x".repeat(10000),
    ];
    for (const s of samples) {
      const want = crypto.createHash("md5").update(s, "utf8").digest("hex");
      assert.equal(ctx.cmMd5(s), want, `md5(${JSON.stringify(s.slice(0, 20))} len=${s.length})`);
    }
  });

  test(`${name}: cmB64Enc/cmB64Dec 对照 Buffer base64`, () => {
    const ctx = loadScript(file);
    for (const len of [0, 1, 2, 3, 4, 5, 31, 32, 100, 4097]) {
      const buf = seededBytes(len + 1, len);
      const b64 = buf.toString("base64");
      assert.equal(ctx.cmB64Enc(new Uint8Array(buf)), b64, `enc len=${len}`);
      const dec = ctx.cmB64Dec(b64);
      assert.equal(toHex(dec), buf.toString("hex"), `dec len=${len}`);
      // 带换行的输入应被忽略空白
      if (b64.length >= 4) {
        const wrapped = b64.slice(0, 4) + "\n" + b64.slice(4);
        assert.equal(toHex(ctx.cmB64Dec(wrapped)), buf.toString("hex"));
      }
    }
    // 非法输入返回 null
    assert.equal(ctx.cmB64Dec(""), null);
    assert.equal(ctx.cmB64Dec("abc"), null); // 长度非 4 倍数
    assert.equal(ctx.cmB64Dec("ab$d"), null);
    assert.equal(ctx.cmB64Dec("===="), null);
  });

  test(`${name}: cmUtf8Enc/cmUtf8Dec 对照 TextEncoder/TextDecoder`, () => {
    const ctx = loadScript(file);
    const enc = new TextEncoder();
    const dec = new TextDecoder();
    const samples = [
      "",
      "ascii",
      "中文",
      "中文ABC123",
      "😀",
      "混合 emoji 😀🚀 与汉字",
      "\u0000\u007f\u0080\u07ff\u0800\uffff",
      "长文本".repeat(3000),
    ];
    for (const s of samples) {
      const bytes = ctx.cmUtf8Enc(s);
      assert.equal(toHex(bytes), Buffer.from(enc.encode(s)).toString("hex"), `enc len=${s.length}`);
      assert.equal(ctx.cmUtf8Dec(new Uint8Array(enc.encode(s))), dec.decode(enc.encode(s)), `dec len=${s.length}`);
      assert.equal(ctx.cmUtf8Dec(bytes), s);
    }
    // 代理对（surrogate pair）在 cmUtf8Enc 中需按 4 字节编码
    assert.equal(toHex(ctx.cmUtf8Enc("😀")), "f09f9880");
    // 4 字节序列往返
    assert.equal(ctx.cmUtf8Dec(ctx.cmUtf8Enc("𠮷野家")), "𠮷野家");
    assert.equal(Buffer.from(Array.from(ctx.cmUtf8Enc("𠮷野家"))).toString("hex"), Buffer.from(enc.encode("𠮷野家")).toString("hex"));
  });

  test(`${name}: AES 全链路（JSON → UTF-8 → AES → B64 → 解密还原）`, () => {
    const ctx = loadScript(file);
    const k = ctx.cmHex("47533756656c6b4a6c35495431757751");
    const iv = ctx.cmHex("39373931303237333431373131383139");
    const obj = { retCode: "000000", rspBody: { list: [{ name: "首页", bubble: "1" }], note: "中文😂" } };
    const pt = ctx.cmUtf8Enc(JSON.stringify(obj));
    const b64 = ctx.cmB64Enc(ctx.CM_AES.encrypt(pt, k, iv));
    assert.equal(b64, nodeAesEncrypt(Buffer.from(JSON.stringify(obj), "utf8"), k, iv).toString("base64"));
    const back = JSON.parse(ctx.cmUtf8Dec(ctx.CM_AES.decrypt(ctx.cmB64Dec(b64), k, iv)));
    assert.deepEqual(back, obj);
  });
}
