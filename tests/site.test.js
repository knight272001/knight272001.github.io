const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const test = require("node:test");

const { loadNewsDays } = require("../lib/news");

const root = path.join(__dirname, "..");
const site = path.join(root, "_site");

function read(rel) {
  return fs.readFileSync(path.join(site, rel), "utf8");
}

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

function decode(html) {
  return html
    .replace(/&#34;/g, '"')
    .replace(/&#x22;/gi, '"')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function luminance(hex) {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((index) => {
    const channel = parseInt(value.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a, b) {
  const left = luminance(a);
  const right = luminance(b);
  const lighter = Math.max(left, right);
  const darker = Math.min(left, right);
  return (lighter + 0.05) / (darker + 0.05);
}

function variables(css, pattern) {
  const match = css.match(pattern);
  assert.ok(match, `missing CSS block ${pattern}`);
  const vars = {};
  for (const line of match[1].split("\n")) {
    const found = line.match(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/);
    if (found) vars[found[1]] = found[2].toLowerCase();
  }
  return vars;
}

test("build output exists", () => {
  assert.equal(fs.existsSync(path.join(site, "index.html")), true, "請先 npm run build");
});

test("public pages and feeds exist", () => {
  for (const rel of [
    "index.html",
    "exclusives/index.html",
    "exclusives/2026-11-17-screen-behind/index.html",
    "exclusives/beigang-chaotian-temple-with-mom/index.html",
    "exclusives/four-beauties-screen-liquor/index.html",
    "exclusives/national-day-gongxi-mp-training-center/index.html",
    "digests/index.html",
    "about/index.html",
    "newsletter/index.html",
    "feed.xml",
    "sitemap.xml",
    "robots.txt",
    "404.html",
    "css/site.css",
    "js/theme.js",
    "favicon.svg",
  ]) {
    assert.equal(fs.existsSync(path.join(site, rel)), true, rel);
  }
});

test("real posts render and the empty digest stays intact", () => {
  const exclusive = decode(read("exclusives/beigang-chaotian-temple-with-mom/index.html"));
  const home = decode(read("index.html"));
  const digests = decode(read("digests/index.html"));

  assert.match(exclusive, /春節前，帶老娘去北港朝天宮還願/);
  assert.match(exclusive, /2026年2月9日/);
  assert.match(exclusive, /datetime="2026-02-09"/);
  assert.match(home, /新北割頸案滿3年，少事法修法公聽會28日登場！別讓失去孩子的父母，獨自守護我們的孩子/);
  assert.match(home, /\/exclusives\/2026-12-28-juvenile-justice-act-hearing\//);
  assert.match(home, /\/digests\/2026-11-25\//);
  assert.match(home, /世紀大驚奇：Jensen 風光重返 Nvidia/);
  assert.match(digests, /\/digests\/2026-11-25\//);
  assert.match(digests, /\/digests\/2026-11-21\//);
  assert.match(digests, /作弊作弊，臺灣要補強防弊：SR71 的 11\/20 社群動態/);
  assert.match(digests, /\/digests\/2026-11-20\//);
  assert.doesNotMatch(digests, /還沒有 Digest。/);
  assert.doesNotMatch(home, /範例 Digest|範例文章|今天沒有新聞/);
  assert.doesNotMatch(digests, /範例/);
  assert.equal(fs.existsSync(path.join(site, "exclusives/sample-layout/index.html")), false);
  assert.equal(fs.existsSync(path.join(site, "digests/2026-11-15/index.html")), false);
});

test("wemo zuoying exclusive is public and listed", () => {
  const page = decode(read("exclusives/2019-12-22-wemo-zuoying/index.html"));
  const listing = decode(read("exclusives/index.html"));
  const feed = decode(read("feed.xml"));
  const sitemap = read("sitemap.xml");

  assert.match(page, /<h1>青年已騎Wemo走，此地空留機車位<\/h1>/);
  assert.match(page, /datetime="2019-12-22"/);
  assert.doesNotMatch(page, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(page, /原貼文日期：2019-12-22/);
  assert.match(page, /因為午餐吃的特飽/);
  assert.match(page, /（年青爸爸相信我/);
  assert.match(page, /正像位朋星般陪伴著遊客合影留念/);
  assert.match(page, /我的藍芽耳機彈盡援絕宣告陣亡先/);
  assert.match(page, /此地空留機車位。〉〉〉〉〉我的wemo機車，被騎走了！！！！！/);
  assert.match(page, /好聰明啊我（只是非常疲累便是）/);
  assert.match(listing, /href="\/exclusives\/2019-12-22-wemo-zuoying\/"/);
  assert.match(listing, /青年已騎Wemo走，此地空留機車位/);
  assert.match(feed, /青年已騎Wemo走，此地空留機車位/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2019-12-22-wemo-zuoying\/<\/link>/);
  assert.match(sitemap, /https:\/\/knight272001\.github\.io\/exclusives\/2019-12-22-wemo-zuoying\//);
});

test("members posts are absent from every public file", () => {
  const banned = [
    "公開網站不該出現這句",
    "會員限定，不應公開",
    "members-sample",
    "members-only-cover",
    "會員限定封面不該公開",
  ];
  assert.equal(fs.existsSync(path.join(site, "exclusives/members-sample/index.html")), false);

  for (const file of walk(site)) {
    const text = fs.readFileSync(file, "utf8");
    for (const phrase of banned) {
      assert.equal(text.includes(phrase), false, `${path.relative(site, file)} contains ${phrase}`);
    }
  }
});

test("sitemap lists only public urls", () => {
  const sitemap = read("sitemap.xml");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]).sort();
  const expected = [
    "https://knight272001.github.io/",
    "https://knight272001.github.io/about/",
    "https://knight272001.github.io/digests/",
    "https://knight272001.github.io/digests/2026-11-20/",
    "https://knight272001.github.io/digests/2026-11-21/",
    "https://knight272001.github.io/digests/2026-11-25/",
    "https://knight272001.github.io/exclusives/",
    "https://knight272001.github.io/exclusives/2009-09-15-xie-xiaocai/",
    "https://knight272001.github.io/exclusives/2011-11-24-yongding-huanggang/",
    "https://knight272001.github.io/exclusives/2012-01-01-wo-xiang-xin/",
    "https://knight272001.github.io/exclusives/2014-01-12-sheng-ming-de-kui-tan/",
    "https://knight272001.github.io/exclusives/2019-12-22-wemo-zuoying/",
    "https://knight272001.github.io/exclusives/2026-11-17-screen-behind/",
    "https://knight272001.github.io/exclusives/2026-11-20-korea-csat-anti-cheating/",
    "https://knight272001.github.io/exclusives/2026-12-13-footprints-left-behind/",
    "https://knight272001.github.io/exclusives/2026-12-17-gong-qing-shi-xiong-jie-gui-wei/",
    "https://knight272001.github.io/exclusives/2026-12-19-khaki-bag-diagram/",
    "https://knight272001.github.io/exclusives/2026-12-21-luka-morning/",
    "https://knight272001.github.io/exclusives/2026-12-22-luka-dongzhi/",
    "https://knight272001.github.io/exclusives/2026-12-26-court-seven-tenths/",
    "https://knight272001.github.io/exclusives/2026-12-27-beijixing-scout/",
    "https://knight272001.github.io/exclusives/2026-12-27-parachuting-schweitzer/",
    "https://knight272001.github.io/exclusives/2026-12-28-juvenile-justice-act-hearing/",
    "https://knight272001.github.io/exclusives/beigang-chaotian-temple-with-mom/",
    "https://knight272001.github.io/exclusives/four-beauties-screen-liquor/",
    "https://knight272001.github.io/exclusives/national-day-gongxi-mp-training-center/",
    "https://knight272001.github.io/newsletter/",
    "https://knight272001.github.io/news/",
    ...loadNewsDays().map((day) => `https://knight272001.github.io/news/${day.date}/`),
  ].sort();
  assert.deepEqual(locs, expected);
});

test("rss contains the public posts", () => {
  const feed = decode(read("feed.xml"));
  assert.match(feed, /^<\?xml/);
  assert.match(feed, /<rss /);
  assert.equal(feed.match(/<item>/g).length, 22);
  assert.doesNotMatch(feed, /範例 Digest|範例文章|今天沒有新聞|sample-layout|2026-11-15/);
  assert.match(feed, /新北割頸案滿3年，少事法修法公聽會28日登場！別讓失去孩子的父母，獨自守護我們的孩子/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2026-12-28-juvenile-justice-act-hearing\/<\/link>/);
  assert.match(feed, /北極星童軍團：Here lives a scout ready to serve\./);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2026-12-27-beijixing-scout\/<\/link>/);
  assert.match(feed, /你可以是跳傘的史懷哲/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2026-12-27-parachuting-schweitzer\/<\/link>/);
  assert.match(feed, /連長應負起七成責任自裁的排長應負起三成責任，英明的法官您是不是判決書寫反了？？？！！！/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2026-12-26-court-seven-tenths\/<\/link>/);
  assert.match(feed, /青年已騎Wemo走，此地空留機車位/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2019-12-22-wemo-zuoying\/<\/link>/);
  assert.match(feed, /冬至快樂，Luka 陪你吃元宵/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2026-12-22-luka-dongzhi\/<\/link>/);
  assert.match(feed, /大家早安，這是每天督促我努力賺錢的主子/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2026-12-21-luka-morning\/<\/link>/);
  assert.match(feed, /卡其帆布包・收納配置示意圖/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2026-12-19-khaki-bag-diagram\/<\/link>/);
  assert.match(feed, /每來一回，便增一回對生命的喟歎/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2014-01-12-sheng-ming-de-kui-tan\/<\/link>/);
  assert.match(feed, /恭請各位師兄姐歸位/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2026-12-17-gong-qing-shi-xiong-jie-gui-wei\/<\/link>/);
  assert.match(feed, /我相信/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2012-01-01-wo-xiang-xin\/<\/link>/);
  assert.match(feed, /山中的孩子，來金山磺港體會看海的日子/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2011-11-24-yongding-huanggang\/<\/link>/);
  assert.match(feed, /寫小蔡/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2009-09-15-xie-xiaocai\/<\/link>/);
  assert.match(feed, /凡走過必留下痕跡/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2026-12-13-footprints-left-behind\/<\/link>/);
  assert.match(feed, /世紀大驚奇：Jensen 風光重返 Nvidia/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/digests\/2026-11-25\/<\/link>/);
  assert.match(feed, /作弊作弊，臺灣要補強防弊：SR71 的 11\/20 社群動態/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/digests\/2026-11-21\/<\/link>/);
  assert.match(feed, /因應科技助長作弊歪風，韓國大考用災害示警細胞簡訊抓心存僥倖考生，49人露出馬腳/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2026-11-20-korea-csat-anti-cheating\/<\/link>/);
  assert.match(feed, /天冷了，心要定：SR71 的 11\/19 社群動態/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/digests\/2026-11-20\/<\/link>/);
  assert.match(feed, /春節前，帶老娘去北港朝天宮還願/);
  assert.match(feed, /中華民國生日快樂！想起林口公西的大操場/);
  assert.match(feed, /四大美人屏風酒/);
  assert.match(feed, /螢幕後面那本經/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/2026-11-17-screen-behind\/<\/link>/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/beigang-chaotian-temple-with-mom\/<\/link>/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/national-day-gongxi-mp-training-center\/<\/link>/);
  assert.match(feed, /<link>https:\/\/knight272001\.github\.io\/exclusives\/four-beauties-screen-liquor\/<\/link>/);
});

test("beigang exclusive is public and listed", () => {
  const listing = decode(read("exclusives/index.html"));
  const post = read("exclusives/beigang-chaotian-temple-with-mom/index.html");
  assert.match(listing, /春節前，帶老娘去北港朝天宮還願/);
  assert.match(listing, /中華民國生日快樂！想起林口公西的大操場/);
  assert.match(listing, /四大美人屏風酒/);
  assert.doesNotMatch(listing, /範例文章/);
  assert.match(post, /datetime="2026-02-09"/);
  assert.match(post, /2026年2月9日/);
  assert.match(post, /<small>原刊於臉書，2026-02-09<\/small>/);
  assert.match(post, /誌之。/);
});

test("footprints exclusive stays public after a newer long-form", () => {
  const post = decode(read("exclusives/2026-12-13-footprints-left-behind/index.html"));
  const listing = decode(read("exclusives/index.html"));
  const home = decode(read("index.html"));

  assert.match(post, /<h1>凡走過必留下痕跡<\/h1>/);
  assert.match(post, /datetime="2026-12-13"/);
  assert.match(post, /2026年12月13日/);
  assert.match(post, /<p>我一直認為，未來的考古學家如果探究今日的文化，勢必會採取一些很特別而且是空前的方法。<\/p>/);
  assert.match(post, /<p>我自己也想過，如果有一天自己要離開人間，只要把自己的gmail及密碼一同交給我的兒子，小朋友就可以慢慢去探究我的一生。<\/p>/);
  assert.match(post, /<p>曾經有人說過，今日的考古學家，很容易從先人的垃圾場遺址，去追溯先人曾有過的文明；而明日的考古學家呢\?\?我覺得從facebook、從youtube、從gmail，確實可以相當程度地掌握住前人的足跡。<\/p>/);
  assert.match(post, /<p>今天有篇報導，指包括歐巴馬等人，都提醒大家，在網路上留過的點點滴滴，未來可以很輕易地被google到。 這是事實，我也深以為戒。<\/p>/);
  assert.match(post, /<p>但是，網路的便利性是很難被取代的，如何取其利、避其弊，確實是門學問。<\/p>/);
  assert.match(post, /<p>我想要表述一些若干可以放之四海而皆準的凡人心情，但是我無意曝露太多沒有必要的隱私。我想藉網路對於大家有些助益，但是倘若我曾有任何日後會害羞的思與行，我希望那些東西暫時留給自我，有一天離世了，那些不方便現在說的，也不妨公開。人的不完美與脆弱，容眾人再次肯定確認，也無啥不可。<\/p>/);
  assert.match(post, /<hr>\s*<p><em>本文原創於 2009 年 9 月 10 日。<\/em><\/p>/);
  assert.match(post, /明日的考古學家不必只挖垃圾場，從 facebook、youtube、gmail 就能掌握前人的足跡；網路便利難取代，取其利、避其弊是一門學問。/);
  assert.doesNotMatch(post, /class="post-cover"/);

  const titles = [...listing.matchAll(/<h2><a href="([^"]+)">([^<]+)<\/a><\/h2>/g)];
  assert.equal(titles[0][1], "/exclusives/2026-12-28-juvenile-justice-act-hearing/");
  assert.equal(titles[0][2], "新北割頸案滿3年，少事法修法公聽會28日登場！別讓失去孩子的父母，獨自守護我們的孩子");
  assert.ok(titles.some((item) => item[1] === "/exclusives/2026-12-27-beijixing-scout/" && item[2] === "北極星童軍團：Here lives a scout ready to serve."));
  assert.ok(titles.some((item) => item[1] === "/exclusives/2026-12-27-parachuting-schweitzer/" && item[2] === "你可以是跳傘的史懷哲"));
  assert.ok(titles.some((item) => item[1] === "/exclusives/2026-12-26-court-seven-tenths/" && item[2] === "連長應負起七成責任自裁的排長應負起三成責任，英明的法官您是不是判決書寫反了？？？！！！"));
  assert.ok(titles.some((item) => item[1] === "/exclusives/2026-12-22-luka-dongzhi/" && item[2] === "冬至快樂，Luka 陪你吃元宵"));
  assert.ok(titles.some((item) => item[1] === "/exclusives/2026-12-21-luka-morning/" && item[2] === "大家早安，這是每天督促我努力賺錢的主子"));
  assert.ok(titles.some((item) => item[1] === "/exclusives/2026-12-19-khaki-bag-diagram/" && item[2] === "卡其帆布包・收納配置示意圖"));
  assert.ok(titles.some((item) => item[1] === "/exclusives/2026-12-17-gong-qing-shi-xiong-jie-gui-wei/" && item[2] === "恭請各位師兄姐歸位"));
  assert.ok(titles.some((item) => item[1] === "/exclusives/2026-12-13-footprints-left-behind/" && item[2] === "凡走過必留下痕跡"));
  assert.ok(titles.some((item) => item[1] === "/exclusives/2019-12-22-wemo-zuoying/" && item[2] === "青年已騎Wemo走，此地空留機車位"));
  assert.match(home, /<h2><a href="\/exclusives\/2026-12-28-juvenile-justice-act-hearing\/">新北割頸案滿3年，少事法修法公聽會28日登場！別讓失去孩子的父母，獨自守護我們的孩子<\/a><\/h2>/);
});

test("gui wei exclusive keeps the original wording and links the video", () => {
  const post = decode(read("exclusives/2026-12-17-gong-qing-shi-xiong-jie-gui-wei/index.html"));
  const paragraphs = [
    "原貼文日期：某年 4 月 16 日（確切年份不詳）",
    "某年的4/16",
    "恭請各位師兄姐歸位。",
    "在邪說橫行下，忍耐被視為懦弱，誠實被視為不設防，禮讓被視為溫吞，守法被視為迂腐。",
    "於是社會不再重視道德，人在行走不再注意情理而只看有無違法。",
    "我們平日在各自的崗位上堅守著，為了下一代的發展以及上一代的幸福不停奮鬥著。",
    "國事如麻，我們曾經期待綠營的善意，藍營的英明，能夠讓中華民國重新繁榮、再度驕傲。",
    "然而綠營不是忠誠的反對黨，藍營不夠長進，年輕的孩子在錯誤的教育引導下，在一中憲法的國度裡，投降式地稱呼對岸為中國，自願閹割掉堯舜禹湯文武周公孔孟一脈相承的中華文化道統。",
    "傻傻地配合在台日人執行去中國化，殊不知，去了中華文化，思想也就乏了做人的本分。",
    "滿街盡是逢日必讚的錯亂孺慕，殊不知滿街橫行的夾腳拖，讓台灣酷似第三世界，與他們朝思暮想的母國東京，大相逕庭；日本人總是擔心造成他人的不便，總是重視穿著禮儀，總是壓抑自我配合團體，地鐵車廂中動輒靜謐的像極墳場，不是嗎？",
    "台灣早已成為鼓吹日本浪人生態的次殖民地矣。",
    "恭請各位師兄師姐歸位，您不再飄零孤獨，不再嗟嘆徒呼奈何。我們會像斯巴達三百壯士（衣著覆蓋會完整些，哈哈），鎮守住捍衛國祚命脈的天下第一關，戰技優越，戰志昂揚。",
    "我們會把所有的師兄姐找回來，像一束筷子，不屈不撓，團結一致。",
    "Together，我們會穿著少林球衣，打贏世界盃。",
    "各位師兄姐早安！！",
  ];
  assert.match(post, /<h1>恭請各位師兄姐歸位<\/h1>/);
  assert.match(post, /datetime="2026-12-17"/);
  assert.match(post, /2026年12月17日/);
  assert.match(post, /<meta name="author" content="SR71">/);
  for (const paragraph of paragraphs) {
    assert.ok(post.includes(`<p>${paragraph}</p>`), paragraph);
  }
  assert.match(post, /<p><a href="https:\/\/youtu\.be\/aaPPEOCwPPQ">https:\/\/youtu\.be\/aaPPEOCwPPQ<\/a><\/p>/);
  assert.doesNotMatch(post, /<iframe/);
  assert.doesNotMatch(post, /class="post-cover"/);
});

test("2014 kui tan exclusive keeps the facebook wording", () => {
  const post = decode(read("exclusives/2014-01-12-sheng-ming-de-kui-tan/index.html"));
  const phrases = [
    "原貼文日期：2014 年 1 月 12 日（臉書）",
    "這地方我來過好幾次了  每來一回  便增一回對生命的喟歎",
    "重新去思索逝者  生者  乃至自已的生命",
    "彼時猶自無辜且不知情地在公海郵輪上航行者呢",
    "說著的是互勉珍重   怎料",
    "就在這特晴朗光風霩月的午後",
    "我看著你標幟般的白髮穿著重孝",
    "要恰如其份地扮演",
    "這個家族在您的身影守謢下",
    "這天地方才如此引人流連沉緬啊",
    "MP.WEIXIN.QQ.COM",
    "☞她12岁，供四个哥上大学，哥哥们为她穿孝衣，她是全村第一个未成年却能埋进祖林的人。亿人看完流泪",
    "死者申春玲是一位年仅16岁小姑娘，但她却享受了这个村最高的葬礼规格，她的四个哥哥穿上了为父母送葬才能穿上的孝衣。",
    "http://mp.weixin.qq.com/mp/appmsg/show?__biz=MzA4MzA4ODIxOQ%3D%3D&appmsgid=10015015&itemidx=1&sign=10ec5832b660bd4a309c94f653e0fda5&scene=2&uin=MTQxNjUxNjQwMQ%3D%3D&fbclid=IwZXh0bgNhZW0CMTEAcGRvZgVzcnRjBmFwcF9pZBAyMjIwMzkxNzg4MjAwODkyAAEfpb06tWR5csDUBxLO20VmcLzs3DbUZ3WcUeaNhE8Kko_kSeIu2kzYVf5z0sE_aem_5NXFwoaxkLcPLMtygCYtxg",
  ];
  assert.match(post, /<h1>每來一回，便增一回對生命的喟歎<\/h1>/);
  assert.match(post, /datetime="2014-01-12"/);
  assert.match(post, /<meta name="author" content="SR71">/);
  for (const phrase of phrases) assert.ok(post.includes(phrase), phrase);
});

test("about and newsletter keep their embed markers", () => {
  const about = read("about/index.html");
  assert.match(about, /<h1>關於<\/h1>/);
  assert.match(about, /<!-- BIO: 在這裡換成真正的自我介紹。 -->/);
  assert.match(about, /我是 SR71，一個在公私部門做了三十多年的媒體人。/);
  assert.match(about, /「銀髮衝冠」這名字，原本是一罐髮蠟。/);
  assert.match(about, /<blockquote>\s*<p>不服老、不盲從，敢於思考、敢於創造。<\/p>\s*<\/blockquote>/);
  assert.doesNotMatch(about, /這頁還沒寫完/);
});

test("newsletter form posts to Kit", () => {
  const newsletter = read("newsletter/index.html");
  const home = read("index.html");
  const exclusive = read("exclusives/beigang-chaotian-temple-with-mom/index.html");
  const digests = read("digests/index.html");
  const form = /<form action="https:\/\/app\.kit\.com\/forms\/10194228\/subscriptions" method="post">[\s\S]*name="email_address"[\s\S]*type="email"[\s\S]*<\/form>/;

  assert.match(newsletter, form);
  assert.match(newsletter, /免費訂閱，新長文上線當天寄給你；隨時可以退訂。/);
  assert.match(newsletter, />訂閱</);
  assert.doesNotMatch(newsletter, /<!-- NEWSLETTER_FORM:/);
  assert.doesNotMatch(newsletter, /還沒接上服務/);

  assert.match(home, form);
  assert.match(home, /href="\/newsletter\/"/);

  assert.match(exclusive, form);
  assert.match(exclusive, /href="\/newsletter\/"/);
  assert.doesNotMatch(digests, /forms\/10194228/);
  assert.doesNotMatch(newsletter, /<script[^>]+kit\.com/i);
});

test("author name is SR71", () => {
  assert.match(read("index.html"), /<meta name="author" content="SR71">/);
  const feed = read("feed.xml");
  assert.match(feed, /<dc:creator>SR71<\/dc:creator>/);
});

test("home identity and navigation", () => {
  const home = read("index.html");
  assert.match(home, /<html lang="zh-Hant-TW">/);
  assert.match(home, /<title>銀髮衝冠｜Silver Rebel 71<\/title>/);
  assert.match(home, /不服老、不盲從，敢於思考、敢於創造。/);
  assert.match(home, /href="\/"[^>]*aria-current="page"/);
  assert.match(home, /rel="alternate" type="application\/rss\+xml"/);
  assert.doesNotMatch(home, /fonts\.googleapis|fontshare|typekit|cdn\.jsdelivr/i);
  assert.doesNotMatch(home, /<script[^>]+src="https?:/i);
});

test("section pages mark the current nav item", () => {
  const exclusive = read("exclusives/beigang-chaotian-temple-with-mom/index.html");
  assert.match(exclusive, /href="\/exclusives\/"[^>]*aria-current="page"/);
  assert.doesNotMatch(exclusive, /href="\/digests\/"[^>]*aria-current/);
});

test("goatcounter is loaded once and counts stay hidden until fetched", () => {
  const home = read("index.html");
  const post = read("exclusives/four-beauties-screen-liquor/index.html");
  const about = read("about/index.html");
  const script = /<script data-goatcounter="https:\/\/silverrebel71\.goatcounter\.com\/count" async src="\/\/gc\.zgo\.at\/count\.js"><\/script>/g;

  assert.equal(home.match(script).length, 1);
  assert.equal(post.match(script).length, 1);
  assert.equal(about.match(script).length, 1);
  assert.match(home, /data-views="total"[^>]*>全站累計瀏覽 <span data-views-count><\/span> 次/);
  assert.match(home, /hidden/);
  assert.doesNotMatch(home, /本文閱讀/);
  assert.match(post, /data-views="page"[^>]*>本文閱讀 <span data-views-count><\/span> 次/);
  assert.doesNotMatch(about, /本文閱讀|全站累計瀏覽/);
  assert.doesNotMatch(post, /本文閱讀 1 次/);
});

test("404 and robots", () => {
  assert.match(read("404.html"), /noindex/);
  assert.match(read("404.html"), /找不到/);
  assert.match(read("robots.txt"), /Sitemap: https:\/\/knight272001\.github\.io\/sitemap\.xml/);
});

test("open graph title and description are on every page, without an image until a cover exists", () => {
  const home = read("index.html");
  const about = read("about/index.html");
  const post = read("exclusives/beigang-chaotian-temple-with-mom/index.html");
  const digests = read("digests/index.html");

  assert.match(home, /property="og:title" content="銀髮衝冠｜Silver Rebel 71"/);
  assert.match(home, /property="og:description" content="銀髮衝冠的長文和每日 Digest。不服老、不盲從，敢於思考、敢於創造。"/);
  assert.match(home, /property="og:type" content="website"/);
  assert.match(home, /name="twitter:card" content="summary"/);
  assert.doesNotMatch(home, /property="og:image"/);

  assert.match(about, /property="og:title" content="關於｜銀髮衝冠"/);
  assert.match(about, /property="og:description" content="關於銀髮衝冠。"/);
  assert.doesNotMatch(about, /property="og:image"/);

  assert.match(post, /property="og:type" content="article"/);
  assert.match(post, /property="og:title"/);
  assert.match(post, /property="og:description"/);
  assert.match(post, /name="twitter:card" content="summary"/);
  assert.doesNotMatch(post, /property="og:image"/);
  assert.doesNotMatch(digests, /property="og:image"/);
  assert.doesNotMatch(post, /class="post-cover"/);
  assert.match(read("exclusives/index.html"), /class="thumb"/);
  assert.doesNotMatch(digests, /class="thumb"/);
});

test("screen-behind exclusive is public with a cover and literal asterisks", () => {
  const post = decode(read("exclusives/2026-11-17-screen-behind/index.html"));
  const listing = decode(read("exclusives/index.html"));
  const home = decode(read("index.html"));
  const image = "https://knight272001.github.io/assets/images/trail-path.jpg";

  assert.match(post, /datetime="2026-11-17"/);
  assert.match(post, /2026年11月17日/);
  assert.match(post, /<figure class="post-cover">\s*<img src="\/assets\/images\/trail-path.jpg" alt="林間步道，幾位行人走在樹蔭下" decoding="async">/);
  assert.match(post, /<img src="\/assets\/images\/trail-path.jpg" alt="林間步道" loading="lazy" decoding="async">/);
  assert.doesNotMatch(post, /<figcaption>/);
  assert.match(post, /<p>\*{5} 以下這段文字摘自UDN STYLE之霍建華新劇報導，觀者自尋哦\*<\/p>/);
  assert.match(post, /<p>\*{3}我摘錄完了\*{3}<\/p>/);
  assert.doesNotMatch(post, /<hr/);
  assert.doesNotMatch(post, /<em>我摘錄完了<\/em>|<strong>我摘錄完了<\/strong>/);
  assert.match(post, /property="og:image" content="https:\/\/knight272001\.github\.io\/assets\/images\/trail-path\.jpg"/);
  assert.match(post, /property="og:image:alt" content="林間步道，幾位行人走在樹蔭下"/);
  assert.match(post, /name="twitter:card" content="summary_large_image"/);
  assert.match(post, new RegExp(`name="twitter:image" content="${image.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
  assert.match(post, /property="og:description" content="同學會檯面下的心情，社群上的光鮮亮麗，亂世裡顧好家人、做點公益，也便是了。"/);
  assert.match(listing, /螢幕後面那本經/);
  assert.match(listing, /src="\/assets\/images\/trail-path.jpg"/);
  assert.match(home, /新北割頸案滿3年，少事法修法公聽會28日登場！別讓失去孩子的父母，獨自守護我們的孩子/);
  assert.match(home, /href="\/exclusives\/2026-12-28-juvenile-justice-act-hearing\/"/);
});

test("four beauties post shows the bottle photo after the porcelain description", () => {
  const post = read("exclusives/four-beauties-screen-liquor/index.html");
  const bottle = "想像一下，就是四片白瓷方瓶，上面彩繪了西施、王昭君、貂蟬、楊貴妃四位美女，裝滿了陳年極品高粱，簡單說，這組酒的空酒瓶就被出價 NTD 1800～2000。";
  const next = "愛朋友的老爸，有一天終於決定為了朋友們，犧牲自己珍愛的四大美人。";
  const figure = '<figure><img src="/assets/images/four-beauties-bottles.jpg" alt="四大美人屏風酒的四支瓷瓶" loading="lazy" decoding="async"><figcaption>四大美人屏風酒空瓶可以賣到1500元台幣，別亂丟了喔！</figcaption></figure>';
  const body = post.slice(post.indexOf('<div class="prose">'));
  const atBottle = body.indexOf(bottle);
  const atFigure = body.indexOf(figure);
  const atNext = body.indexOf(next);
  assert.ok(atBottle >= 0 && atFigure > atBottle && atNext > atFigure);
  assert.match(post, /Jimmy/);
  assert.match(post, /王子/);
  assert.equal(fs.existsSync(path.join(site, "assets/images/four-beauties-bottles.jpg")), true);
});

test("photo captions and covers use the prose palette", () => {
  const css = read("css/site.css");
  assert.match(css, /\.prose figure \{/);
  assert.match(css, /\.prose figcaption \{[^}]*color:\s*var\(--ink-soft\)/);
  assert.match(css, /\.prose figcaption \{[^}]*text-align:\s*center/);
  assert.match(css, /\.prose figure img \{[^}]*max-width:\s*100%/);
  assert.match(css, /\.post-cover img \{[^}]*width:\s*100%/);
  assert.match(css, /\.thumb \{[^}]*width:\s*100%/);
  assert.match(css, /@media \(min-width: 800px\) \{[^}]*\.listing li:has\(\.thumb\)/);
});

test("x ticker follows xposts.json and stays out of feeds", () => {
  const { tickerModel } = require("../lib/xposts");
  const posts = JSON.parse(fs.readFileSync(path.join(root, "src/_data/xposts.json"), "utf8"));
  const model = tickerModel(posts);
  assert.equal(posts[0].id, "2137295341342896218");
  assert.equal(posts[0].text, "新北割頸案滿3年，少事法修法公聽會28日登場！別讓失去孩子的父母，獨自守護我們的孩子");
  assert.equal(posts[0].url, "https://x.com/knight272001/status/2137295341342896218");
  assert.equal(posts[1].id, "2137183947645706415");
  assert.equal(posts[1].text, "北極星童軍團是一個很神奇的童軍團，童軍運動真是老少皆宜，敬天愛人:-) Here lives a scout ready to serve. 準備，日行一善，人生以服務為目的。向所有現職孩子王們致敬，三指左握!!");
  assert.equal(posts[1].url, "https://x.com/knight272001/status/2137183947645706415");
  assert.equal(model.posts[0].id, "2137295341342896218");
  assert.equal(model.posts[0].text, "新北割頸案滿3年，少事法修法公聽會28日登場！別讓失去孩子的父母，獨自守護我們的孩子");
  assert.equal(model.posts[1].id, "2137183947645706415");
  assert.equal(model.posts[1].text, "北極星童軍團是一個很神奇的童軍團，童軍運動真是老少皆宜，敬天愛人:-) Here lives a scout ready to serve. 準備，日行一善，人生以服務為目的。向所有現職孩子王們致敬，三指左握!!");
  const pages = [
    "index.html",
    "about/index.html",
    "404.html",
    "newsletter/index.html",
    "digests/index.html",
    "exclusives/index.html",
    "exclusives/beigang-chaotian-temple-with-mom/index.html",
  ];
  const css = read("css/site.css");

  assert.match(css, /\.x-ticker\[hidden\]\s*\{[^}]*display:\s*none\s*!important/);
  assert.match(css, /@keyframes x-ticker-scroll/);
  assert.match(css, /animation-play-state:\s*paused/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?animation:\s*none/);

  if (model.posts.length === 0) {
    for (const rel of pages) assert.doesNotMatch(read(rel), /data-x-ticker|x-ticker-label|X 最新/);
    for (const rel of ["feed.xml", "sitemap.xml", "robots.txt"]) {
      assert.doesNotMatch(read(rel), /data-x-ticker|x-ticker/);
    }
    return;
  }

  const href = model.posts[0].url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const text = model.posts[0].text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const rel of pages) {
    const html = read(rel);
    assert.match(html, /class="x-ticker"/);
    assert.doesNotMatch(html, /class="x-ticker"[^>]*\shidden\b/);
    assert.match(html, /id="x-ticker-label">X 最新</);
    assert.match(html, new RegExp(`href="${href}" target="_blank" rel="noopener"`));
    assert.match(html, new RegExp(`>${text}<`));
    assert.match(html, /<script data-x-ticker-clock>/);
    assert.match(html, /bar\.hidden\s*=\s*false/);
    assert.doesNotMatch(html, /5 \* 60|22 \* 60|Asia\/Taipei/);
    assert.doesNotMatch(html, /platform\.twitter|widgets\.js|platform\.x\.com/i);
    assert.doesNotMatch(html, /LOCAL-TICKER-SAMPLE/);
  }

  for (const rel of ["feed.xml", "sitemap.xml", "robots.txt"]) {
    const textFile = read(rel);
    assert.doesNotMatch(textFile, /data-x-ticker|x-ticker-label|x-ticker-clock/);
    assert.doesNotMatch(textFile, new RegExp(`href="${href}"`));
  }
});

test("daily news pages list every link and stay out of rss", () => {
  const days = loadNewsDays();
  const newest = days[0];
  const home = read("index.html");
  const day = decode(read(`news/${newest.date}/index.html`));
  const index = decode(read("news/index.html"));
  const feed = read("feed.xml");

  assert.match(home, new RegExp(`<a href="/news/${newest.date}/">今天的40則新聞</a>`));
  assert.match(home, /<a href="mailto:douglaswang101@gmail.com">寫信給我<\/a>/);
  assert.match(home, /src="\/assets\/video\/cat-on-grass\.mp4"/);
  assert.match(home, /class="x-ticker"/);
  assert.match(home, /data-goatcounter="https:\/\/silverrebel71\.goatcounter\.com\/count"/);
  assert.match(home, /data-views="total"/);
  assert.match(home, /最新長文/);

  assert.match(day, new RegExp(`<title>${newest.date} 今天的40則新聞｜銀髮衝冠</title>`));
  assert.match(day, new RegExp(`<h1>${newest.date} 今天的40則新聞</h1>`));
  assert.match(day, /<a href="\/">回首頁<\/a>/);
  assert.deepEqual(
    [...day.matchAll(/<h2>([^<]+)<\/h2>/g)].map((match) => match[1]),
    newest.groups.map((group) => group.category)
  );

  const sections = [...day.matchAll(/<section class="news-group">([\s\S]*?)<\/section>/g)];
  assert.equal(sections.length, newest.groups.length);
  sections.forEach((section, index) => {
    const group = newest.groups[index];
    const items = [...section[1].matchAll(/<li>\s*<a href="([^"]+)" target="_blank" rel="noopener">([^<]+)<\/a>\s*<small>([^<]+)<\/small>\s*<\/li>/g)];
    assert.equal(items.length, group.items.length);
    group.items.forEach((item, itemIndex) => {
      assert.equal(items[itemIndex][1], item.url);
      assert.equal(items[itemIndex][2], item.title);
      assert.equal(items[itemIndex][3], item.source);
    });
  });
  const newsLinkCount = (html) => {
    const groups = [...html.matchAll(/<section class="news-group">([\s\S]*?)<\/section>/g)];
    return groups.reduce(
      (sum, group) => sum + (group[1].match(/target="_blank" rel="noopener"/g) || []).length,
      0
    );
  };
  assert.equal(newsLinkCount(day), newest.items.length);
  assert.equal(newsLinkCount(index), newest.items.length);
  const earlier = index.match(/class="news-archive"/g);
  if (days.length > 1) {
    assert.equal(earlier.length, 1);
    days.slice(1).forEach((archiveDay) => {
      assert.match(index, new RegExp(`href="/news/${archiveDay.date}/"`));
    });
  } else {
    assert.equal(earlier, null);
  }

  assert.equal(feed.match(/<item>/g).length, 22);
  assert.doesNotMatch(feed, /\/news\/|今天的40則新聞/);
  assert.equal(fs.existsSync(path.join(site, `news/${newest.date}/index.html`)), true);
});

test("private mv page is unlisted and noindex", () => {
  const rel = "p/mv-tomorrow-k9m2/index.html";
  const page = read(rel);
  const slug = "mv-tomorrow-k9m2";
  const drives = [
    "1Pl_juqaDryZmvUy2c6bihdZeyxoE0e3Z",
    "1NR5HqWhev1z0uuSA-KHuxzlNTDOTbEkO",
  ];

  assert.match(page, /<html lang="zh-Hant-TW">/);
  assert.match(page, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(page, /<title>《明天會更好》花卉版 MV（私人對照版）｜銀髮衝冠<\/title>/);
  assert.match(page, /<h1>《明天會更好》花卉版 MV（私人對照版）<\/h1>/);
  assert.match(page, /這是私人對照用的參考版本，只供本人觀看，請勿轉傳或公開分享。/);
  assert.match(page, /需登入擁有者的 Google 帳號才能觀看。/);
  assert.match(
    page,
    /<a href="https:\/\/drive\.google\.com\/file\/d\/1Pl_juqaDryZmvUy2c6bihdZeyxoE0e3Z\/view" target="_blank" rel="noopener noreferrer">開啟影片<\/a>/
  );
  assert.match(
    page,
    /<a href="https:\/\/drive\.google\.com\/file\/d\/1NR5HqWhev1z0uuSA-KHuxzlNTDOTbEkO\/view" target="_blank" rel="noopener noreferrer">720p 版本<\/a>/
  );
  assert.doesNotMatch(page, /<iframe|\/preview/i);
  assert.match(page, /window\.goatcounter = \{ no_onload: true, no_events: true \}/);
  assert.match(page, /data-goatcounter="https:\/\/silverrebel71\.goatcounter\.com\/count"/);
  assert.doesNotMatch(page, /src="\/js\/views\.js"/);
  const nav = page.match(/<nav[\s\S]*?<\/nav>/);
  const footer = page.match(/<footer[\s\S]*?<\/footer>/);
  assert.ok(nav && footer);
  assert.doesNotMatch(nav[0], /mv-tomorrow|明天會更好|drive\.google\.com/);
  assert.doesNotMatch(footer[0], /mv-tomorrow|明天會更好|drive\.google\.com/);

  for (const file of walk(site)) {
    const relPath = path.relative(site, file);
    if (relPath === rel) continue;
    const text = fs.readFileSync(file, "utf8");
    assert.equal(text.includes(slug), false, relPath);
    assert.equal(text.includes("明天會更好"), false, relPath);
    for (const id of drives) {
      assert.equal(text.includes(id), false, relPath);
    }
  }

  assert.doesNotMatch(read("sitemap.xml"), new RegExp(slug));
  assert.doesNotMatch(read("feed.xml"), new RegExp(`${slug}|明天會更好`));
  assert.doesNotMatch(read("robots.txt"), new RegExp(slug));
  assert.doesNotMatch(read("index.html"), /no_onload/);
  assert.doesNotMatch(read("about/index.html"), /no_onload/);
  assert.doesNotMatch(read("newsletter/index.html"), /no_onload|明天會更好/);
  assert.doesNotMatch(read("digests/index.html"), /明天會更好/);
  assert.doesNotMatch(read("exclusives/index.html"), /明天會更好/);
});

test("text colors clear the contrast bar", () => {
  const css = read("css/site.css");
  const light = variables(css, /(?:^|\n):root \{\n([\s\S]*?)\n\}/);
  const dark = variables(css, /\n:root\[data-theme="dark"\] \{\n([\s\S]*?)\n\}/);
  const systemDark = variables(css, /\n  :root:not\(\[data-theme="light"\]\) \{\n([\s\S]*?)\n  \}/);
  assert.deepEqual(dark, systemDark);

  for (const [name, palette] of [
    ["light", light],
    ["dark", dark],
  ]) {
    const pairs = [
      ["ink on bg", palette.ink, palette.bg, 7],
      ["soft on bg", palette["ink-soft"], palette.bg, 4.5],
      ["accent text on bg", palette["accent-ink"], palette.bg, 4.5],
      ["seal text", palette["seal-ink"], palette.seal, 4.5],
      ["ink on selection", palette.ink, palette.mark, 4.5],
    ];
    for (const [label, foreground, background, minimum] of pairs) {
      const ratio = contrast(foreground, background);
      assert.ok(ratio >= minimum, `${name} ${label} ${ratio.toFixed(2)} < ${minimum}`);
    }
  }

  assert.match(css, /PingFang TC/);
  assert.match(css, /line-height:\s*1\.9/);
});
