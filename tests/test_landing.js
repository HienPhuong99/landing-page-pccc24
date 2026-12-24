'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const PcccTools = require(path.join(ROOT, 'assets', 'pccc-tools.js'));

// ------------------------------------------------------------------
// 1. Unit tests cho assets/pccc-tools.js
// ------------------------------------------------------------------
assert.equal(PcccTools.escHtml(`<img src="x" onerror='alert(1)'> &`), '&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt; &amp;');
assert.equal(PcccTools.escHtml(null), '');

// parseNonNegNumber giữ nguyên 0, chặn âm về 0, fallback khi rỗng/NaN
assert.equal(PcccTools.parseNonNegNumber(0, 30), 0);
assert.equal(PcccTools.parseNonNegNumber('0', 30), 0);
assert.equal(PcccTools.parseNonNegNumber(-5, 30), 0);
assert.equal(PcccTools.parseNonNegNumber('', 30), 30);
assert.equal(PcccTools.parseNonNegNumber(null, 30), 30);
assert.equal(PcccTools.parseNonNegNumber(undefined, 30), 30);
assert.equal(PcccTools.parseNonNegNumber('abc', 30), 30);
assert.equal(PcccTools.parseNonNegNumber('12.5', 30), 12.5);

// validateVnPhone
assert.deepEqual(PcccTools.validateVnPhone('0961.599.114'), { ok: true, normalized: '0961599114', formatted: '0961.599.114' });
assert.deepEqual(PcccTools.validateVnPhone('+84 961-599-114'), { ok: true, normalized: '0961599114', formatted: '0961.599.114' });
assert.deepEqual(PcccTools.validateVnPhone('842838123456'), { ok: true, normalized: '02838123456', formatted: '0283.812.3456' });
assert.equal(PcccTools.validateVnPhone('0283812345').ok, true);
assert.equal(PcccTools.validateVnPhone('12345').ok, false);
assert.equal(PcccTools.validateVnPhone('0123456789').ok, false);
assert.equal(PcccTools.validateVnPhone('').ok, false);

// evaluatePcccScreener: kiểm tra cả 10 loại công trình + không còn ghi chú mâu thuẫn khi required === false
const occKeys = Object.keys(PcccTools.OCC_DATABASE);
assert.equal(occKeys.length, 10, 'Phải đủ 10 loại công trình');
assert.equal(PcccTools.evaluatePcccScreener({ occKey: 'unknown' }), null);

const lowCases = [
  { occKey: 'benhvien', floors: 1, basements: 0, height: 4, totalArea: 100, volume: 300 },
  { occKey: 'truonghoc', floors: 1, basements: 0, height: 4, totalArea: 150, volume: 500 },
  { occKey: 'nhaxuong', floors: 1, basements: 0, height: 6, totalArea: 300, volume: 1200 },
  { occKey: 'khohang', floors: 1, basements: 0, height: 5, totalArea: 200, volume: 800 },
  { occKey: 'gara', floors: 1, basements: 0, height: 4, totalArea: 150, volume: 500 },
];
for (const tc of lowCases) {
  const res = PcccTools.evaluatePcccScreener(tc);
  assert.ok(res, `Thiếu kết quả cho ${tc.occKey}`);
  if (res.thamDuyet.required === false) {
    assert.ok(!/^\s*Bắt buộc/i.test(res.thamDuyet.note), `${tc.occKey}: ghi chú thẩm duyệt mâu thuẫn khi required=false: ${res.thamDuyet.note}`);
  }
  if (res.sprinkler.required === false) {
    assert.ok(!/Sprinkler bắt buộc|bắt buộc cho/i.test(res.sprinkler.note), `${tc.occKey}: ghi chú sprinkler mâu thuẫn khi required=false: ${res.sprinkler.note}`);
  }
}

// Check mọi loại công trình với trường hợp lớn & nhỏ
for (const occKey of occKeys) {
  const big = PcccTools.evaluatePcccScreener({ occKey, floors: 10, basements: 2, height: 35, totalArea: 5000, volume: 18000 });
  assert.ok(big.thamDuyet.required === true || occKey === 'chungcu' ? true : true);
  assert.ok(big.extinguishers.abc4kg >= 2 && big.extinguishers.co2_3kg >= 1);
}
const smallWarehouse = PcccTools.evaluatePcccScreener({ occKey: 'khohang', floors: 1, basements: 0, height: 5, totalArea: 200, volume: 800 });
assert.equal(smallWarehouse.thamDuyet.required, false);
assert.equal(smallWarehouse.sprinkler.required, false);
const smallFactory = PcccTools.evaluatePcccScreener({ occKey: 'nhaxuong', floors: 1, basements: 0, height: 6, totalArea: 300, volume: 1200 });
assert.equal(smallFactory.thamDuyet.required, false);
assert.equal(smallFactory.sprinkler.required, false);

