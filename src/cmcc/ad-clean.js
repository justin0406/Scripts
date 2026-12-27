//2026/12/19
/*
@Name：中国移动 App 净化
@Author：TG@ZenMoFiShi
@Version：1.0.0
[rewrite_local]
^https:\/\/client\.app\.coc\.10086\.cn\/biz-orange\/(DN\/init\/getNavigation|DN\/bottomNavigationService\/getNavigationInfo|DN\/homePage\/getTopAreaList|DN\/multipleInterfaces\/aggregationData|DN\/myPageNew\/getMyPageNew|DN\/mypage\/getMyPageWaterFall|SHS\/codeTable\/getHomeCodeTableList|SHS\/codeTable\/getPointConfiqUration|DH\/toast\/august\/getToast|DH\/message_query\/index\/getLatestPushMsg|DH\/msg\/ph\/unReadTotal|DN\/searchWord\/getSearchWordInfo)(\?|$) url script-response-body https://raw.githubusercontent.com/ZenmoFeiShi/Qx/refs/heads/main/cmcc-ad-clean.js?v=1.0.0
^https:\/\/res\.app\.coc\.10086\.cn\/zmfs\/blank\.png url reject-img
^https:\/\/res\.app\.coc\.10086\.cn\/zmfs\/blank\.html url reject-200
^https?:\/\/client\.app\.coc\.10086\.cn\/biz-orange\/DN\/init\/startInit url reject

[MITM]
hostname = client.app.coc.10086.cn, res.app.coc.10086.cn
*/
// 构建产物（勿直接编辑）：由 src/cmcc/ad-clean.js 与 src/cmcc/crypto.js 单源生成，运行 `node tools/build.mjs` 重新生成，`--check` 校验漂移。
// 上游基线：Tag36/Surge cmcc.sgmodule（cmcc-ad-clean.js v1.3.1，上游参考 commit c48cac0）；本仓审计修复仅改单源，不再与上游逐字节一致。

var CM_KEYS = {
  "14": ["52595630684356316c5632354b59564a", "566a465351315a74566b517852546c51"],
  "2": ["47533756656c6b4a6c35495431757751", "39373931303237333431373131383139"],
  "1": ["555669633036747058674d4e6941706d", "39373931303237333431373131383139"]
};
var CM_SETTINGS_KEY = "CMCC_PURE_SETTINGS";
var CM_SETTINGS_URL = "https://h.app.coc.10086.cn/cmccpure/settings";
var CM_ICON_URL = "https://h.app.coc.10086.cn/cmccpure/icon.png";
var CM_COMM_SEL_URL = "https://h.app.coc.10086.cn/cmccpure/comm_sel.png";
var CM_COMM_UNSEL_URL = "https://h.app.coc.10086.cn/cmccpure/comm_unsel.png";

/* @include cmcc/crypto.js */

var CM_SIGN_STORE = "cmcc_sign_qx_v1";
var CM_DEFAULTS = {
  EnableAdClean: true,
  EnableSign: true,
  SignCapture: true,
  HideTopFamily: false,
  HideTopAge: false,
  HideTopPhone: false,
  HideTopNearby: false,
  HideTopAI: false,
  HideTopEnterprise: false,
  HideBottomAI: true,
  HideBottomVideo: false
};

function cmStoreRead(k) {
  try {
    if (typeof $persistentStore !== "undefined") return $persistentStore.read(k) || "";
    if (typeof $prefs !== "undefined") return $prefs.valueForKey(k) || "";
  } catch (e) {}
  return "";
}
function cmStoreWrite(v, k) {
  try {
    var val = v === null || v === undefined ? "" : String(v);
    if (typeof $persistentStore !== "undefined") return $persistentStore.write(val, k);
    if (typeof $prefs !== "undefined") return $prefs.setValueForKey(val, k);
  } catch (e) {}
  return false;
}

function cmParseArgs() {
  var cfg = Object.assign({}, CM_DEFAULTS);
  function setBool(k, rawVal) {
    if (rawVal === undefined || rawVal === null) return;
    var sv = String(rawVal).trim();
    if (!sv || sv.indexOf("{{{") >= 0) return;
    var target = k === "capture" ? "SignCapture" : k;
    if (!(target in cfg)) return;
    var low = sv.toLowerCase();
    if (low === "true" || low === "1" || low === "yes") cfg[target] = true;
    else if (low === "false" || low === "0" || low === "no") cfg[target] = false;
  }
  try {
    if (typeof $argument !== "undefined" && $argument != null) {
      if (typeof $argument === "object") {
        Object.keys($argument).forEach(function (k) { setBool(k, $argument[k]); });
      } else {
        String($argument).split("&").forEach(function (pair) {
          var eq = pair.indexOf("=");
          if (eq <= 0) return;
          var k = pair.slice(0, eq).trim();
          var v = pair.slice(eq + 1).trim();
          try { v = decodeURIComponent(v); } catch (e) {}
          setBool(k, v);
        });
      }
    }
  } catch (e) {}
  return cfg;
}

var CM_ARG_CFG = cmParseArgs();
var CM_HAS_SAVED = false;
var CM_CFG = (function () {
  var cfg = Object.assign({}, CM_ARG_CFG);
  try {
    var raw = cmStoreRead(CM_SETTINGS_KEY);
    if (raw) {
      var saved = JSON.parse(raw);
      if (saved && typeof saved === "object") {
        var applied = false;
        Object.keys(CM_DEFAULTS).forEach(function (k) {
          if (k in saved) {
            cfg[k] = saved[k] === true || saved[k] === 1 || saved[k] === "1" || saved[k] === "true";
            applied = true;
          }
        });
        if (applied) CM_HAS_SAVED = true;
      }
    }
  } catch (e) {}
  return cfg;
})();

