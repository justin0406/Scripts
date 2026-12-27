// SC-14：cmcc-ad-clean.js 的纯函数与 13 条 CM_RULES + /myPageWaterFall 清空规则 fixture 回归。
import test from "node:test";
import assert from "node:assert/strict";
import { loadScript, toHex } from "./_load.mjs";

const FILE = "cmcc/cmcc-ad-clean.js";

function fresh(opts) {
  return loadScript(FILE, opts);
}

function memoryStore(initial = {}) {
  const data = { ...initial };
  return {
    data,
    read(k) {
      return k in data ? data[k] : null;
    },
    write(v, k) {
      data[k] = v == null ? "" : String(v);
      return true;
    },
  };
}

test("cmParseArgs：默认值与字符串/对象两种 $argument 形态", () => {
  const ctx = fresh();
  const def = ctx.cmParseArgs();
  assert.equal(def.EnableAdClean, true);
  assert.equal(def.EnableSign, true);
  assert.equal(def.SignCapture, true);
  assert.equal(def.HideTopFamily, false);
  assert.equal(def.HideBottomAI, true);
  assert.equal(def.HideBottomVideo, false);

  ctx.$argument = "capture=false&HideTopFamily=true&HideBottomVideo=1&HideTopAI=yes&HideTopPhone=0&Unknown=true";
  const a = ctx.cmParseArgs();
  assert.equal(a.SignCapture, false);
  assert.equal(a.HideTopFamily, true);
  assert.equal(a.HideBottomVideo, true);
  assert.equal(a.HideTopAI, true);
  assert.equal(a.HideTopPhone, false);
  assert.ok(!("Unknown" in a));

  ctx.$argument = { HideTopAge: "true", HideTopPhone: "false", HideTopNearby: 1, HideTopAI: "0", capture: "0" };
  const b = ctx.cmParseArgs();
  assert.equal(b.HideTopAge, true);
  assert.equal(b.HideTopPhone, false);
  assert.equal(b.HideTopNearby, true);
  assert.equal(b.HideTopAI, false);
  assert.equal(b.SignCapture, false);

  // 未替换的模板占位符、空值、URL 编码值
  ctx.$argument = "capture={{{capture}}}&HideTopFamily=%74rue&HideTopAge=";
  const c = ctx.cmParseArgs();
  assert.equal(c.SignCapture, true);
  assert.equal(c.HideTopFamily, true);
  assert.equal(c.HideTopAge, false);
});

test("cmHeader：大小写不敏感查找、缺失返回 null", () => {
  const ctx = fresh();
  const h = { "Content-Type": "application/json", "X-Pen": "1", "r-token": "abc" };
  assert.equal(ctx.cmHeader(h, "content-type"), "Content-Type");
  assert.equal(ctx.cmHeader(h, "x-pen"), "X-Pen");
  assert.equal(ctx.cmHeader(h, "r-token"), "r-token");
  assert.equal(ctx.cmHeader(h, "x-missing"), null);
});

test("cmClearBubble：黑名单字段清零/清空，白名单与无关字段保持不变且幂等", () => {
  const ctx = fresh();
  const obj = {
    bubble: "1",
    bubbleShow: 1,
    isBubble: true,
    redDot: "1",
    cornerMarkShow: "1",
    bubbleText: "hot",
    markImg: "x",
    navigationName: "通信",
    navigationTitle: "通信",
    navigationUrl: "https://x",
    iconType: "6",
    nativeFunc: "foo",
    navigationId: "CT00033",
    imgSelected: "a.png",
    cornerExtra: { showFlag: "1", count: 3, title: "t" },
    redDotList: ["a"],
    keepFlag: "1",
    keepNum: 12,
    keepBool: true,
    keepStr: "x",
  };
  assert.equal(ctx.cmClearBubble(obj), true);
  assert.equal(obj.bubble, "0");
  assert.equal(obj.bubbleShow, 0);
  assert.equal(obj.isBubble, false);
  assert.equal(obj.redDot, "0");
  assert.equal(obj.cornerMarkShow, "0");
  assert.equal(obj.bubbleText, "");
  assert.equal(obj.markImg, "");
  assert.equal(obj.cornerExtra.showFlag, "0");
  assert.equal(obj.cornerExtra.count, 0);
  assert.equal(obj.cornerExtra.title, "");
  assert.deepEqual(Array.from(obj.redDotList), []);
  // 保护字段与无关字段不动
  for (const k of ["navigationName", "navigationTitle", "navigationUrl", "iconType", "nativeFunc", "navigationId", "imgSelected"]) {
    assert.equal(obj[k], {
      navigationName: "通信",
      navigationTitle: "通信",
      navigationUrl: "https://x",
      iconType: "6",
      nativeFunc: "foo",
      navigationId: "CT00033",
      imgSelected: "a.png",
    }[k], k);
  }
  assert.equal(obj.keepFlag, "1");
  assert.equal(obj.keepNum, 12);
  assert.equal(obj.keepBool, true);
  assert.equal(obj.keepStr, "x");
  // 幂等：第二次不再改动
  assert.equal(ctx.cmClearBubble(obj), false);
  assert.equal(ctx.cmClearBubble(null), false);
});

