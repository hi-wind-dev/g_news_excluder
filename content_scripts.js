/* global chrome, TARGETS, FilterCore, FilterDom, FilterState */
const SCAN_DELAY = 200;
const keyName = FilterState.keyName;
let words = [];
let scanTimer = null;
let lastBadgeText = null;

chrome.storage.local.get([keyName], (result) => {
  words = FilterState.parseStoredWords(result[keyName], FilterCore.makeObject);
  scan();
});

chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace !== 'local' || typeof changes[keyName] === 'undefined') {
    return;
  }
  words = FilterState.parseStoredWords(
      changes[keyName].newValue, FilterCore.makeObject);
  scan();
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.name !== 'apply') {
    return;
  }
  // 保存直後は storage.onChanged より先に届く場合があるため読み直す
  chrome.storage.local.get([keyName], (result) => {
    words = FilterState.parseStoredWords(
        result[keyName], FilterCore.makeObject);
    sendResponse(scan());
  });
  return true;
});

// SPA のため DOM 変更ごとに再スキャン（連続した変更はまとめて 1 回）
const observer = new MutationObserver(() => {
  clearTimeout(scanTimer);
  scanTimer = setTimeout(scan, SCAN_DELAY);
});
observer.observe(document.body, {childList: true, subtree: true});

/**
 * wordsを処理する関数
 * @return {number} 非表示にした記事数
 */
function scan() {
  let count = 0;
  if (FilterState.isEmptyWords(words)) {
    FilterDom.resetHiddenElements();
  } else {
    count = clean();
  }
  badge(count);
  return count;
}

/**
 * 見出しまたは媒体名がキーワードに一致する記事を非表示にする
 * @return {number} 非表示にした記事数
 */
function clean() {
  const items = FilterDom.getTargetElements(TARGETS.item);
  FilterState.resetLoopCounts(words);

  items.forEach((item) => {
    // 見出しと媒体名は別々に判定する（つなげると境目をまたいで一致するため）
    const texts = [
      FilterDom.getTitleText(item, TARGETS.title),
      FilterDom.getSourceText(item, TARGETS.source),
    ];
    let isHit = false;

    for (let i = 0; i < words.length; i++) {
      const data = words[i];
      if (!texts.some((text) => FilterCore.judgeText(text, data))) {
        continue;
      }

      words[i].loopCount++;
      const rateRule = FilterCore.applyRateRule(data.rate, words[i].loopCount);

      if (rateRule.show) {
        FilterDom.showElement(item);
      } else {
        FilterDom.hideElement(item);
      }
      if (rateRule.resetLoop) {
        words[i].loopCount = 0;
      }

      isHit = true;
      break;
    }

    if (!isHit) {
      FilterDom.showElement(item);
    }
  });

  FilterDom.showStaleItems(items);
  FilterDom.updateCards(items, TARGETS.item, TARGETS.card,
      TARGETS.cardExclude, TARGETS.heading);
  return FilterDom.getHiddenCount();
}

/**
 * アイコンに非表示にした記事数を表示
 * @param {number} count 非表示にした記事数
 */
function badge(count) {
  const text = count > 0 ? count + '' : '';
  // DOM 変更のたびに呼ばれるため、件数が変わったときだけ送る
  if (text === lastBadgeText) {
    return;
  }
  lastBadgeText = text;
  chrome.runtime.sendMessage({count: text});
}