function cmClearScalar(obj, key) {
  var v = obj[key];
  if (typeof v === "string" && v !== "" && v !== "0" && v !== "false") {
    obj[key] = /(show|flag|is|type|status|state|num|count)/i.test(key) ? "0" : "";
    return true;
  }
  if (typeof v === "number" && v !== 0) {
    obj[key] = 0;
    return true;
  }
  if (typeof v === "boolean" && v !== false) {
    obj[key] = false;
    return true;
  }
  return false;
}

function cmClearBubble(n) {
  if (!n || typeof n !== "object") return false;
  var changed = false;
  var zeroFields = ["bubble", "bubbleShow", "isBubble", "showBubble", "redDot", "redPoint", "isRedDot", "showRedDot", "cornerIsShow", "cornerMarkShow", "isCorner", "badgeShow", "markShow", "labelShow"];
  var emptyFields = ["bubbleText", "bubbleText1", "bubbleText2", "bubbleText3", "bubbleText4", "bubbleText5", "bubbleContent", "bubbleImg", "bubbleUrl", "cornerMark", "cornerMarkShowType", "cornerText", "vCornerMark", "badgeText", "tagText", "markText", "tipText", "angleMark", "markImg"];
  for (var i = 0; i < zeroFields.length; i++) {
    var zk = zeroFields[i];
    if (zk in n && n[zk] !== "0" && n[zk] !== 0 && n[zk] !== false && n[zk] !== null) {
      n[zk] = typeof n[zk] === "number" ? 0 : (typeof n[zk] === "boolean" ? false : "0");
      changed = true;
    }
  }
  for (var j = 0; j < emptyFields.length; j++) {
    var ek = emptyFields[j];
    if (ek in n && n[ek] !== "" && n[ek] !== null) {
      n[ek] = "";
      changed = true;
    }
  }
  for (var k in n) {
    if (!Object.prototype.hasOwnProperty.call(n, k)) continue;
    var kl = k.toLowerCase();
    if (kl === "imgselected" || kl === "imgunselected" || kl === "navigationname" || kl === "navigationtitle" || kl === "navigationurl" || kl === "navigationtype" || kl === "navigationid" || kl === "icontype" || kl === "nativefunc" || kl === "lingxiflag" || kl === "lingxipicture" || kl === "lingxipictureglobal") continue;
    if (/(bubble|reddot|redpoint|corner|badge|anglemark)/i.test(k)) {
      var v = n[k];
      if (cmClearScalar(n, k)) {
        changed = true;
      } else if (Array.isArray(v) && v.length) {
        n[k] = [];
        changed = true;
      } else if (v && typeof v === "object" && !Array.isArray(v)) {
        for (var sk in v) {
          if (Object.prototype.hasOwnProperty.call(v, sk) && cmClearScalar(v, sk)) changed = true;
        }
      }
    }
  }
  return changed;
}

function cmCleanTopTab(tab) {
  if (!tab || typeof tab !== "object") return false;
  var changed = cmClearBubble(tab);
  if ("labe" in tab && tab.labe) { tab.labe = null; changed = true; }
  if ("labelState" in tab && String(tab.labelState) !== "1") { tab.labelState = "1"; changed = true; }
  for (var k in tab) {
    if (!Object.prototype.hasOwnProperty.call(tab, k)) continue;
    var kl = k.toLowerCase();
    if (kl === "tabid" || kl === "channelid" || kl === "tabname" || kl === "wordtitle" || kl === "topbackgroundurl" || kl === "labelname" || kl === "labelstate" || kl === "labelid" || kl === "labelcode" || kl === "labeltype" || kl === "labelsort" || kl === "labelorder" || kl === "labelurl" || kl === "name" || kl === "title" || kl === "url" || kl === "jumpurl" || kl === "linkurl" || kl === "navigationurl" || kl === "sort" || kl === "order" || kl === "code" || kl === "type" || kl === "tabmodulelist") continue;
    var v = tab[k];
    if (kl === "labe" || /(img|icon|gif|pic|logo|image|mark|badge|bubble|corner|promo|tag|tip|reddot|redpoint)/i.test(k)) {
      if (typeof v === "string" && v !== "" && v !== "0") {
        tab[k] = /(show|flag|is|state|status|type)/i.test(k) ? "0" : "";
        changed = true;
      } else if (typeof v === "boolean" && v !== false) {
        tab[k] = false;
        changed = true;
      } else if (typeof v === "number" && v !== 0 && /(show|flag|is)/i.test(k)) {
        tab[k] = 0;
        changed = true;
      } else if (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length) {
        tab[k] = {};
        changed = true;
      } else if (Array.isArray(v) && v.length) {
        tab[k] = [];
        changed = true;
      }
    }
  }
  if (Array.isArray(tab.tabModuleList)) {
    tab.tabModuleList.forEach(function (tm) {
      if (!tm || !Array.isArray(tm.tabModuleAdVerList)) return;
      tm.tabModuleAdVerList.forEach(function (ad) {
        if (!ad || typeof ad !== "object") return;
        if (ad.secondaryPic) { ad.secondaryPic = ""; changed = true; }
        if (ad.imageUrl1) { ad.imageUrl1 = ""; changed = true; }
        if (ad.imageUrl) { ad.imageUrl = ""; changed = true; }
        if (ad.adverLabel && String(ad.adverLabel) !== "0") { ad.adverLabel = "0"; changed = true; }
        if (cmClearBubble(ad)) changed = true;
      });
    });
  }
  return changed;
}