test("cmCleanTopTab：清标签/图标/角标，保留标识与文案字段", () => {
  const ctx = fresh();
  const tab = {
    tabId: "1",
    channelId: "P00000063396",
    tabName: "爱家",
    wordTitle: "爱家",
    labe: "x",
    labelState: "0",
    bubble: "1",
    iconUrl: "https://x/icon.png",
    badgeShow: "1",
    tabModuleList: [
      {
        tabModuleAdVerList: [
          { secondaryPic: "a", imageUrl1: "b", imageUrl: "c", adverLabel: "5", bubble: "1" },
          { imageUrl: "", adverLabel: "0" },
        ],
      },
    ],
  };
  assert.equal(ctx.cmCleanTopTab(tab), true);
  assert.equal(tab.labe, null);
  assert.equal(tab.labelState, "1");
  assert.equal(tab.bubble, "0");
  assert.equal(tab.iconUrl, "");
  assert.equal(tab.badgeShow, "0");
  assert.equal(tab.tabId, "1");
  assert.equal(tab.channelId, "P00000063396");
  assert.equal(tab.wordTitle, "爱家");
  assert.equal(tab.tabModuleList[0].tabModuleAdVerList[0].secondaryPic, "");
  assert.equal(tab.tabModuleList[0].tabModuleAdVerList[0].imageUrl1, "");
  assert.equal(tab.tabModuleList[0].tabModuleAdVerList[0].imageUrl, "");
  assert.equal(tab.tabModuleList[0].tabModuleAdVerList[0].adverLabel, "0");
  assert.equal(tab.tabModuleList[0].tabModuleAdVerList[0].bubble, "0");
  assert.equal(ctx.cmCleanTopTab(tab), false);
});

test("cmShouldHideTopTab：各开关只影响对应入口", () => {
  const ctx = fresh();
  const family = { channelId: "P00000063396", wordTitle: "爱家" };
  const age = { tabId: "2", wordTitle: "网龄" };
  const ai = { channelId: "P00000091555", wordTitle: "AI 尝鲜" };
  const ent = { tabId: "6", wordTitle: "政企" };
  const other = { tabId: "9", wordTitle: "精选" };
  assert.equal(ctx.cmShouldHideTopTab(family), false);
  assert.equal(ctx.cmShouldHideTopTab(ai), false);
  ctx.CM_CFG.HideTopFamily = true;
  ctx.CM_CFG.HideTopAI = true;
  ctx.CM_CFG.HideTopEnterprise = true;
  assert.equal(ctx.cmShouldHideTopTab(family), true);
  assert.equal(ctx.cmShouldHideTopTab(age), false);
  assert.equal(ctx.cmShouldHideTopTab(ai), true);
  assert.equal(ctx.cmShouldHideTopTab(ent), true);
  assert.equal(ctx.cmShouldHideTopTab(other), false);
  assert.equal(ctx.cmShouldHideTopTab(null), false);
});

