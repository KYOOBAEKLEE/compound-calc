// 복리 계산 — 확인일 2026-12-07
// 연 수익률 r, 1년 복리 횟수 m → 월 실효이율 j = (1 + r/m)^(m/12) − 1 (연복리면 연 r이 정확히 붙음)
// 적립은 매월 초(첫 달 포함) 납입. 만기금 = P(1+j)^n + D × ((1+j)^n − 1)/j × (1+j)
// 이자소득 원천징수: 소득세법 129조 14% + 지방소득세(소득세의 10%) 1.4% = 15.4%, 세금은 10원 미만 버림(국고금 관리법 47조)
var TAX = { normal: 0.154, none: 0 };
function monthRate(r, m) { return Math.pow(1 + r / m, m / 12) - 1; }
// 적립 1원짜리가 n개월 뒤 되는 금액(매월 초 납입). j=0이면 n
function annuity(j, n) { return j ? (Math.pow(1 + j, n) - 1) / j * (1 + j) : n; }
function future(p, d, r, m, years) {
  var n = Math.round(years * 12), j = monthRate(r, m);
  return p * Math.pow(1 + j, n) + d * annuity(j, n);
}
// 만기 결과: 총 납입, 세전 수익, 세금(수익에만, 10원 버림), 세후 만기금
function result(p, d, r, m, years, tax) {
  var n = Math.round(years * 12), fv = future(p, d, r, m, years), paid = p + d * n, gain = fv - paid;
  var t = gain > 0 ? Math.floor(gain * tax / 10) * 10 : 0;
  return { months: n, fv: fv, paid: paid, gain: gain, tax: t, net: fv - t };
}
// 연도별 잔액(세전): [년, 누적 납입, 잔액]
function yearly(p, d, r, m, years) {
  var rows = [];
  for (var y = 1; y <= Math.ceil(years); y++) { var yy = Math.min(y, years); rows.push([yy, p + d * Math.round(yy * 12), future(p, d, r, m, yy)]); }
  return rows;
}
// 목표 금액(세전)을 만들려면 매월 얼마 적립해야 하나. 원금만으로 넘으면 0
function needMonthly(target, p, r, m, years) {
  var n = Math.round(years * 12), j = monthRate(r, m), rest = target - p * Math.pow(1 + j, n);
  return rest <= 0 ? 0 : rest / annuity(j, n);
}
// 원금이 2배 되는 해(정확값)와 72의 법칙 근사
function doubleYears(r, m) { return Math.log(2) / (12 * Math.log(1 + monthRate(r, m))); }
function rule72(r) { return 72 / (r * 100); }
if (typeof module !== 'undefined') module.exports = { TAX: TAX, monthRate: monthRate, future: future, result: result, yearly: yearly, needMonthly: needMonthly, doubleYears: doubleYears, rule72: rule72 };

// 검증: node compound.js
if (typeof require !== 'undefined' && require.main === module) {
  var a = require('assert'), near = function (x, y, e) { a.ok(Math.abs(x - y) <= (e || 0.01), x + ' != ' + y); };
  // 1,000만원 연 5% 연복리 10년 = 10,000,000 × 1.05^10 = 16,288,946.27
  near(future(1e7, 0, 0.05, 1, 10), 16288946.27);
  // 같은 조건 월복리 = 10,000,000 × (1+0.05/12)^120 = 16,470,094.98
  near(future(1e7, 0, 0.05, 12, 10), 16470094.98);
  // 연복리면 월 실효이율 12번 = 정확히 연 5%
  near(Math.pow(1 + monthRate(0.05, 1), 12), 1.05, 1e-12);
  // 월 100만원 연 6% 월복리 10년, 매월 초 납입: 1,000,000 × ((1.005^120−1)/0.005) × 1.005 = 164,698,743.5 (기말 연금계수 163.8793 × 1.005)
  near(future(0, 1e6, 0.06, 12, 10), 1e6 * (Math.pow(1.005, 120) - 1) / 0.005 * 1.005);
  near(future(0, 1e6, 0.06, 12, 10), 164698743.5, 1);
  // 금리 0%면 낸 돈 그대로
  near(future(1e6, 1e5, 0, 12, 3), 1e6 + 1e5 * 36);
  // 세금: 수익 6,288,946원 × 15.4% = 968,497.7 → 10원 버림 968,490
  var x = result(1e7, 0, 0.05, 1, 10, TAX.normal); a.strictEqual(x.tax, 968490); near(x.net, 16288946.27 - 968490);
  a.strictEqual(result(1e6, 0, 0, 12, 1, TAX.normal).tax, 0); // 수익 없으면 세금 0
  // 기본값(원금 1,000만·월 50만·연 7% 월복리·20년·과세 없음)과 본문 예시
  x = result(1e7, 5e5, 0.07, 12, 20, TAX.none); a.strictEqual(x.paid, 130000000);
  a.strictEqual(Math.round(x.fv), 302370088); // 본문 예시 약 3억 237만원
  // 목표 역산 왕복: 필요한 월 적립액으로 다시 계산하면 목표와 같다
  var need = needMonthly(1e8, 1e7, 0.05, 12, 10); near(future(1e7, need, 0.05, 12, 10), 1e8, 1e-4);
  a.strictEqual(needMonthly(1e7, 1e7, 0.05, 12, 10), 0);
  // 2배 기간: 연 6% 연복리 ln2/ln1.06 = 11.896년, 72의 법칙 12년
  near(doubleYears(0.06, 1), Math.log(2) / Math.log(1.06), 1e-9); a.strictEqual(rule72(0.06), 12);
  // 연도별 표 마지막 줄 = 만기금, 소수 기간(2.5년)도 마지막 줄이 2.5년
  var ys = yearly(1e7, 5e5, 0.07, 12, 20); a.strictEqual(ys.length, 20); near(ys[19][2], x.fv);
  ys = yearly(1e6, 0, 0.05, 1, 2.5); a.strictEqual(ys[2][0], 2.5); near(ys[2][2], future(1e6, 0, 0.05, 1, 2.5));
  near(TAX.normal, 0.14 * 1.1, 1e-12); // 지방소득세 = 소득세의 10%
  console.log('ok 복리 계산 검증 통과');
}