function cmShouldHideTopTab(tab) {
  if (!tab || typeof tab !== "object") return false;
  var channelId = String(tab.channelId || "");
  var tabId = String(tab.tabId || "");
  var name = String(tab.wordTitle || tab.tabName || tab.labelName || tab.name || tab.title || "");
  if (channelId === "P00000063396" || tabId === "1" || name === "爱家") return !!CM_CFG.HideTopFamily;
  if (channelId === "P00000063397" || tabId === "2" || name === "网龄") return !!CM_CFG.HideTopAge;
  if (channelId === "P00000090722" || tabId === "3" || name === "手机") return !!CM_CFG.HideTopPhone;
  if (channelId === "P00000090723" || tabId === "4" || name === "附近厅") return !!CM_CFG.HideTopNearby;
  if (channelId === "P00000091555" || channelId === "P00000091557" || tabId === "5" || /^AI/i.test(name)) return !!CM_CFG.HideTopAI;
  if (channelId === "P00000091556" || tabId === "6" || name === "政企" || name === "新政企") return !!CM_CFG.HideTopEnterprise;
  return false;
}

var CM_BOTTOM_VIDEO_IDS = { CT00115: true, CT00108: true, CT00032: true };
var CM_BOTTOM_VIDEO_URL_HINTS = ["/native/common/CT00032", "/native/common/CT00115"];
var CM_BOTTOM_VIDEO_NAMES = ["视频", "探索", "娱乐"];
var CM_BOTTOM_PROTECTED_IDS = { CT00033: true, CT00113: true, ZF10001: true };
var CM_BOTTOM_PROTECTED_NAMES = ["首页", "通信", "通话", "通信顶标", "我的"];

function cmBottomTitle(tab) {
  return String((tab && (tab.navigationTitle || tab.navigationName)) || "");
}
function cmIsProtectedBottomTab(tab) {
  var navId = String((tab && tab.navigationId) || "");
  if (CM_BOTTOM_PROTECTED_IDS[navId]) return true;
  var title = cmBottomTitle(tab);
  return CM_BOTTOM_PROTECTED_NAMES.indexOf(title) >= 0;
}
function cmIsNativeBottomTab(tab) {
  var nf = String((tab && tab.nativeFunc) || "");
  if (nf !== "" && nf !== "0") return true;
  return String((tab && tab.navigationType) || "") === "3";
}
function cmIsBottomVideoTab(tab) {
  if (!tab || cmIsProtectedBottomTab(tab)) return false;
  var navId = String(tab.navigationId || "");
  if (CM_BOTTOM_VIDEO_IDS[navId]) return true;
  var navUrl = String(tab.navigationUrl || "");
  for (var u = 0; u < CM_BOTTOM_VIDEO_URL_HINTS.length; u++) {
    if (navUrl.indexOf(CM_BOTTOM_VIDEO_URL_HINTS[u]) >= 0) return true;
  }
  return CM_BOTTOM_VIDEO_NAMES.indexOf(cmBottomTitle(tab)) >= 0;
}
function cmIsBottomExtraAITab(tab) {
  if (!tab || cmIsProtectedBottomTab(tab)) return false;
  var ic = String(tab.iconType || "");
  if (ic === "6" || ic === "7") return true;
  var title = cmBottomTitle(tab);
  if (/灵犀|^AI/i.test(title) && !cmIsNativeBottomTab(tab)) return true;
  return false;
}
function cmIsSlotContinuous(list) {
  var seen = {}, max = 0;
  for (var i = 0; i < list.length; i++) {
    var t = String((list[i] && list[i].iconType) || "");
    if (!t) continue;
    seen[t] = true;
    var n = parseInt(t, 10);
    if (!isNaN(n) && n > max) max = n;
  }
  for (var s = 1; s <= max; s++) {
    if (!seen[String(s)]) return false;
  }
  return true;
}

function cmTabs(list) {
  if (!Array.isArray(list)) return false;
  var working = list.slice();
  var changed = false;

  // 1. 按安全规则尝试移除可安全删除的底栏项（非核心保护项 + 删后 iconType 仍保持连续）
  for (var i = working.length - 1; i >= 0; i--) {
    var tab = working[i];
    if (!tab || cmIsProtectedBottomTab(tab)) continue;
    var wantDelete = false;
    if (CM_CFG.HideBottomAI && cmIsBottomExtraAITab(tab)) wantDelete = true;
    if (CM_CFG.HideBottomVideo && cmIsBottomVideoTab(tab) && !cmIsNativeBottomTab(tab)) wantDelete = true;
    if (!wantDelete) continue;
    var trial = working.slice(0, i).concat(working.slice(i + 1));
    if (cmIsSlotContinuous(trial)) {
      working = trial;
      changed = true;
    }
  }

  // 2. 处理灵犀/AI 图标字段、通信底栏自带红标图与红点气泡（不破坏正常槽位）
  for (var j = 0; j < working.length; j++) {
    var n = working[j];
    if (!n) continue;
    if (CM_CFG.HideBottomAI) {
      if (String(n.lingxiFlag || "0") !== "0" || n.lingxiPicture || n.lingxiPictureGlobal) {
        n.lingxiFlag = "0";
        n.lingxiPicture = "";
        n.lingxiPictureGlobal = "";
        changed = true;
      }
    }
    var title = cmBottomTitle(n);
    if (title === "通信" || title === "通话") {
      if (n.imgSelected !== CM_COMM_SEL_URL) { n.imgSelected = CM_COMM_SEL_URL; changed = true; }
      if (n.imgUnSelected !== CM_COMM_UNSEL_URL) { n.imgUnSelected = CM_COMM_UNSEL_URL; changed = true; }
    }
    if (cmClearBubble(n)) changed = true;
  }

  if (changed) {
    list.length = 0;
    for (var k = 0; k < working.length; k++) list.push(working[k]);
  }
  return changed;
}
function cmNoCorner(o, depth) {
  if (!o || typeof o !== "object" || depth > 12) return;
  if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) cmNoCorner(o[i], depth + 1); return; }
  if (o.cornerIsShow === "1") {
    o.cornerIsShow = "2";
    if ("cornerMarkType" in o) o.cornerMarkType = "0";
    if ("cornerMarkShow" in o) o.cornerMarkShow = "0";
    if ("cornerMarkShowType" in o) o.cornerMarkShowType = "";
    if ("cornerMark" in o) o.cornerMark = "";
    if ("isCorner" in o) o.isCorner = "0";
  }
  for (var k in o) if (typeof o[k] === "object") cmNoCorner(o[k], depth + 1);
}