function bottomNavFixture() {
  return [
    { navigationId: "CT00033", navigationTitle: "首页", iconType: "1" },
    { navigationId: "CT00010", navigationTitle: "通信", iconType: "2", imgSelected: "old-sel", imgUnSelected: "old-unsel", bubble: "1" },
    { navigationId: "CT99999", navigationTitle: "AI 灵犀", iconType: "3", lingxiFlag: "1", lingxiPicture: "p", lingxiPictureGlobal: "g" },
    { navigationId: "CT00115", navigationTitle: "视频", iconType: "4" },
  ];
}

test("cmTabs：删 AI/视频入口（槽位仍连续），保护首页/通信并修图标与红点", () => {
  const ctx = fresh();
  ctx.CM_CFG.HideBottomVideo = true;
  const list = bottomNavFixture();
  assert.equal(ctx.cmTabs(list), true);
  assert.deepEqual(list.map((x) => x.navigationId), ["CT00033", "CT00010"]);
  assert.equal(list[0].iconType, "1");
  const comm = list[1];
  assert.equal(comm.imgSelected, ctx.CM_COMM_SEL_URL);
  assert.equal(comm.imgUnSelected, ctx.CM_COMM_UNSEL_URL);
  assert.equal(comm.bubble, "0");
  assert.equal(ctx.cmTabs(list), false);

  // 关闭 HideBottomVideo：视频保留；此时删 AI 会让 iconType 1,2,4 断槽，所以 AI 也保留（只做图标/红点清理）
  const ctx2 = fresh();
  ctx2.CM_CFG.HideBottomVideo = false;
  const list2 = bottomNavFixture();
  assert.equal(ctx2.cmTabs(list2), true);
  assert.deepEqual(list2.map((x) => x.navigationTitle), ["首页", "通信", "AI 灵犀", "视频"]);
  assert.equal(list2[1].imgSelected, ctx2.CM_COMM_SEL_URL);
  // 单独一个槽位连续的 AI 尾项（iconType=3）在 HideBottomVideo=false 时会被删
  const list2b = bottomNavFixture().slice(0, 3);
  assert.equal(ctx2.cmTabs(list2b), true);
  assert.deepEqual(list2b.map((x) => x.navigationTitle), ["首页", "通信"]);

  // 关闭 HideBottomAI 时 AI 保留，但 lingxi 字段不清理
  const ctx3 = fresh();
  ctx3.CM_CFG.HideBottomAI = false;
  const list3 = bottomNavFixture();
  assert.equal(ctx3.cmTabs(list3), true);
  assert.deepEqual(list3.map((x) => x.navigationTitle), ["首页", "通信", "AI 灵犀", "视频"]);
  assert.equal(list3[2].lingxiFlag, "1");

  // 保护项即使叫「视频」也不能删
  const ctx4 = fresh();
  ctx4.CM_CFG.HideBottomVideo = true;
  const list4 = [
    { navigationId: "CT00033", navigationTitle: "首页", iconType: "1" },
    { navigationId: "CT00113", navigationTitle: "视频", iconType: "2" },
  ];
  assert.equal(ctx4.cmTabs(list4), false);
  assert.equal(list4.length, 2);
});

test("cmTabs：删除后 iconType 不连续时保留节点（不破坏槽位）", () => {
  const ctx = fresh();
  ctx.CM_CFG.HideBottomVideo = true;
  const list = [
    { navigationId: "CT00033", navigationTitle: "首页", iconType: "1" },
    { navigationId: "CT00010", navigationTitle: "通信", iconType: "2", imgSelected: ctx.CM_COMM_SEL_URL, imgUnSelected: ctx.CM_COMM_UNSEL_URL },
    { navigationId: "CT00115", navigationTitle: "视频", iconType: "3" },
    { navigationId: "CT00077", navigationTitle: "活动", iconType: "4" },
  ];
  assert.equal(ctx.cmTabs(list), false);
  assert.equal(list.length, 4);
  assert.equal(list[2].navigationTitle, "视频");
});

