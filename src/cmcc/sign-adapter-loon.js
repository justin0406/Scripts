// === Loon 兼容层（将 QX API 适配至 Loon 官方 Scripting API；timeout 单位为 ms）===
(function (g) {
  if (typeof g.$prefs === "undefined" && typeof g.$persistentStore !== "undefined") {
    g.$prefs = {
      valueForKey: function (key) {
        return g.$persistentStore.read(key);
      },
      setValueForKey: function (val, key) {
        return g.$persistentStore.write(val == null ? "" : String(val), key);
      },
      removeValueForKey: function (key) {
        return g.$persistentStore.write(null, key);
      }
    };
  }
  if (typeof g.$notify === "undefined" && typeof g.$notification !== "undefined") {
    g.$notify = function (title, subtitle, message) {
      g.$notification.post(String(title || ""), String(subtitle || ""), String(message || ""));
    };
  }
  if (typeof g.$task === "undefined" && typeof g.$httpClient !== "undefined") {
    function resolveRedirectUrl(base, loc) {
      if (/^https?:\/\//i.test(loc)) return loc;
      var m = /^(https?:\/\/[^\/]+)(\/[^?#]*)?/.exec(base);
      if (!m) return loc;
      if (loc.indexOf("//") === 0) return base.slice(0, base.indexOf(":") + 1) + loc;
      if (loc.charAt(0) === "/") return m[1] + loc;
      var dir = (m[2] || "/").replace(/[^\/]*$/, "");
      return m[1] + dir + loc;
    }
    function normalizeRespHeaders(raw, inheritedCookies) {
      var out = {};
      var cookies = (inheritedCookies || []).slice();
      var location = "";
      if (Array.isArray(raw)) {
        for (var i = 0; i < raw.length; i++) {
          var item = raw[i];
          if (!item || !item.field) continue;
          var k = String(item.field);
          var kl = k.toLowerCase();
          var v = item.value == null ? "" : String(item.value);
          if (kl === "set-cookie") {
            if (v) cookies.push(v);
          } else {
            out[k] = v;
            if (kl === "location") location = v;
          }
        }
      } else if (raw && typeof raw === "object") {
        var keys = Object.keys(raw);
        for (var j = 0; j < keys.length; j++) {
          var rk = keys[j];
          var rkl = rk.toLowerCase();
          var rv = raw[rk];
          if (rkl === "set-cookie") {
            if (Array.isArray(rv)) {
              for (var c = 0; c < rv.length; c++) if (rv[c]) cookies.push(String(rv[c]));
            } else if (rv != null && rv !== "") {
              cookies.push(String(rv));
            }
          } else {
            var sv = rv == null ? "" : String(rv);
            out[rk] = sv;
            if (rkl === "location") location = sv;
          }
        }
      }
      if (cookies.length) out["Set-Cookie"] = cookies;
      return { headers: out, cookies: cookies, location: location };
    }
    function cookieJarFromHeader(raw) {
      var jar = {};
      if (!raw) return jar;
      var parts = Array.isArray(raw) ? raw : String(raw).split(";");
      for (var i = 0; i < parts.length; i++) {
        var seg = String(parts[i] || "").split(";")[0];
        var eq = seg.indexOf("=");
        if (eq < 1) continue;
        var k = seg.slice(0, eq).trim();
        var v = seg.slice(eq + 1).trim();
        if (k) jar[k] = v;
      }
      return jar;
    }
    function applySetCookies(jar, cookies) {
      var list = [];
      for (var i = 0; i < cookies.length; i++) {
        // 兼容单个字符串里用逗号拼了多条 Set-Cookie 的实现
        var segs = String(cookies[i] || "").split(/,(?=\s*[^;,=\s]+=)/);
        for (var s = 0; s < segs.length; s++) list.push(segs[s]);
      }
      for (var n = 0; n < list.length; n++) {
        var parts = list[n].split(";");
        var eq = parts[0].indexOf("=");
        if (eq < 1) continue;
        var name = parts[0].slice(0, eq).trim();
        var value = parts[0].slice(eq + 1).trim();
        var expired = false;
        for (var j = 1; j < parts.length; j++) {
          var attr = parts[j].trim();
          var ae = attr.indexOf("=");
          var an = (ae < 0 ? attr : attr.slice(0, ae)).trim().toLowerCase();
          var av = ae < 0 ? "" : attr.slice(ae + 1).trim();
          if (an === "max-age" && av !== "" && !isNaN(Number(av)) && Number(av) <= 0) expired = true;
          if (an === "expires" && av) {
            var at = Date.parse(av);
            if (!isNaN(at) && at <= Date.now()) expired = true;
          }
        }
        if (!name) continue;
        if (expired) delete jar[name];
        else jar[name] = value;
      }
    }
    function cookieJarLine(jar) {
      var parts = [];
      for (var k in jar) if (Object.prototype.hasOwnProperty.call(jar, k)) parts.push(k + "=" + jar[k]);
      return parts.join("; ");
    }
    function stripCookieHeaders(headers) {
      var out = {};
      for (var k in headers) {
        if (Object.prototype.hasOwnProperty.call(headers, k) && k.toLowerCase() !== "cookie") out[k] = headers[k];
      }
      return out;
    }
    function redirectMethod(status, method) {
      // 与 fetch 对齐：301/302 仅 POST 改写为 GET 并去体；303 一律 GET（HEAD 保持）；307/308 保留方法与请求体。
      if (status === 303) return method === "head" ? "head" : "get";
      if (status === 301 || status === 302) return method === "post" ? "get" : method;
      if (status === 307 || status === 308) return method;
      return null;
    }
    g.$task = {
      fetch: function (opts) {
        return new Promise(function (resolve, reject) {
          var followRedirect = !(opts && opts.opts && opts.opts.redirection === false);
          var baseHeaders = Object.assign({}, (opts && opts.headers) || {});
          // Loon $httpClient 的 timeout 单位是 ms（Qx $task.fetch 同为 ms；Surge 兼容层会 /1000）
          var timeoutMs = opts && opts.timeout ? opts.timeout : 15000;
          var initCookie = "";
          for (var hk in baseHeaders) {
            if (Object.prototype.hasOwnProperty.call(baseHeaders, hk) && hk.toLowerCase() === "cookie") initCookie = baseHeaders[hk];
          }
          var jar = cookieJarFromHeader(initCookie);
          function send(url, method, body, hops, accCookies) {
            var m = (method || "GET").toLowerCase();
            var headers = stripCookieHeaders(baseHeaders);
            var cookieLine = cookieJarLine(jar);
            if (cookieLine) headers.Cookie = cookieLine;
            var req = {
              url: url,
              headers: headers,
              timeout: timeoutMs,
              "auto-cookie": false,
              "auto-redirect": false
            };
            if (body !== undefined && body !== null && m !== "get" && m !== "head") {
              req.body = body;
            }
            var fn = g.$httpClient[m] || g.$httpClient.get;
            fn.call(g.$httpClient, req, function (err, resp, data) {
              if (err) return reject({ error: String(err) });
              var status = resp ? (resp.status || resp.statusCode || 0) : 0;
              var norm = normalizeRespHeaders(resp && resp.headers, accCookies);
              // 只把本跳新下发的 Set-Cookie 计入 Cookie Jar，下一跳由此带 Cookie 头。
              applySetCookies(jar, norm.cookies.slice(accCookies.length));
              var isRedirect = status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
              var nextMethod = redirectMethod(status, m);
              if (followRedirect && isRedirect && norm.location && hops < 5 && nextMethod) {
                var nextBody = nextMethod === m ? body : (nextMethod === "get" || nextMethod === "head" ? undefined : body);
                return send(resolveRedirectUrl(url, norm.location), nextMethod, nextBody, hops + 1, norm.cookies);
              }
              resolve({
                statusCode: status,
                headers: norm.headers,
                body: data == null ? "" : String(data)
              });
            });
          }
          send(opts.url, opts.method || "GET", opts.body, 0, []);
        });
      }
    };
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
// === Loon 兼容层结束 ===

// 把 autoLogin 模板同步给 Paperclip（MaYIHEI/paperclip cmcc.js）的 cmcc_login 存储。
// Loon 同一请求只执行第一条命中的 Request Script，本插件的 autoLogin 钩子排在前面，
// Paperclip 的抓取脚本永远选不中；这里代它写一份，避免那边续登用的模板过期。
function cmccSyncPaperclipLogin(plain, tel) {
    try {
        var raw = $prefs.valueForKey("cmcc_login");
        var arr = [];
        if (raw) {
            try { arr = JSON.parse(raw); } catch (e) { arr = []; }
        }
        if (!Array.isArray(arr)) arr = [];
        var mine = String(tel || "");
        var out = [];
        var replaced = false;
        for (var i = 0; i < arr.length; i++) {
            var item = arr[i];
            if (typeof item !== "string") continue;
            var o = null;
            try { o = JSON.parse(item); } catch (e) {}
            var t = o && o.tel ? String(o.tel) : "";
            if (mine && t === mine) {
                if (!replaced) { out.push(plain); replaced = true; }
                continue;
            }
            out.push(item);
        }
        if (!replaced) out.push(plain);
        $prefs.setValueForKey(JSON.stringify(out), "cmcc_login");
    } catch (e) {}
}

function cmccOnAutoLoginCaptured(plain, tel) {
    cmccSyncPaperclipLogin(plain, tel);
}