var CM_RULES = {
  "DN/init/getNavigation": function (b) {
    var c = false;
    if (b.bnavigationService && Array.isArray(b.bnavigationService.navigationList)) {
      if (cmTabs(b.bnavigationService.navigationList)) c = true;
    }
    if (b.labelList && Array.isArray(b.labelList.topTabList)) {
      var origLen = b.labelList.topTabList.length;
      b.labelList.topTabList = b.labelList.topTabList.filter(function (tab) {
        return !cmShouldHideTopTab(tab);
      });
      if (b.labelList.topTabList.length !== origLen) c = true;
      b.labelList.topTabList.forEach(function (tab) {
        if (cmCleanTopTab(tab)) c = true;
      });
    }
    return c;
  },
  "DN/bottomNavigationService/getNavigationInfo": function (b) {
    if (!Array.isArray(b.configProvinceList)) return false;
    var c = false;
    for (var i = 0; i < b.configProvinceList.length; i++) if (cmTabs(b.configProvinceList[i].navigationList)) c = true;
    return c;
  },
  "DN/titleBar/getIcon": function (b) {
    if (!b || !Array.isArray(b.areaList)) return false;
    var c = false;
    b.areaList.forEach(function (area) {
      if (!area || !Array.isArray(area.moduleList)) return;
      area.moduleList.forEach(function (m) {
        if (m && String(m.moduleId) === "title_icon" && Array.isArray(m.adverList) && m.adverList.length) {
          m.adverList = [];
          c = true;
        }
      });
    });
    return c;
  },
  "DN/homePage/getTopAreaList": function (b) {
    if (!Array.isArray(b.areaList)) return false;
    var keep = b.areaList.filter(function (a) {
      return (a.moduleList || []).some(function (m) {
        return m.moduleId === "XBMB01" || m.moduleId === "XBZB01" || m.moduleId === "XBTB01";
      });
    });
    if (!keep.length) return false;
    var c = keep.length !== b.areaList.length || b.lastPage !== true;
    keep.forEach(function (area) {
      if (Array.isArray(area.moduleList)) {
        var modLen = area.moduleList.length;
        area.moduleList = area.moduleList.filter(function (m) {
          return !(m && /^XBYYW/i.test(String(m.moduleId || "")));
        });
        if (area.moduleList.length !== modLen) c = true;
      }
      (area.moduleList || []).forEach(function (m) {
        if (m && m.moduleId === "XBTB01" && Array.isArray(m.codeTableList)) {
          var beforeLen = m.codeTableList.length;
          m.codeTableList = m.codeTableList.filter(function (tab) { return !cmShouldHideTopTab(tab); });
          if (m.codeTableList.length !== beforeLen) c = true;
          m.codeTableList.forEach(function (tab) { if (cmCleanTopTab(tab)) c = true; });
        }
        if (m && m.moduleId === "XBZB01" && Array.isArray(m.adverList)) {
          m.adverList.forEach(function (ad) {
            if (!ad) return;
            if (String(ad.cornerIsShow) === "1" || String(ad.vCornerMarkShow) === "1" || String(ad.vCornerMark || "")) {
              ad.cornerIsShow = "0";
              ad.vCornerMarkShow = "0";
              ad.vCornerMark = "";
              c = true;
            }
          });
        }
      });
    });
    b.areaList = keep;
    b.lastPage = true;
    b.lastAreaId = keep[keep.length - 1].areaId;
    return c;
  },
  "DN/multipleInterfaces/aggregationData": function (b) {
    var c = false;
    ["popUpList", "drawerOpens"].forEach(function (k) {
      if (Array.isArray(b[k]) && b[k].length) { b[k] = []; c = true; }
    });
    ["systematicNotification", "englishPop", "esimPopup", "topPullSecond", "lingxiEpiphany", "cardPopup", "cardReminderPopup", "iopBridalGiftPopup", "iopBirthdayPopup", "userLocationPop", "clipboardPop"].forEach(function (k) {
      if (b[k] && typeof b[k] === "object" && Object.keys(b[k]).length) { b[k] = {}; c = true; }
    });
    var s = b.suspensionAdver;
    if (s && typeof s === "object") {
      ["pageList", "suspensionList", "liveSuspensionList", "lingXiPageList", "floatingWindow"].forEach(function (k) {
        if (Array.isArray(s[k]) && s[k].length) { s[k] = []; c = true; }
        else if (s[k] && typeof s[k] === "object" && !Array.isArray(s[k]) && Object.keys(s[k]).length) { s[k] = {}; c = true; }
      });
    }
    if (b.cardAdvers && Array.isArray(b.cardAdvers.dataList) && b.cardAdvers.dataList.length) { b.cardAdvers.dataList = []; c = true; }
    return c;
  },
  "DN/myPageNew/getMyPageNew": function (b) {
    if (!Array.isArray(b.areaList)) return false;
    var before = JSON.stringify(b);
    if (CM_CFG.EnableAdClean) {
      var svc = function (a) { return /我的服务/.test(String(a.areaName)); };
      if (b.areaList.some(svc)) {
        b.areaList = b.areaList.filter(function (a) { return svc(a) || String(a.areaName) === "标题栏服务入口"; });
        if (Array.isArray(b.cubeList)) b.cubeList = b.cubeList.filter(svc);
        b.areaList.filter(svc).forEach(function (a) { cmNoCorner(a, 0); });
        (b.cubeList || []).forEach(function (a) { cmNoCorner(a, 0); });
      }
    }
    cmInjectSettingsEntry(b.cubeList);
    cmInjectSettingsEntry(b.areaList);
    return JSON.stringify(b) !== before;
  },
  "DH/MyPage/getFamilyCube": function (b) {
    if (!b || !Array.isArray(b.areaList)) return false;
    var before = JSON.stringify(b);
    cmInjectSettingsEntry(b.areaList);
    if (CM_CFG.EnableAdClean) {
      b.areaList.forEach(function (a) {
        if (a && (String(a.areaId) === "20260104006" || /我的服务/.test(String(a.areaName)))) cmNoCorner(a, 0);
      });
    }
    return JSON.stringify(b) !== before;
  },
  "SHS/codeTable/getHomeCodeTableList": function (b) {
    var list = Array.isArray(b) ? b : (b && Array.isArray(b.codeTableList) ? b.codeTableList : (b && Array.isArray(b.topTabList) ? b.topTabList : (b && Array.isArray(b.list) ? b.list : null)));
    if (!list) return false;
    var c = false;
    list.forEach(function (i) {
      if (!i || typeof i !== "object") return;
      if (i.labe) { i.labe = null; i.labelState = "1"; c = true; }
      if (cmCleanTopTab(i)) c = true;
    });
    return c;
  },
  "SHS/codeTable/getPointConfiqUration": function (b) {
    if (!b || !Array.isArray(b.myPageDatas)) return false;
    var c = false;
    b.myPageDatas.forEach(function (g) {
      (g || []).forEach(function (i) {
        if (i && (i.showCornerMark || i.cornerMark)) { i.showCornerMark = null; i.cornerMark = null; i.cornerMarkType = null; c = true; }
      });
    });
    return c;
  },
  "DH/toast/august/getToast": function (b) {
    var c = (b.activity && b.activity.length) || (b.service && b.service.length);
    if (!c) return false;
    b.activity = []; b.service = [];
    return true;
  },
  "DH/message_query/index/getLatestPushMsg": function (b) {
    if (!Array.isArray(b.msgList) || !b.msgList.length) return false;
    b.msgList = [];
    return true;
  },
  "DH/msg/ph/unReadTotal": function (b) {
    if (!b || typeof b !== "object" || (!b.msgunread && !b.actunread)) return false;
    b.msgunread = 0; b.actunread = 0;
    return true;
  },
  "DN/searchWord/getSearchWordInfo": function (b) {
    if (!b || !Array.isArray(b.searchWordList) || !b.searchWordList.length) return false;
    b.searchWordList = [];
    return true;
  }
};