test("cmInjectSettingsEntry：注入一次「净化设置」入口并重排 adverLocation，重复调用幂等", () => {
  const ctx = fresh();
  const areas = [
    { areaId: "20260104006", areaName: "我的服务", moduleList: [{ moduleId: "other" }] },
    {
      areaId: "x",
      areaName: "我的服务",
      moduleList: [
        {
          moduleId: "msiconmd",
          adverList: [{ markId: "a", actionType: "1", linkUrl: "https://h.app.coc.10086.cn/foo", imageUrl: "old.png" }],
        },
      ],
    },
  ];
  assert.equal(ctx.cmInjectSettingsEntry(areas), true);
  const list = areas[1].moduleList[0].adverList;
  assert.equal(list.length, 2);
  const injected = list.find((x) => x.markId === "cmccpure_settings_entry");
  assert.ok(injected);
  assert.equal(injected.linkUrl, "https://h.app.coc.10086.cn/cmccpure/settings");
  assert.equal(injected.imageUrl, "https://h.app.coc.10086.cn/cmccpure/icon.png");
  assert.equal(injected.markTitle, "净化设置");
  assert.equal(injected.channelId, "P00000999999");
  assert.equal(injected.cornerIsShow, "2");
  assert.deepEqual(list.map((x) => x.adverLocation), ["01", "02"]);
  // 幂等
  assert.equal(ctx.cmInjectSettingsEntry(areas), false);
  assert.equal(list.length, 2);
  // 非目标区域与空 adverList 不注入
  const other = [{ areaId: "1", areaName: "其他", moduleList: [{ moduleId: "msiconmd", adverList: [{ markId: "a" }] }] }];
  assert.equal(ctx.cmInjectSettingsEntry(other), false);
  const empty = [{ areaName: "我的服务", moduleList: [{ moduleId: "msiconmd", adverList: [] }] }];
  assert.equal(ctx.cmInjectSettingsEntry(empty), false);
});

// ------------------------------ CM_RULES fixture ------------------------------

test("CM_RULES 覆盖全部 13 条路由（+ /myPageWaterFall 空数据）", () => {
  const ctx = fresh();
  assert.deepEqual(Object.keys(ctx.CM_RULES).sort(), [
    "DH/MyPage/getFamilyCube",
    "DH/message_query/index/getLatestPushMsg",
    "DH/msg/ph/unReadTotal",
    "DH/toast/august/getToast",
    "DN/bottomNavigationService/getNavigationInfo",
    "DN/homePage/getTopAreaList",
    "DN/init/getNavigation",
    "DN/multipleInterfaces/aggregationData",
    "DN/myPageNew/getMyPageNew",
    "DN/searchWord/getSearchWordInfo",
    "DN/titleBar/getIcon",
    "SHS/codeTable/getHomeCodeTableList",
    "SHS/codeTable/getPointConfiqUration",
  ]);
  for (const [k, fn] of Object.entries(ctx.CM_RULES)) assert.equal(typeof fn, "function", k);
});

test("规则 DN/init/getNavigation：底栏净化 + 顶栏清理/按开关隐藏", () => {
  const make = () => ({
    bnavigationService: {
      navigationList: [
        { navigationId: "CT00033", navigationTitle: "首页", iconType: "1" },
        { navigationId: "CT00010", navigationTitle: "通信", iconType: "2", imgSelected: "a", imgUnSelected: "b", bubble: "1" },
        { navigationId: "CT00099", navigationTitle: "AI 灵犀", iconType: "3" },
      ],
    },
    labelList: {
      topTabList: [
        { tabId: "1", channelId: "P00000063396", wordTitle: "爱家", labe: "x", labelState: "0", bubble: "1" },
        { tabId: "9", channelId: "P00000099999", wordTitle: "精选", labelState: "1" },
      ],
    },
  });
  const ctx = fresh();
  const b = make();
  assert.equal(ctx.CM_RULES["DN/init/getNavigation"](b), true);
  assert.equal(b.bnavigationService.navigationList.length, 2);
  assert.equal(b.labelList.topTabList.length, 2);
  assert.equal(b.labelList.topTabList[0].labe, null);
  assert.equal(b.labelList.topTabList[0].labelState, "1");
  assert.equal(b.labelList.topTabList[0].bubble, "0");
  assert.equal(ctx.CM_RULES["DN/init/getNavigation"](b), false);

  ctx.CM_CFG.HideTopFamily = true;
  const b2 = make();
  assert.equal(ctx.CM_RULES["DN/init/getNavigation"](b2), true);
  assert.deepEqual(b2.labelList.topTabList.map((t) => t.wordTitle), ["精选"]);
});

