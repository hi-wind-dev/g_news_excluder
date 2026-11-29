(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
    return;
  }
  root.FilterState = factory();
}(typeof window !== 'undefined' ? window :
    (typeof global !== 'undefined' ? global : this), function() {
  const KEY_NAME = 'gne_words';

  /**
   * ストレージ値をキーワード行の配列へ変換（不正な値は空配列）
   * @param {*} raw JSON文字列
   * @return {Array<string>}
   */
  function parseStoredRows(raw) {
    if (typeof raw !== 'string') {
      return [];
    }
    let rows;
    try {
      rows = JSON.parse(raw);
    } catch (e) {
      return [];
    }
    if (!Array.isArray(rows)) {
      return [];
    }
    return rows
        .map((row) => String(row).trim())
        .filter((row) => row !== '');
  }

  /**
   * ストレージ値をキーワード配列へ変換
   * @param {*} raw JSON文字列
   * @param {function(Array<string>): Array<object>} makeObject 変換関数
   * @return {Array<object>}
   */
  function parseStoredWords(raw, makeObject) {
    const rows = parseStoredRows(raw);

    if (rows.length < 1) {
      return [];
    }

    return makeObject(rows);
  }

  /**
   * wordsが空入力状態か判定
   * @param {Array<object>} words 現在のwords
   * @return {boolean}
   */
  function isEmptyWords(words) {
    return words.length === 0;
  }

  /**
   * ループカウンタ初期化
   * @param {Array<object>} words キーワード配列
   */
  function resetLoopCounts(words) {
    for (let i = 0; i < words.length; i++) {
      words[i].loopCount = 0;
    }
  }

  return {
    keyName: KEY_NAME,
    parseStoredRows: parseStoredRows,
    parseStoredWords: parseStoredWords,
    isEmptyWords: isEmptyWords,
    resetLoopCounts: resetLoopCounts,
  };
}));