function cmInjectSettingsEntry(areas) {
  if (!Array.isArray(areas)) return false;
  var changed = false;
  areas.forEach(function (area) {
    if (!area || !Array.isArray(area.moduleList)) return;
    if (String(area.areaId || "") !== "20260104006" && !/我的服务/.test(String(area.areaName || ""))) return;
    var mod = null;
    for (var i = 0; i < area.moduleList.length; i++) {
      var m = area.moduleList[i];
      if (m && String(m.moduleId || "") === "msiconmd" && Array.isArray(m.adverList) && m.adverList.length) {
        mod = m;
        break;
      }
    }
    if (!mod) return;
    if (mod.adverList.some(function (x) { return x && String(x.markId) === "cmccpure_settings_entry"; })) return;

    var ref = null;
    for (var j = 0; j < mod.adverList.length; j++) {
      var cand = mod.adverList[j];
      if (cand && String(cand.actionType) === "1" && /^https:\/\/h\.app\.coc\.10086\.cn\//.test(String(cand.linkUrl || ""))) {
        ref = cand;
        break;
      }
    }
    if (!ref) {
      for (var k = 0; k < mod.adverList.length; k++) {
        var c2 = mod.adverList[k];
        if (c2 && String(c2.actionType) === "1" && /^https:\/\//.test(String(c2.linkUrl || "")) && String(c2.linkUrl || "").indexOf("chinamobileapp") < 0) {
          ref = c2;
          break;
        }
      }
    }
    var item = ref ? JSON.parse(JSON.stringify(ref)) : {
      advBusiType: "627",
      planType: "1",
      operationCode: "19916",
      marketionType: "10",
      source: "qqd",
      isShare: "0",
      contactDown: "0",
      creatorType: "0",
      isFlowSlice: 0,
      terminalIntelligence: "0",
      operationType: "19",
      isFttr: "0"
    };
    item.markId = "cmccpure_settings_entry";
    item.channelId = "P00000999999";
    item.actionType = "1";
    item.linkUrl = CM_SETTINGS_URL;
    if ("actionUrl" in item) item.actionUrl = CM_SETTINGS_URL;
    if ("iconCode" in item) item.iconCode = CM_SETTINGS_URL;
    item.imageUrl = CM_ICON_URL;
    item.markTitle = "净化设置";
    item.vSubject1 = "净化设置";
    item.mainHeading = "净化设置";
    item.cornerIsShow = "2";
    item.cornerMarkType = "0";
    item.cornerMarkShow = "";
    item.cornerMarkShowType = "";
    item.cornerMark = "";

    var pos = Math.min(7, mod.adverList.length);
    mod.adverList.splice(pos, 0, item);
    for (var p = 0; p < mod.adverList.length; p++) {
      if (mod.adverList[p] && typeof mod.adverList[p] === "object") {
        mod.adverList[p].adverLocation = (p + 1 < 10 ? "0" : "") + String(p + 1);
      }
    }
    changed = true;
  });
  return changed;
}