test("规则 DN/bottomNavigationService/getNavigationInfo、DN/titleBar/getIcon", () => {
  const ctx = fresh();
  const b = {
    configProvinceList: [
      {
        navigationList: [
          { navigationId: "CT00033", navigationTitle: "首页", iconType: "1" },
          { navigationId: "CT00010", navigationTitle: "通信", iconType: "2" },
          { navigationId: "CT99999", navigationTitle: "AI 灵犀", iconType: "3" },
        ],
      },
    ],
  };
  assert.equal(ctx.CM_RULES["DN/bottomNavigationService/getNavigationInfo"](b), true);
  assert.equal(b.configProvinceList[0].navigationList.length, 2);
  assert.equal(ctx.CM_RULES["DN/bottomNavigationService/getNavigationInfo"]({ configProvinceList: "x" }), false);

  const g = {
    areaList: [
      {
        moduleList: [
          { moduleId: "title_icon", adverList: [{ id: 1 }] },
          { moduleId: "keep", adverList: [{ id: 2 }] },
        ],
      },
    ],
  };
  assert.equal(ctx.CM_RULES["DN/titleBar/getIcon"](g), true);
  assert.deepEqual(Array.from(g.areaList[0].moduleList[0].adverList), []);
  assert.equal(g.areaList[0].moduleList[1].adverList.length, 1);
  assert.equal(ctx.CM_RULES["DN/titleBar/getIcon"](g), false);
});

test("规则 DN/homePage/getTopAreaList：只留核心模块区，清顶栏/角标并按开关隐藏入口", () => {
  const make = () => ({
    lastPage: false,
    areaList: [
      {
        areaId: "A1",
        moduleList: [
          { moduleId: "XBMB01" },
          { moduleId: "XBYYW01", adverList: [] },
          {
            moduleId: "XBTB01",
            codeTableList: [
              { tabId: "1", channelId: "P00000063396", wordTitle: "爱家", labe: "x", labelState: "0" },
              { tabId: "9", wordTitle: "精选", labelState: "1" },
            ],
          },
          { moduleId: "XBZB01", adverList: [{ cornerIsShow: "1", vCornerMarkShow: "1", vCornerMark: "hot" }] },
        ],
      },
      { areaId: "A2", moduleList: [{ moduleId: "OTHER" }] },
    ],
  });
  const ctx = fresh();
  const b = make();
  assert.equal(ctx.CM_RULES["DN/homePage/getTopAreaList"](b), true);
  assert.deepEqual(b.areaList.map((a) => a.areaId), ["A1"]);
  const mods = b.areaList[0].moduleList;
  assert.deepEqual(mods.map((m) => m.moduleId), ["XBMB01", "XBTB01", "XBZB01"]);
  const tabs = mods[1].codeTableList;
  assert.equal(tabs.length, 2);
  assert.equal(tabs[0].labe, null);
  assert.equal(tabs[0].labelState, "1");
  const ad = mods[2].adverList[0];
  assert.equal(ad.cornerIsShow, "0");
  assert.equal(ad.vCornerMarkShow, "0");
  assert.equal(ad.vCornerMark, "");
  assert.equal(b.lastPage, true);
  assert.equal(b.lastAreaId, "A1");
  assert.equal(ctx.CM_RULES["DN/homePage/getTopAreaList"](b), false);

  ctx.CM_CFG.HideTopFamily = true;
  const b2 = make();
  ctx.CM_RULES["DN/homePage/getTopAreaList"](b2);
  assert.deepEqual(b2.areaList[0].moduleList[1].codeTableList.map((t) => t.wordTitle), ["精选"]);
  // 没有任何核心模块区时不改动
  const none = { areaList: [{ areaId: "Z", moduleList: [{ moduleId: "OTHER" }] }], lastPage: false };
  assert.equal(ctx.CM_RULES["DN/homePage/getTopAreaList"](none), false);
  assert.equal(none.areaList.length, 1);
  assert.equal(none.lastPage, false);
});

