/**
 * news.google.com の対象要素定義（2026-10-20 時点の DOM を調査）
 *
 * クラス名は難読化されており頻繁に変わるため使わない。
 * 記事 1 件は jscontroller="BoFkO" の div で、中に以下の 2 つの ./read/ リンクを持つ。
 *   - a[jsname="hXwDdf"][tabindex="-1"] : カード全体を覆う空のリンク
 *   - 見出しテキストを持つリンク（aria-label に「見出し - 媒体名 - 時刻」）
 * 媒体名は記事内の data-n-tid="9" の要素。ホームの「社会」などジャンル名だけを
 * 表示するコンパクトな記事には媒体名の要素が無い。
 * カード（関連記事のまとまり、または単独記事）は、記事から見て 2 つ目の c-wiz 祖先。
 *   トップ: c-wiz(カード) > c-wiz > div > div > 記事
 *   トピック: c-wiz(カード) > c-wiz > div > div > div > 記事
 * ただし「ニュース提供元」や「おすすめ」のメディア別ブロックなどは同じ位置の c-wiz が
 * セクション全体になるため、見出しや section を含むものはカードとして扱わず（cardExclude）、
 * 記事に最も近い c-wiz をカードとする。
 * 見出し（heading）を含むブロックは、中の記事が全て非表示なら見出しごと隠す。
 *   おすすめ: c-wiz(ブロック) > c-wiz > [a > h3, hr, div(グリッド) > div > [c-wiz > 記事, hr]]
 *   ホームのトピック欄: div(ブロック) > [div > h3, hr, div > [カード, hr, カード]]
 */
const TARGETS = {
  item: '[jscontroller="BoFkO"]',
  title: 'a[href^="./read/"]:not([jsname="hXwDdf"])',
  source: '[data-n-tid="9"]',
  card: 'c-wiz',
  cardExclude: 'section, h2, h3',
  heading: 'h2, h3',
};