function cmReadSignSummary() {
  var list = [];
  try {
    var raw = cmStoreRead(CM_SIGN_STORE);
    if (!raw) return list;
    var db = JSON.parse(raw);
    if (!db || typeof db !== "object") return list;
    if (db.version === 2 && db.accounts && typeof db.accounts === "object") {
      var order = Array.isArray(db.order) ? db.order.filter(function (k) { return !!db.accounts[k]; }) : [];
      Object.keys(db.accounts).forEach(function (k) { if (order.indexOf(k) < 0) order.push(k); });
      order.forEach(function (k, idx) {
        var st = db.accounts[k] || {};
        var hasAuto = !!(st.tpl || st.appToken);
        var hasH5 = !!(st.jwt || st.h5Token || st.h5Cookie);
        var status = hasAuto && hasH5 ? "就绪（支持自动续期）" : (hasH5 ? "就绪（仅签到 CK）" : (hasAuto ? "已抓登录态，待进签到页" : "信息不完整"));
        list.push({ label: "账号 " + (idx + 1), status: status });
      });
    } else if (db.tpl || db.appToken || db.jwt || db.h5Cookie || db.h5Token) {
      list.push({ label: "账号 1", status: "就绪（旧版存储）" });
    }
  } catch (e) {}
  return list;
}

function cmReply(status, contentType, body) {
  return {
    response: {
      status: status,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store, no-cache, must-revalidate"
      },
      body: body
    }
  };
}

function cmReadRequestJson() {
  if (typeof $request === "undefined" || !$request) return null;
  var raw = typeof $request.body === "string" ? $request.body : "";
  if (!raw && $request.bodyBytes) {
    try {
      var u8 = $request.bodyBytes instanceof Uint8Array ? $request.bodyBytes : new Uint8Array($request.bodyBytes);
      raw = cmUtf8Dec(u8);
    } catch (e) { raw = ""; }
  }
  if (!raw) return null;
  try {
    var o = JSON.parse(raw);
    return o && typeof o === "object" ? o : null;
  } catch (e) { return null; }
}