test("规则 DN/multipleInterfaces/aggregationData：清弹窗/浮窗/推广位", () => {
  const ctx = fresh();
  const b = {
    popUpList: [{ id: 1 }],
    drawerOpens: [{ id: 2 }],
    systematicNotification: { a: 1 },
    englishPop: { b: 2 },
    esimPopup: {},
    topPullSecond: { c: 3 },
    cardReminderPopup: { d: 4 },
    suspensionAdver: { pageList: [1], floatingWindow: { x: 1 }, suspensionList: [] },
    cardAdvers: { dataList: [{ id: 3 }] },
    keep: { ok: true },
  };
  assert.equal(ctx.CM_RULES["DN/multipleInterfaces/aggregationData"](b), true);
  assert.deepEqual(Array.from(b.popUpList), []);
  assert.deepEqual(Array.from(b.drawerOpens), []);
  assert.deepEqual({ ...b.systematicNotification }, {});
  assert.deepEqual({ ...b.englishPop }, {});
  assert.deepEqual({ ...b.cardReminderPopup }, {});
  assert.deepEqual(Array.from(b.suspensionAdver.pageList), []);
  assert.deepEqual({ ...b.suspensionAdver.floatingWindow }, {});
  assert.deepEqual(Array.from(b.cardAdvers.dataList), []);
  assert.deepEqual({ ...b.keep }, { ok: true });
  assert.equal(ctx.CM_RULES["DN/multipleInterfaces/aggregationData"](b), false);
});

test("规则 DN/myPageNew/getMyPageNew：只留我的服务/标题栏，清角标并注入设置入口", () => {
  const ctx = fresh();
  const b = {
    areaList: [
      {
        areaId: "20260104006",
        areaName: "我的服务",
        cornerIsShow: "1",
        cornerMarkType: "1",
        moduleList: [{ moduleId: "msiconmd", adverList: [{ markId: "x", actionType: "1", linkUrl: "https://h.app.coc.10086.cn/a" }] }],
      },
      { areaId: "2", areaName: "标题栏服务入口" },
      { areaId: "3", areaName: "广告区" },
    ],
    cubeList: [
      { areaName: "我的服务", cornerIsShow: "1", cornerMarkType: "1" },
      { areaName: "其他" },
    ],
  };
  assert.equal(ctx.CM_RULES["DN/myPageNew/getMyPageNew"](b), true);
  assert.deepEqual(b.areaList.map((a) => a.areaName), ["我的服务", "标题栏服务入口"]);
  assert.equal(b.areaList[0].cornerIsShow, "2");
  assert.equal(b.areaList[0].cornerMarkType, "0");
  assert.equal(b.areaList[0].moduleList[0].adverList.length, 2);
  assert.equal(b.areaList[0].moduleList[0].adverList[1].markId, "cmccpure_settings_entry");
  assert.equal(b.cubeList.length, 1);
  assert.equal(b.cubeList[0].cornerIsShow, "2");
  assert.equal(ctx.CM_RULES["DN/myPageNew/getMyPageNew"](b), false);
});

test("规则 DH/MyPage/getFamilyCube：清角标并注入设置入口", () => {
  const ctx = fresh();
  const b = {
    areaList: [
      {
        areaId: "20260104006",
        cornerIsShow: "1",
        moduleList: [{ moduleId: "msiconmd", adverList: [{ markId: "a" }] }],
      },
    ],
  };
  assert.equal(ctx.CM_RULES["DH/MyPage/getFamilyCube"](b), true);
  assert.equal(b.areaList[0].cornerIsShow, "2");
  assert.equal(b.areaList[0].moduleList[0].adverList.length, 2);
  assert.equal(ctx.CM_RULES["DH/MyPage/getFamilyCube"](b), false);
  assert.equal(ctx.CM_RULES["DH/MyPage/getFamilyCube"]({ areaList: "x" }), false);
});