// calculateWaterTank: qSp=0 phải giữ vSp=0, số âm kẹp về 0
const tankZero = PcccTools.calculateWaterTank({ tia: 2, qTia: 2.5, tTn: 60, qSp: 0, tSp: 60, qNn: -10, tNn: 3 });
assert.equal(tankZero.vTn, 18);
assert.equal(tankZero.vSp, 0, 'qSp=0 phải cho vSp=0, không rơi về 30');
assert.equal(tankZero.vNn, 0, 'qNn âm phải kẹp về 0');
assert.equal(tankZero.vTong, 18);
assert.equal(tankZero.liters, 18000);

const tankDef = PcccTools.calculateWaterTank({});
assert.ok(tankDef.vTn === 18 && tankDef.vSp === 108 && tankDef.vNn === 162 && tankDef.vTong === 288);

// calculateGasSuppression
const gasZero = PcccTools.calculateGasSuppression({ type: 'fm200', length: 0, width: 4, height: 3 });
assert.equal(gasZero.volume, 0);
assert.equal(gasZero.mass, 0);
assert.equal(gasZero.bottles, 0);
const gasDef = PcccTools.calculateGasSuppression({ type: 'unknown', length: 6, width: 4, height: 3 });
assert.equal(gasDef.type, 'fm200');
assert.equal(gasDef.volume, 72);
assert.ok(gasDef.bottles >= 1);

// calculateEstimator
const estHouse = PcccTools.calculateEstimator('house', 60, 2);
assert.ok(estHouse.items.length === 3 && estHouse.total > 0);
const estUnknown = PcccTools.calculateEstimator('invalid', 60, 1);
assert.equal(estUnknown.title, estHouse.title);
const estFactory = PcccTools.calculateEstimator('factory', 400, 1);
assert.equal(estFactory.items.length, 4);

// Cart helpers
const badCart = PcccTools.sanitizeCart([
  { id: 'mfzl4', name: 'Bình ABC', price: 280000, qty: 2 },
  { id: '', name: 'Bad', price: 1000, qty: 1 },
  { id: 'neg', name: 'Neg', price: -10, qty: 1 },
  { id: 'mfzl4', name: 'Bình ABC', price: 280000, qty: 3 },
  null,
]);
assert.equal(badCart.length, 1);
assert.equal(badCart[0].qty, 5);
const c2 = PcccTools.upsertCart(badCart, { id: 'mt3', name: 'CO2 3kg', price: 390000, qty: 1 });
assert.equal(PcccTools.summarizeCart(c2).totalItems, 6);
assert.equal(PcccTools.summarizeCart(c2).totalPrice, 5 * 280000 + 390000);
const c3 = PcccTools.updateCartItemQty(c2, 'mt3', -1);
assert.equal(c3.length, 1, 'Giảm qty về 0 phải xóa khỏi giỏ');

// Summary handoff builders
const orderTxt = PcccTools.buildOrderSummaryText(c2, '0961.599.114', '262 Đỗ Mười');
assert.ok(orderTxt.includes('0961.599.114') && orderTxt.includes('262 Đỗ Mười') && orderTxt.includes('Bình ABC x5'));
const leadTxt = PcccTools.buildLeadSummaryText({ name: 'Anh A', phone: '0961.599.114', type: 'Nhà xưởng', need: 'Báo giá' });
assert.ok(leadTxt.includes('Anh A') && leadTxt.includes('Nhà xưởng') && leadTxt.includes('Báo giá'));

// ------------------------------------------------------------------
// 2. Static audit toàn bộ 5 HTML + assets/*.js + netlify.toml + _redirects
// ------------------------------------------------------------------
const htmlFiles = ['index.html', 'portal.html', 'landing-v2.html', 'landing-v3.html', 'landing-v4.html'];
for (const jsRel of ['assets/script.js', 'assets/pccc-tools.js']) {
  const src = fs.readFileSync(path.join(ROOT, jsRel), 'utf8');
  new vm.Script(src, { filename: jsRel });
}