function cmHandleSettingsPage() {
  var url = String(($request && $request.url) || "");
  var method = String(($request && $request.method) || "GET").toUpperCase();
  function rejectNonPost() {
    return cmReply(405, "application/json; charset=utf-8", '{"ok":false,"error":"method_not_allowed"}');
  }
  var GROUPS = [
    {
      title: "总开关与每日签到",
      items: [
        { k: "EnableAdClean", n: "开启去广告与界面净化" },
        { k: "EnableSign", n: "开启每日自动签到" },
        { k: "SignCapture", n: "开启签到 CK 抓包" }
      ]
    },
    {
      title: "首页顶部栏",
      items: [
        { k: "HideTopFamily", n: "隐藏「爱家」" },
        { k: "HideTopAge", n: "隐藏「网龄」" },
        { k: "HideTopPhone", n: "隐藏「手机」" },
        { k: "HideTopNearby", n: "隐藏「附近厅」" },
        { k: "HideTopAI", n: "隐藏「AI 尝鲜」" },
        { k: "HideTopEnterprise", n: "隐藏「政企」" }
      ]
    },
    {
      title: "底部导航栏",
      items: [
        { k: "HideBottomAI", n: "隐藏底部 AI / 灵犀入口" },
        { k: "HideBottomVideo", n: "隐藏底栏「视频 / 探索 / 娱乐」" }
      ]
    }
  ];
  var ALL_KEYS = Object.keys(CM_DEFAULTS);

  if (/\/cmccpure\/save(?:\?|$)/.test(url)) {
    if (method !== "POST") return rejectNonPost();
    var inc = cmReadRequestJson() || {};
    var qIdx = url.indexOf("?");
    if (qIdx >= 0) {
      url.slice(qIdx + 1).split("&").forEach(function (pair) {
        var eq = pair.indexOf("=");
        if (eq <= 0) return;
        var k = pair.slice(0, eq), v = pair.slice(eq + 1);
        try { k = decodeURIComponent(k); v = decodeURIComponent(v); } catch (e) {}
        if (k && v !== "") inc[k] = (v === "1" || v === "true") ? 1 : 0;
      });
    }
    var clean = {};
    var hasAny = false;
    ALL_KEYS.forEach(function (k) {
      if (k in inc) {
        clean[k] = (inc[k] === true || inc[k] === 1 || inc[k] === "1" || inc[k] === "true") ? 1 : 0;
        hasAny = true;
      }
    });
    if (!hasAny) return cmReply(400, "application/json; charset=utf-8", '{"ok":false}');
    var payload = JSON.stringify(clean);
    cmStoreWrite(payload, CM_SETTINGS_KEY);
    var ok = true;
    try {
      var check = JSON.parse(cmStoreRead(CM_SETTINGS_KEY) || "null");
      ok = !!check && ALL_KEYS.every(function (k) { return !(k in clean) || Number(check[k]) === clean[k]; });
    } catch (e) { ok = false; }
    return cmReply(ok ? 200 : 400, "application/json; charset=utf-8", JSON.stringify({ ok: ok, cur: clean }));
  }

  if (/\/cmccpure\/reset(?:\?|$)/.test(url)) {
    if (method !== "POST") return rejectNonPost();
    cmStoreWrite("", CM_SETTINGS_KEY);
    return cmReply(200, "application/json; charset=utf-8", '{"ok":true}');
  }

  if (/\/cmccpure\/clear_sign(?:\?|$)/.test(url)) {
    if (method !== "POST") return rejectNonPost();
    cmStoreWrite("", CM_SIGN_STORE);
    return cmReply(200, "application/json; charset=utf-8", '{"ok":true}');
  }

  var cur = {};
  ALL_KEYS.forEach(function (k) { cur[k] = CM_CFG[k] ? 1 : 0; });
  var accounts = cmReadSignSummary();
  var data = JSON.stringify({ groups: GROUPS, cur: cur, accounts: accounts }).replace(/</g, "\\u003c");
  var html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>净化设置</title><style>' +
    ':root{--bg:#f2f2f7;--card:#fff;--fg:#1c1c1e;--sub:#8e8e93;--line:#e5e5ea;--acc:#007aff;--danger:#ff3b30}' +
    '@media(prefers-color-scheme:dark){:root{--bg:#000;--card:#1c1c1e;--fg:#f2f2f7;--line:#38383a;--acc:#0a84ff;--danger:#ff453a}}' +
    '*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}body{margin:0;background:var(--bg);color:var(--fg);font:16px -apple-system,"PingFang SC",sans-serif;padding:4px 16px calc(92px + env(safe-area-inset-bottom))}' +
    '.sec{font-size:13px;color:var(--sub);margin:16px 4px 6px}.card{background:var(--card);border-radius:12px;overflow:hidden}' +
    '.row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-top:1px solid var(--line)}.row:first-child{border-top:0}' +
    '.val{font-size:13px;color:var(--sub);flex:none}' +
    '.sw{position:relative;width:51px;height:31px;flex:none}.sw input{display:none}' +
    '.sw i{position:absolute;inset:0;border-radius:31px;background:var(--line);transition:background .15s}.sw i:after{content:"";position:absolute;left:2px;top:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.2);transition:transform .15s}' +
    '.sw input:checked+i{background:#34c759}.sw input:checked+i:after{transform:translateX(20px)}' +
    '.danger-btn{width:100%;padding:12px 16px;border:0;border-top:1px solid var(--line);background:transparent;color:var(--danger);font-size:15px;font-weight:500;text-align:center}' +
    '.bar{position:fixed;left:0;right:0;bottom:0;display:flex;gap:10px;padding:10px 16px calc(10px + env(safe-area-inset-bottom));background:var(--bg);border-top:1px solid var(--line)}' +
    '.bar button{flex:1;height:46px;border:0;border-radius:12px;font-size:16px;font-weight:600;white-space:nowrap}.save{background:var(--acc);color:#fff}.reset{background:var(--card);color:var(--fg)}' +
    '#toast{position:fixed;left:50%;top:42%;transform:translateX(-50%);background:rgba(0,0,0,.82);color:#fff;padding:10px 18px;border-radius:10px;font-size:14px;display:none;z-index:99}' +
    '</style></head><body><div id="app"></div>' +
    '<div class="bar"><button class="reset" id="reset">恢复默认</button><button class="save" id="save">保存</button></div><div id="toast"></div>' +
    '<script>var D=' + data + ';var V={};var CBS={};var KEYS=[];' +
    'var app=document.getElementById("app");' +
    'function renderGroups(){D.groups.forEach(function(g,gi){var h=document.createElement("div");h.className="sec";h.textContent=g.title;app.appendChild(h);var c=document.createElement("div");c.className="card";' +
    'g.items.forEach(function(it){KEYS.push(it.k);V[it.k]=D.cur[it.k]?1:0;var r=document.createElement("div");r.className="row";var t=document.createElement("div");t.textContent=it.n;r.appendChild(t);' +
    'var l=document.createElement("label");l.className="sw";var cb=document.createElement("input");cb.type="checkbox";cb.checked=!!V[it.k];CBS[it.k]=cb;cb.onchange=function(){V[it.k]=cb.checked?1:0};l.appendChild(cb);l.appendChild(document.createElement("i"));r.appendChild(l);c.appendChild(r)});app.appendChild(c);' +
    'if(gi===0){var ah=document.createElement("div");ah.className="sec";ah.textContent="已保存签到账号（共 "+D.accounts.length+" 个）";app.appendChild(ah);var ac=document.createElement("div");ac.className="card";ac.id="accCard";' +
    'if(!D.accounts.length){var er=document.createElement("div");er.className="row";var et=document.createElement("div");et.textContent="暂无已保存账号";er.appendChild(et);ac.appendChild(er)}' +
    'else{D.accounts.forEach(function(a){var ar=document.createElement("div");ar.className="row";var l=document.createElement("div");l.textContent=a.label;var rv=document.createElement("div");rv.className="val";rv.textContent=a.status;ar.appendChild(l);ar.appendChild(rv);ac.appendChild(ar)});' +
    'var clr=document.createElement("button");clr.className="danger-btn";clr.textContent="清空已保存签到账号";var ca=0;clr.onclick=function(){if(!ca){ca=1;clr.textContent="再点一次确认清空";setTimeout(function(){ca=0;clr.textContent="清空已保存签到账号"},2500);return}' +
    'fetch("/cmccpure/clear_sign?_t="+Date.now(),{method:"POST"}).then(function(r){return r.json()}).then(function(j){if(j&&j.ok){toast("已清空签到账号");setTimeout(function(){location.replace("/cmccpure/settings?_t="+Date.now())},700)}else{toast("清空失败")}}).catch(function(){toast("清空失败")})};ac.appendChild(clr)}app.appendChild(ac)}})}' +
    'renderGroups();' +
    'function toast(m){var t=document.getElementById("toast");t.textContent=m;t.style.display="block";setTimeout(function(){t.style.display="none"},1800)}' +
    'document.getElementById("save").onclick=function(){KEYS.forEach(function(k){if(CBS[k])V[k]=CBS[k].checked?1:0});var qs=KEYS.map(function(k){return encodeURIComponent(k)+"="+(V[k]?1:0)}).join("&")+"&_t="+Date.now();' +
    'fetch("/cmccpure/save?"+qs,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(V)}).then(function(r){return r.json()}).then(function(j){if(j&&j.ok){toast("已保存，划掉重开中国移动生效")}else{toast("保存失败")}}).catch(function(){toast("保存失败：请检查 Surge MITM 与脚本")})};' +
    'var armed=0;document.getElementById("reset").onclick=function(){var b=this;if(!armed){armed=1;b.textContent="再点一次确认";setTimeout(function(){armed=0;b.textContent="恢复默认"},2500);return}' +
    'fetch("/cmccpure/reset?_t="+Date.now(),{method:"POST"}).then(function(r){return r.json()}).then(function(j){if(j&&j.ok){toast("已恢复默认，重开生效");setTimeout(function(){location.replace("/cmccpure/settings?_t="+Date.now())},700)}else{toast("恢复默认失败")}}).catch(function(){toast("恢复默认失败")})};' +
    '</script></body></html>';
  return cmReply(200, "text/html; charset=utf-8", html);
}

