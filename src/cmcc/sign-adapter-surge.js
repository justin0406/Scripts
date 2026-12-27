// === Surge 兼容层（将 QX API 适配至 Surge 官方 Scripting API）===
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
    g.$task = {
      fetch: function (opts) {
        return new Promise(function (resolve, reject) {
          var followRedirect = !(opts && opts.opts && opts.opts.redirection === false);
          var baseHeaders = Object.assign({}, (opts && opts.headers) || {});
          var timeoutSec = opts && opts.timeout ? opts.timeout / 1000 : 15;
          function send(url, method, body, hops, accCookies) {
            var m = (method || "GET").toLowerCase();
            var req = {
              url: url,
              headers: Object.assign({}, baseHeaders),
              timeout: timeoutSec,
              "auto-cookie": false,
              "auto-redirect": false,
              "full-header-mode": true
            };
            if (body !== undefined && body !== null && m !== "get" && m !== "head") {
              req.body = body;
            }
            var fn = g.$httpClient[m] || g.$httpClient.get;
            fn.call(g.$httpClient, req, function (err, resp, data) {
              if (err) return reject({ error: String(err) });
              var status = resp ? (resp.status || resp.statusCode || 0) : 0;
              var norm = normalizeRespHeaders(resp && resp.headers, accCookies);
              var isRedirect = status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
              if (followRedirect && isRedirect && norm.location && hops < 5 && (m === "get" || m === "head" || status === 303)) {
                var nextUrl = resolveRedirectUrl(url, norm.location);
                var nextMethod = status === 303 ? "get" : m;
                return send(nextUrl, nextMethod, undefined, hops + 1, norm.cookies);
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
// === Surge 兼容层结束 ===

// 共享核心在 autoLogin 抓包后的钩子：Loon 版用于同步 Paperclip 的 cmcc_login；Surge 版留空，保持核心单源。
function cmccOnAutoLoginCaptured() {}