test("规则 SHS/codeTable/getHomeCodeTableList、getPointConfiqUration", () => {
  const ctx = fresh();
  const b = { codeTableList: [{ labe: "x", labelState: "0", bubble: "1", wordTitle: "推荐" }] };
  assert.equal(ctx.CM_RULES["SHS/codeTable/getHomeCodeTableList"](b), true);
  assert.equal(b.codeTableList[0].labe, null);
  assert.equal(b.codeTableList[0].labelState, "1");
  assert.equal(b.codeTableList[0].bubble, "0");
  assert.equal(ctx.CM_RULES["SHS/codeTable/getHomeCodeTableList"](b), false);
  // 顶层数组形态
  const arr = [{ labe: "y" }, { wordTitle: "ok" }];
  assert.equal(ctx.CM_RULES["SHS/codeTable/getHomeCodeTableList"](arr), true);
  assert.equal(arr[0].labe, null);

  const p = {
    myPageDatas: [
      [{ showCornerMark: "1", cornerMark: "x", cornerMarkType: "1" }],
      [{ keep: "1" }],
    ],
  };
  assert.equal(ctx.CM_RULES["SHS/codeTable/getPointConfiqUration"](p), true);
  assert.equal(p.myPageDatas[0][0].showCornerMark, null);
  assert.equal(p.myPageDatas[0][0].cornerMark, null);
  assert.equal(p.myPageDatas[0][0].cornerMarkType, null);
  assert.equal(p.myPageDatas[1][0].keep, "1");
  assert.equal(ctx.CM_RULES["SHS/codeTable/getPointConfiqUration"](p), false);
  assert.equal(ctx.CM_RULES["SHS/codeTable/getPointConfiqUration"]({}), false);
});

test("规则 toast / pushMsg / unReadTotal / searchWord", () => {
  const ctx = fresh();
  const toast = { activity: [{ id: 1 }], service: [{ id: 2 }] };
  assert.equal(ctx.CM_RULES["DH/toast/august/getToast"](toast), true);
  assert.deepEqual(Array.from(toast.activity), []);
  assert.deepEqual(Array.from(toast.service), []);
  assert.equal(ctx.CM_RULES["DH/toast/august/getToast"](toast), false);

  const push = { msgList: [{ id: 1 }] };
  assert.equal(ctx.CM_RULES["DH/message_query/index/getLatestPushMsg"](push), true);
  assert.deepEqual(Array.from(push.msgList), []);
  assert.equal(ctx.CM_RULES["DH/message_query/index/getLatestPushMsg"](push), false);

  const unread = { msgunread: 3, actunread: 2, keep: 1 };
  assert.equal(ctx.CM_RULES["DH/msg/ph/unReadTotal"](unread), true);
  assert.equal(unread.msgunread, 0);
  assert.equal(unread.actunread, 0);
  assert.equal(unread.keep, 1);
  assert.equal(ctx.CM_RULES["DH/msg/ph/unReadTotal"](unread), false);

  const search = { searchWordList: ["a", "b"] };
  assert.equal(ctx.CM_RULES["DN/searchWord/getSearchWordInfo"](search), true);
  assert.deepEqual(Array.from(search.searchWordList), []);
  assert.equal(ctx.CM_RULES["DN/searchWord/getSearchWordInfo"](search), false);
});