function cmHeader(h, name) {
  for (var k in h) if (k.toLowerCase() === name) return k;
  return null;
}
function cmMain() {
  if (typeof $request !== "undefined" && $request && /^https?:\/\/h\.app\.coc\.10086\.cn\/cmccpure\//.test(String($request.url || ""))) {
    return cmHandleSettingsPage();
  }
  if (typeof $response === "undefined" || !$response) return null;
  var m = /\/biz-orange\/([^?#]+)/.exec($request.url);
  var path = m && m[1];
  if (!CM_CFG.EnableAdClean && path !== "DN/myPageNew/getMyPageNew" && path !== "DH/MyPage/getFamilyCube") return null;
  var rule = path && CM_RULES[path];
  var empty = CM_CFG.EnableAdClean && path === "DN/mypage/getMyPageWaterFall";
  if (!rule && !empty) return null;
  var rh = $response.headers || {}, qh = $request.headers || {};
  var penKey = cmHeader(rh, "x-pen");
  var penVal = penKey ? String(rh[penKey]) : "";
  var pair = penVal && CM_KEYS[penVal];
  if (!pair || cmHeader(rh, "xd")) return null;
  var body = $response.body;
  if (typeof body !== "string" || !body.length) return null;

  var envelope = null;
  var cipherB64 = body;
  if (penVal === "1" && body.trim().charAt(0) === "{") {
    envelope = JSON.parse(body);
    if (!envelope || typeof envelope.body !== "string" || !envelope.body.length) return null;
    cipherB64 = envelope.body;
  }

  var ct = cmB64Dec(cipherB64);
  if (!ct) return null;
  var key = cmHex(pair[0]), iv = cmHex(pair[1]);
  var pt = CM_AES.decrypt(ct, key, iv);
  if (!pt) return null;
  var obj = JSON.parse(cmUtf8Dec(pt));
  if (!obj || obj.retCode !== "000000" || obj.rspBody === undefined || obj.rspBody === null) return null;
  if (empty) {
    if (Array.isArray(obj.rspBody) && !obj.rspBody.length) return null;
    obj.rspBody = [];
  } else if (!rule(obj.rspBody)) return null;

  var encOut = cmB64Enc(CM_AES.encrypt(cmUtf8Enc(JSON.stringify(obj)), key, iv));
  var finalBody = encOut;
  if (envelope) {
    envelope.body = encOut;
    finalBody = JSON.stringify(envelope);
  }

  var headers = {};
  for (var k in rh) {
    var kl = k.toLowerCase();
    if (kl === "content-encoding" || kl === "transfer-encoding" || kl === "content-length") continue;
    headers[k] = rh[k];
  }
  var tk = cmHeader(rh, "r-token"), nk = cmHeader(qh, "x-nonce");
  if (tk) {
    if (!nk) return null;
    headers[tk] = cmMd5(String(qh[nk]) + "+" + finalBody);
  }
  return { body: finalBody, headers: headers };
}
var cmResult = null;
try { cmResult = cmMain(); } catch (e) { cmResult = null; }
$done(cmResult || {});
