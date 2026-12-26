// ==UserScript==
// @name         raccoon2api 免登录领取
// @namespace    https://github.com/justin0406/Scripts
// @version      1.0.0
// @description  小浣熊每日积分：读取面板一次性票据，自动写入该账号 Cookie 并打开官方领取页（验证码仍需手动通过）
// @author       justin0406
// @match        https://xiaohuanxiong.com/*
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==
(function () {
  'use strict';
  if (window.top !== window.self) return;
  var GATEWAY = 'https://raccoon.343177.xyz';
  var KEY = 'rc_claim_ticket';
  var pick = function () {
    var m = /[#&?]rc_ticket=([A-Za-z0-9_-]+)/.exec(location.href || '');
    if (m && m[1]) return m[1];
    var n = '';
    try { n = window.name || ''; } catch (e) {}
    if (n.indexOf('rc_ticket_') === 0) return n.slice(10);
    return '';
  };
  var ticket = pick();
  try {
    if (ticket) sessionStorage.setItem(KEY, ticket);
    else ticket = sessionStorage.getItem(KEY) || '';
  } catch (e) {}
  if (!ticket) return;
  var clearTicket = function () {
    try { sessionStorage.removeItem(KEY); } catch (e) {}
    try { if ((window.name || '').indexOf('rc_ticket_') === 0) window.name = ''; } catch (e) {}
  };
  fetch(GATEWAY + '/claim/bm/' + encodeURIComponent(ticket), {
    credentials: 'omit',
    cache: 'no-store'
  }).then(function (r) {
    return r.json();
  }).then(function (d) {
    if (!d || !d.token) {
      clearTicket();
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      try { alert('小浣熊领取：' + ((d && d.error) || '票据无效或已过期，请回面板重新点「领取」')); } catch (e) {}
      return;
    }
    // 清掉可能残留的上一个账号 cookie（含 host-only 与 domain cookie），再写本账号两个会话 cookie
    var names = ['xhx_token', 'raccoon_token', 'raccoon_refresh_token', 'user_id', 'user_name', 'office_identity'];
    for (var i = 0; i < names.length; i++) {
      document.cookie = names[i] + '=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      document.cookie = names[i] + '=; path=/; domain=.xiaohuanxiong.com; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    }
    var attrs = '; path=/; domain=.xiaohuanxiong.com; secure; samesite=lax';
    document.cookie = 'xhx_token=' + d.token + attrs;
    document.cookie = 'raccoon_token=' + d.token + attrs;
    clearTicket();
    location.replace('https://xiaohuanxiong.com/work/home');
  }).catch(function (err) {
    // 网络失败：保留 sessionStorage 票据，下一次页面加载会重试（票据 300s 过期）
    try { console.warn('[raccoon-claim] ticket exchange failed', err); } catch (e) {}
  });
})();