test("cmMain：/myPageWaterFall 空数据规则 + 信封解密/重加密 + r-token 重算", () => {
  const ctx = fresh();
  const keyHex = "555669633036747058674d4e6941706d";
  const ivHex = "39373931303237333431373131383139";
  const key = ctx.cmHex(keyHex);
  const iv = ctx.cmHex(ivHex);
  const inner = { retCode: "000000", rspBody: { list: [{ id: 1 }] }, keep: "中文" };
  const cipher = ctx.cmB64Enc(ctx.CM_AES.encrypt(ctx.cmUtf8Enc(JSON.stringify(inner)), key, iv));
  ctx.$request = {
    url: "https://client.app.coc.10086.cn/biz-orange/DN/mypage/getMyPageWaterFall?x=1",
    headers: { "x-nonce": "nonce-123" },
  };
  ctx.$response = {
    headers: { "X-Pen": "1", "r-token": "r-token", "Content-Type": "application/json" },
    body: JSON.stringify({ body: cipher }),
  };
  const res = ctx.cmMain();
  assert.ok(res && typeof res.body === "string");
  const env = JSON.parse(res.body);
  const back = JSON.parse(ctx.cmUtf8Dec(ctx.CM_AES.decrypt(ctx.cmB64Dec(env.body), key, iv)));
  assert.equal(back.retCode, "000000");
  assert.deepEqual(Array.from(back.rspBody), []);
  assert.equal(back.keep, "中文");
  const rk = ctx.cmHeader(res.headers, "r-token");
  assert.equal(res.headers[rk], ctx.cmMd5("nonce-123" + "+" + res.body));
  assert.equal(ctx.cmHeader(res.headers, "content-type") !== null, true);

  // rspBody 本来就是空数组 → 不改写（返回 null）
  const inner2 = { retCode: "000000", rspBody: [] };
  const cipher2 = ctx.cmB64Enc(ctx.CM_AES.encrypt(ctx.cmUtf8Enc(JSON.stringify(inner2)), key, iv));
  ctx.$response.body = JSON.stringify({ body: cipher2 });
  assert.equal(ctx.cmMain(), null);
});

// --------------------------- 设置接口（Day-1 回归） ---------------------------

test("设置接口：写端点仅 POST，保存/重置/清空/读取正常", () => {
  const store = memoryStore({
    cmcc_sign_qx_v1: JSON.stringify({
      version: 2,
      order: ["13800000000"],
      active: "13800000000",
      accounts: { "13800000000": { phone: "13800000000", jwt: "j", appToken: "a" } },
    }),
  });
  const ctx = fresh({ $persistentStore: store });
  const call = (method, url, body) => {
    ctx.$request = { method, url, body, headers: {} };
    return ctx.cmHandleSettingsPage();
  };
  // GET 写端点 → 405 且不写存储
  for (const p of ["save", "reset", "clear_sign"]) {
    const r = call("GET", "https://h.app.coc.10086.cn/cmccpure/" + p + "?x=1");
    assert.equal(r.response.status, 405, p);
    assert.match(r.response.body, /method_not_allowed/);
  }
  // GET /settings → 200 HTML，嵌入数据转义 <，账号列表来自 v2 存储
  const page = call("GET", "https://h.app.coc.10086.cn/cmccpure/settings");
  assert.equal(page.response.status, 200);
  assert.match(page.response.headers["Content-Type"], /text\/html/);
  assert.ok(page.response.body.includes("净化设置"));
  assert.ok(page.response.body.includes("账号 1"));
  assert.ok(page.response.body.includes('"groups"'));
  // POST /save（JSON body）→ 200 且写入、回读校验
  const saved = call("POST", "https://h.app.coc.10086.cn/cmccpure/save", JSON.stringify({ EnableAdClean: false, HideTopAI: true }));
  assert.equal(saved.response.status, 200);
  assert.equal(JSON.parse(saved.response.body).ok, true);
  assert.equal(store.data.CMCC_PURE_SETTINGS, JSON.stringify({ EnableAdClean: 0, HideTopAI: 1 }));
  // POST /save 仅未知字段 → 400
  const bad = call("POST", "https://h.app.coc.10086.cn/cmccpure/save", JSON.stringify({ Unknown: 1 }));
  assert.equal(bad.response.status, 400);
  // POST /save 通过 query 传值也生效
  const q = call("POST", "https://h.app.coc.10086.cn/cmccpure/save?HideBottomVideo=1&HideTopFamily=0", "");
  assert.equal(q.response.status, 200);
  assert.equal(store.data.CMCC_PURE_SETTINGS, JSON.stringify({ HideTopFamily: 0, HideBottomVideo: 1 }));
  // POST /reset、/clear_sign
  assert.equal(call("POST", "https://h.app.coc.10086.cn/cmccpure/reset", "").response.status, 200);
  assert.equal(store.data.CMCC_PURE_SETTINGS, "");
  assert.equal(call("POST", "https://h.app.coc.10086.cn/cmccpure/clear_sign", "").response.status, 200);
  assert.equal(store.data.cmcc_sign_qx_v1, "");
});
