(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
    return;
  }
  root.FilterDom = factory();
}(typeof window !== 'undefined' ? window :
    (typeof global !== 'undefined' ? global : this), function() {
  const HIDE_ATTR = 'data-gne-hide';
  const CARD_HIDE_ATTR = 'data-gne-hide-card';
  const LEAD_FIX_ATTR = 'data-gne-lead-fix';
  const LEAD_SEP_ATTR = 'data-gne-lead-sep';
  const SEP_HIDE_ATTR = 'data-gne-hide-sep';
  const LEAD_PROPS = ['border-top-style', 'margin-top', 'padding-top'];
  const MAX_WRAPPER_DEPTH = 3;
  // 外側の要素を判定するとき無視する兄弟要素（区切り線と非表示のデータ要素）
  const FILLER_TAGS = ['HR', 'C-DATA'];
  // 上書き前のインラインスタイル（要素 → プロパティ → {value, priority}）
  const savedStyles = new WeakMap();

  /**
   * 元のインラインスタイルを保存してから !important で上書き
   * （既に同じ値なら書き込まない）
   * @param {Element} elm 対象要素
   * @param {string} prop CSS プロパティ名
   * @param {string} value 設定値
   */
  function overrideStyle(elm, prop, value) {
    let saved = savedStyles.get(elm);
    if (!saved) {
      saved = new Map();
      savedStyles.set(elm, saved);
    }
    if (!saved.has(prop)) {
      saved.set(prop, {
        value: elm.style.getPropertyValue(prop),
        priority: elm.style.getPropertyPriority(prop),
      });
    }
    if (elm.style.getPropertyValue(prop) !== value ||
        elm.style.getPropertyPriority(prop) !== 'important') {
      elm.style.setProperty(prop, value, 'important');
    }
  }

  /**
   * overrideStyle で上書きしたインラインスタイルを元に戻す
   * @param {Element} elm 対象要素
   * @param {string} prop CSS プロパティ名
   */
  function restoreStyle(elm, prop) {
    const saved = savedStyles.get(elm);
    const orig = saved && saved.get(prop);
    if (!orig || orig.value === '') {
      elm.style.removeProperty(prop);
    } else {
      elm.style.setProperty(prop, orig.value, orig.priority);
    }
    if (saved) {
      saved.delete(prop);
    }
  }

  /**
   * 対象要素一覧を取得
   * @param {string} selector セレクタ
   * @param {Element|Document} scope 検索範囲
   * @return {NodeListOf<Element>}
   */
  function getTargetElements(selector, scope) {
    return (scope || document).querySelectorAll(selector);
  }

  /**
   * 記事要素から見出しテキストを取得
   * @param {Element} item 記事要素
   * @param {string} titleSelector 見出しリンクのセレクタ
   * @return {string}
   */
  function getTitleText(item, titleSelector) {
    const links = item.querySelectorAll(titleSelector);
    for (let i = 0; i < links.length; i++) {
      const text = links[i].textContent.trim();
      if (text !== '') {
        return text;
      }
    }
    return '';
  }

  /**
   * 記事要素から媒体名を取得
   * @param {Element} item 記事要素
   * @param {string} sourceSelector 媒体名のセレクタ
   * @return {string} 媒体名が無い記事は空文字
   */
  function getSourceText(item, sourceSelector) {
    const elm = item.querySelector(sourceSelector);
    return elm ? elm.textContent.trim() : '';
  }

  /**
   * 記事要素が属するカード（2 つ目の c-wiz 祖先）を取得
   * @param {Element} item 記事要素
   * @param {string} cardSelector カードのセレクタ
   * @param {string} excludeSelector これを含む要素はカードとみなさない
   * @return {Element|null}
   */
  function getCard(item, cardSelector, excludeSelector) {
    return getCardFromInner(
        item.closest(cardSelector), cardSelector, excludeSelector);
  }

  /**
   * 記事に最も近い c-wiz から、その外側のカードを取得
   * 外側の c-wiz が見出し付きのブロック全体の場合は、記事に最も近い c-wiz をカードとする
   * @param {Element|null} inner 記事に最も近い c-wiz
   * @param {string} cardSelector カードのセレクタ
   * @param {string} excludeSelector これを含む要素はカードとみなさない
   * @return {Element|null}
   */
  function getCardFromInner(inner, cardSelector, excludeSelector) {
    if (!inner) {
      return null;
    }
    const card = inner.parentElement &&
        inner.parentElement.closest(cardSelector);
    if (!card || card.querySelector(excludeSelector)) {
      return inner.querySelector(excludeSelector) ? null : inner;
    }
    return card;
  }

  /**
   * 要素を非表示化
   * @param {Element} elm 対象要素
   * @param {string} [attr] 非表示マーカー属性
   */
  function hideElement(elm, attr) {
    attr = attr || HIDE_ATTR;
    if (!elm.hasAttribute(attr)) {
      elm.setAttribute(attr, '1');
    }
    // 属性が残ったまま style だけ書き換えられた場合も隠し直す
    overrideStyle(elm, 'display', 'none');
  }

  /**
   * 非表示にした要素を表示状態へ戻す
   * @param {Element} elm 対象要素
   * @param {string} [attr] 非表示マーカー属性
   */
  function showElement(elm, attr) {
    attr = attr || HIDE_ATTR;
    if (elm.hasAttribute(attr)) {
      elm.removeAttribute(attr);
      restoreStyle(elm, 'display');
    }
  }

  /**
   * keep に含まれない非表示要素を表示状態へ戻す
   * （再描画などで対象から外れた要素が隠れたまま残らないようにする）
   * @param {string} attr 非表示マーカー属性
   * @param {Set<Element>} keep 今回の判定対象
   */
  function showUnlisted(attr, keep) {
    const elms = document.querySelectorAll('[' + attr + ']');
    for (let i = 0; i < elms.length; i++) {
      if (!keep.has(elms[i])) {
        showElement(elms[i], attr);
      }
    }
  }

  /**
   * 記事一覧に含まれない非表示記事を表示状態へ戻す
   * @param {NodeListOf<Element>} items 記事要素一覧
   */
  function showStaleItems(items) {
    showUnlisted(HIDE_ATTR, new Set(items));
  }

  /**
   * カード内の記事が全て非表示ならカードごと非表示にする
   * @param {NodeListOf<Element>} items 記事要素一覧
   * @param {string} itemSelector 記事のセレクタ
   * @param {string} cardSelector カードのセレクタ
   * @param {string} excludeSelector これを含む要素はカードとみなさない
   * @param {string} headingSelector 見出しのセレクタ（見出し付きブロックの判定用）
   */
  function updateCards(items, itemSelector, cardSelector, excludeSelector,
      headingSelector) {
    // 同じカードの記事は最も近い c-wiz を共有するので、判定結果を使い回す
    const innerToCard = new Map();
    const cards = new Set();
    items.forEach((item) => {
      const inner = item.closest(cardSelector);
      if (!innerToCard.has(inner)) {
        innerToCard.set(inner,
            getCardFromInner(inner, cardSelector, excludeSelector));
      }
      const card = innerToCard.get(inner);
      if (card) {
        cards.add(card);
      }
    });
    const wrappers = new Set();
    cards.forEach((card) => {
      const wrapper = getCardWrapper(card);
      const cardItems = Array.from(getTargetElements(itemSelector, card));
      if (cardItems.every(isHiddenElement)) {
        hideElement(wrapper, CARD_HIDE_ATTR);
      } else {
        showElement(wrapper, CARD_HIDE_ATTR);
      }
      wrappers.add(wrapper);
    });
    // 見出し付きブロックは、中の記事が全て非表示なら見出しごと隠す
    getBlocks(wrappers, itemSelector, headingSelector).forEach((block) => {
      const wrapper = getCardWrapper(block);
      const blockItems = Array.from(getTargetElements(itemSelector, block));
      if (blockItems.every(isHiddenElement)) {
        hideElement(wrapper, CARD_HIDE_ATTR);
      } else {
        showElement(wrapper, CARD_HIDE_ATTR);
      }
      wrappers.add(wrapper);
    });
    // カード構成が変わって外側の要素が変わった場合、前回隠した要素を戻す
    showUnlisted(CARD_HIDE_ATTR, wrappers);
    updateSeparators(wrappers);
    updateLeadStyles(wrappers);
  }

  /**
   * カードを 1 つだけ包む外側の要素までさかのぼって取得
   * （区切り線や余白は外側の要素が持っているため、そこごと隠す）
   * 兄弟要素が hr だけの親も、カード 1 つ分の入れ物とみなしてさかのぼる
   * （例: ホームのグリッドの各セルは [カード, hr] になっている）
   * @param {Element} card カード要素
   * @return {Element}
   */
  function getCardWrapper(card) {
    let elm = card;
    for (let i = 0; i < MAX_WRAPPER_DEPTH; i++) {
      const parent = elm.parentElement;
      if (!parent || parent === document.body) {
        break;
      }
      const others = Array.from(parent.children)
          .filter((child) => child !== elm);
      const isFiller = (child) => FILLER_TAGS.indexOf(child.tagName) !== -1;
      if (!others.every(isFiller)) {
        break;
      }
      elm = parent;
    }
    return elm;
  }

  /**
   * カード（外側の要素）を含む、見出し付きのブロック一覧を取得
   * カードから見て最も近い、見出し部分（見出しを含み記事を含まない子要素）を
   * 直下に持つ祖先をブロックとする。main や body まで達したらブロックなし。
   * @param {Set<Element>} wrappers カード（外側の要素）一覧
   * @param {string} itemSelector 記事のセレクタ
   * @param {string} headingSelector 見出しのセレクタ
   * @return {Set<Element>}
   */
  function getBlocks(wrappers, itemSelector, headingSelector) {
    const hasHeader = (elm) => Array.from(elm.children).some((child) =>
      (child.matches(headingSelector) ||
          child.querySelector(headingSelector)) &&
        !child.querySelector(itemSelector));
    const isTop = (elm) => elm === document.body || elm.tagName === 'MAIN';
    const blocks = new Set();
    getParents(wrappers).forEach((parent) => {
      let elm = parent;
      while (elm && !isTop(elm) && !hasHeader(elm)) {
        elm = elm.parentElement;
      }
      if (elm && !isTop(elm)) {
        blocks.add(elm);
      }
    });
    return blocks;
  }

  /**
   * カード（外側の要素）の親要素一覧を取得
   * @param {Set<Element>} wrappers カード（外側の要素）一覧
   * @return {Set<Element>}
   */
  function getParents(wrappers) {
    const parents = new Set();
    wrappers.forEach((wrapper) => {
      if (wrapper.parentElement) {
        parents.add(wrapper.parentElement);
      }
    });
    return parents;
  }

  /**
   * カードの間に兄弟要素として置かれた区切り線（hr）を、隠したカードに合わせて隠す
   * 前後どちらかに表示中のカードが無いもの（先頭・末尾に残る線）と、
   * 連続した区切り線の 2 本目以降を隠す。
   * （例: トピックの [カード, hr, カード, hr, カード]）
   * @param {Set<Element>} wrappers カード（外側の要素）一覧
   */
  function updateSeparators(wrappers) {
    const isShown = (child) => !child.hasAttribute(CARD_HIDE_ATTR);
    const hides = new Set();
    getParents(wrappers).forEach((parent) => {
      const children = Array.from(parent.children);
      let seenCard = false;
      // 前回残した区切り線以降に表示中のカードがあるか
      let shownBefore = false;
      children.forEach((child, i) => {
        if (wrappers.has(child)) {
          seenCard = true;
          shownBefore = shownBefore || isShown(child);
          return;
        }
        // カードに挟まれた hr のみ対象（見出し下などの線は触らない）
        if (child.tagName !== 'HR' || !seenCard) {
          return;
        }
        const after = children.slice(i + 1)
            .filter((c) => wrappers.has(c));
        if (after.length === 0) {
          return;
        }
        if (shownBefore && after.some(isShown)) {
          shownBefore = false;
        } else {
          hides.add(child);
        }
      });
      getLastRowSeparators(parent, wrappers).forEach((hr) => hides.add(hr));
    });
    hides.forEach((hr) => hideElement(hr, SEP_HIDE_ATTR));
    showUnlisted(SEP_HIDE_ATTR, hides);
  }

  /**
   * グリッドの最終行に回ってきたマスの区切り線（マス内の hr）を取得
   * 各マスが [カード, hr] のグリッドでは最終行のマスだけ hr が無いが、
   * マスを隠すと hr 付きのマスが最終行に詰められて線が残るため、それを隠す。
   * （隠したマスが無い親は元のままなので対象外）
   * @param {Element} parent カード（外側の要素）の親要素
   * @param {Set<Element>} wrappers カード（外側の要素）一覧
   * @return {Array<Element>}
   */
  function getLastRowSeparators(parent, wrappers) {
    const cells = Array.from(parent.children)
        .filter((child) => wrappers.has(child));
    if (!cells.some((cell) => cell.hasAttribute(CARD_HIDE_ATTR))) {
      return [];
    }
    const shown = cells.filter((cell) => !cell.hasAttribute(CARD_HIDE_ATTR));
    if (shown.length === 0) {
      return [];
    }
    const tops = shown.map((cell) => cell.getBoundingClientRect().top);
    const lastTop = Math.max.apply(null, tops);
    const seps = [];
    shown.forEach((cell, i) => {
      // 1px 未満のずれは同じ行とみなす
      if (tops[i] < lastTop - 1) {
        return;
      }
      Array.from(cell.children).forEach((child) => {
        if (child.tagName === 'HR') {
          seps.push(child);
        }
      });
    });
    return seps;
  }

  /**
   * 先頭のカードを隠した場合、次に表示されるカードを先頭と同じ見た目にする
   * 先頭だけ区切り線を消す CSS（:first-child など）は、隠した要素が DOM に
   * 残っていると次の要素に効かないため、以下を先頭カードから引き継ぐ。
   *   - 枠線（トップ）と上の余白
   *   - 先頭の子要素の非表示（トピックページの hr 区切り）
   * @param {Set<Element>} wrappers カード（外側の要素）一覧
   */
  function updateLeadStyles(wrappers) {
    resetLeadStyles();
    getParents(wrappers).forEach((parent) => {
      const siblings = Array.from(parent.children)
          .filter((child) => wrappers.has(child));
      const lead = siblings[0];
      if (!lead || !lead.hasAttribute(CARD_HIDE_ATTR)) {
        return;
      }
      const next = siblings.find((s) => !s.hasAttribute(CARD_HIDE_ATTR));
      if (!next) {
        return;
      }
      const leadStyle = getComputedStyle(lead);
      next.setAttribute(LEAD_FIX_ATTR, '1');
      LEAD_PROPS.forEach((prop) => {
        overrideStyle(next, prop, leadStyle.getPropertyValue(prop));
      });
      const leadFirst = lead.firstElementChild;
      const nextFirst = next.firstElementChild;
      if (leadFirst && nextFirst &&
          getComputedStyle(leadFirst).display === 'none' &&
          getComputedStyle(nextFirst).display !== 'none') {
        nextFirst.setAttribute(LEAD_SEP_ATTR, '1');
        overrideStyle(nextFirst, 'display', 'none');
      }
    });
  }

  /**
   * 先頭カード用に引き継いだ見た目を元に戻す
   */
  function resetLeadStyles() {
    const elms = document.querySelectorAll('[' + LEAD_FIX_ATTR + ']');
    for (let i = 0; i < elms.length; i++) {
      elms[i].removeAttribute(LEAD_FIX_ATTR);
      LEAD_PROPS.forEach((prop) => {
        restoreStyle(elms[i], prop);
      });
    }
    const seps = document.querySelectorAll('[' + LEAD_SEP_ATTR + ']');
    for (let i = 0; i < seps.length; i++) {
      seps[i].removeAttribute(LEAD_SEP_ATTR);
      restoreStyle(seps[i], 'display');
    }
  }

  /**
   * 非表示にした要素を全て表示状態へ戻す
   */
  function resetHiddenElements() {
    [HIDE_ATTR, CARD_HIDE_ATTR, SEP_HIDE_ATTR].forEach((attr) => {
      const elms = document.querySelectorAll('[' + attr + ']');
      for (let i = 0; i < elms.length; i++) {
        showElement(elms[i], attr);
      }
    });
    resetLeadStyles();
  }

  /**
   * 要素が非表示状態か判定
   * @param {Element} elm 対象要素
   * @return {boolean}
   */
  function isHiddenElement(elm) {
    return elm.hasAttribute(HIDE_ATTR);
  }

  /**
   * 非表示にした記事数を取得
   * @return {number}
   */
  function getHiddenCount() {
    return document.querySelectorAll('[' + HIDE_ATTR + ']').length;
  }

  return {
    getTargetElements: getTargetElements,
    getTitleText: getTitleText,
    getSourceText: getSourceText,
    getCard: getCard,
    hideElement: hideElement,
    showElement: showElement,
    showStaleItems: showStaleItems,
    updateCards: updateCards,
    resetHiddenElements: resetHiddenElements,
    isHiddenElement: isHiddenElement,
    getHiddenCount: getHiddenCount,
  };
}));