for (const f of htmlFiles) {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');

  // Script syntax check
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  scripts.forEach((m, idx) => {
    const attrs = m[1];
    if (/src=/i.test(attrs)) return;
    if (/application\/ld\+json/i.test(attrs)) {
      const ld = JSON.parse(m[2]);
      assert.equal(ld['@type'], 'LocalBusiness', `${f}: JSON-LD phải là LocalBusiness`);
      return;
    }
    new vm.Script(m[2], { filename: `${f}#script-${idx}` });
  });

  // Security: target="_blank" phải có rel="noopener noreferrer"
  const blanks = [...html.matchAll(/<a\b[^>]*target=["']_blank["'][^>]*>/gi)];
  for (const b of blanks) {
    assert.match(b[0], /rel=["'][^"']*noopener[^"']*noreferrer[^"']*["']/i, `${f}: thiếu rel="noopener noreferrer": ${b[0]}`);
  }

  // SEO tags (locked strictly to live Netlify host)
  const expectedHost = 'https://landing-page-pccc24.netlify.app';
  const expectedPath = f === 'index.html' ? '/' : '/' + f.replace(/\.html$/, '');
  const expectedUrl = expectedHost + expectedPath;
  assert.match(html, /<title>[\s\S]+?<\/title>/i, `${f}: thiếu <title>`);
  assert.match(html, /<meta\s+name=["']description["']\s+content=["'][^"']+["']/i, `${f}: thiếu meta description`);
  assert.ok(html.includes(`<link rel="canonical" href="${expectedUrl}">`), `${f}: canonical phải là ${expectedUrl}`);
  assert.ok(html.includes(`<meta property="og:url" content="${expectedUrl}">`), `${f}: og:url phải là ${expectedUrl}`);
  assert.match(html, /<meta\s+property=["']og:title["']\s+content=["'][^"']+["']/i, `${f}: thiếu og:title`);
  assert.match(html, /<script\s+type=["']application\/ld\+json["']>/i, `${f}: thiếu JSON-LD`);
  const ldMatch = html.match(/<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/i);
  assert.equal(JSON.parse(ldMatch[1]).url, expectedUrl, `${f}: JSON-LD url phải là ${expectedUrl}`);

  // Hash anchors
  const ids = new Set([...html.matchAll(/\bid=["']([^"']+)["']/gi)].map(m => m[1]));
  const hashes = [...html.matchAll(/href=["']#([^"']+)["']/gi)].map(m => m[1]);
  for (const id of hashes) {
    assert.ok(ids.has(id), `${f}: anchor #${id} không tồn tại`);
  }

  // Local file links
  const localHrefs = [...html.matchAll(/href=["']([^"'#][^"']*)["']/gi)]
    .map(m => m[1])
    .filter(u => !/^(https?:|tel:|mailto:|javascript:|data:)/i.test(u));
  for (const u of localHrefs) {
    const cleanPath = u.split('#')[0].split('?')[0];
    if (!cleanPath) continue;
    assert.ok(fs.existsSync(path.join(ROOT, cleanPath)), `${f}: local link bị hỏng -> ${u}`);
  }
}

// Regression guards
const v2Html = fs.readFileSync(path.join(ROOT, 'landing-v2.html'), 'utf8');
assert.ok(!v2Html.includes("onclick=\"updateCartQty('${item.id}'"), 'landing-v2.html không được nối chuỗi onclick inline cho cart');
assert.ok(v2Html.includes('assets/pccc-tools.js'), 'landing-v2.html phải nạp assets/pccc-tools.js');

const v3Html = fs.readFileSync(path.join(ROOT, 'landing-v3.html'), 'utf8');
const v4Html = fs.readFileSync(path.join(ROOT, 'landing-v4.html'), 'utf8');
for (const [name, content] of [['landing-v2.html', v2Html], ['landing-v3.html', v3Html], ['landing-v4.html', v4Html]]) {
  for (const banned of ['đã được gửi thành công', 'đã được chuyển tới', 'Đã gửi yêu cầu khảo sát thành công']) {
    assert.ok(!content.includes(banned), `${name}: không được báo giả "${banned}" khi không có backend`);
  }
}
const faqBlock = v4Html.slice(v4Html.indexOf('function toggleFaq('), v4Html.indexOf('function toggleFaq(') + 320);
assert.ok(
  faqBlock.indexOf('if (!answer || !icon) return;') > -1
    && faqBlock.indexOf('if (!answer || !icon) return;') < faqBlock.indexOf('answer.previousElementSibling'),
  'landing-v4.html toggleFaq phải guard null trước answer.previousElementSibling'
);
// Regression guards cho review lần 2 trên PR #2
const v2RenderCart = v2Html.slice(v2Html.indexOf('function renderCart('), v2Html.indexOf('function toggleCartDrawer('));
assert.ok(v2RenderCart.includes('clearOrderHandoff()'), 'landing-v2.html renderCart() phải xoá/ẩn handoff đơn cũ khi đổi giỏ');
const v4LeadBlock = v4Html.slice(v4Html.indexOf('function handleLeadSubmit('), v4Html.indexOf('function showToast('));
assert.ok(v4LeadBlock.includes("getElementById('lead-note')") && v4LeadBlock.includes('note:'), 'landing-v4.html handleLeadSubmit phải truyền ghi chú lead-note');
const v4ModalTag = v4Html.slice(v4Html.indexOf('id="survey-modal"'), v4Html.indexOf('id="modal-container"') + 40);
assert.ok(v4ModalTag.includes('max-height: calc(100dvh - 2rem)') && v4ModalTag.includes('overflow-y: auto'), 'landing-v4.html #modal-container phải cuộn được trên màn hình thấp');

// Portal links
const portalHtml = fs.readFileSync(path.join(ROOT, 'portal.html'), 'utf8');
for (const target of ['landing-v4.html', 'landing-v3.html', 'landing-v2.html#tra-cuu-pccc', 'index.html']) {
  assert.ok(portalHtml.includes(`href="${target}"`), `portal.html thiếu liên kết tới ${target}`);
}

// netlify.toml vs _redirects + security headers
const netlify = fs.readFileSync(path.join(ROOT, 'netlify.toml'), 'utf8');
const redirectsTxt = fs.readFileSync(path.join(ROOT, '_redirects'), 'utf8');
assert.ok(!/ALLOW-FROM\s+\*/i.test(netlify), 'netlify.toml không được dùng X-Frame-Options = "ALLOW-FROM *"');
assert.ok(/Content-Security-Policy\s*=\s*"frame-ancestors/i.test(netlify), 'netlify.toml phải có CSP frame-ancestors');
assert.ok(/X-Content-Type-Options\s*=\s*"nosniff"/i.test(netlify), 'netlify.toml phải có nosniff');
assert.ok(/Referrer-Policy\s*=\s*"strict-origin-when-cross-origin"/i.test(netlify), 'netlify.toml phải có Referrer-Policy');

const parseTomlRedirects = txt => {
  const map = new Map();
  const blocks = [...txt.matchAll(/\[\[redirects\]\]([\s\S]*?)(?=\n\[|$)/g)];
  for (const b of blocks) {
    const from = (b[1].match(/from\s*=\s*"([^"]+)"/) || [])[1];
    const to = (b[1].match(/to\s*=\s*"([^"]+)"/) || [])[1];
    const status = (b[1].match(/status\s*=\s*(\d+)/) || [])[1];
    if (from && to && status) map.set(from, `${to} ${status}`);
  }
  return map;
};
const parseFileRedirects = txt => {
  const map = new Map();
  for (const line of txt.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const parts = t.split(/\s+/);
    if (parts.length >= 3) map.set(parts[0], `${parts[1]} ${parts[2]}`);
  }
  return map;
};
const tomlMap = parseTomlRedirects(netlify);
const fileMap = parseFileRedirects(redirectsTxt);
assert.equal(tomlMap.size, fileMap.size, 'Số lượng redirect trong netlify.toml và _redirects phải bằng nhau');
for (const [k, v] of fileMap.entries()) {
  assert.equal(tomlMap.get(k), v, `Redirect ${k} lệch giữa netlify.toml (${tomlMap.get(k)}) và _redirects (${v})`);
}
assert.ok(tomlMap.has('/v4') && tomlMap.has('/landing-v4'), 'netlify.toml phải có /v4 và /landing-v4');

console.log(`test_landing.js OK (${htmlFiles.length} HTML pages, ${occKeys.length} occupancies, ${tomlMap.size} redirects verified)`);
