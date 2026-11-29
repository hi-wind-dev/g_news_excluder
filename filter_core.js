(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
    return;
  }
  root.FilterCore = factory();
}(typeof window !== 'undefined' ? window :
    (typeof global !== 'undefined' ? global : this), function() {
  const DEFAULT_CASE = '0';
  const DEFAULT_RATE = '100';
  const OPTION_KEYS = ['case', 'rate'];

  /**
   * キーワード設定を配列形式へ変換
   * @param {Array<string>} rows キーワード行配列
   * @return {Array<object>}
   */
  function makeObject(rows) {
    const arr = [];
    rows.forEach((row, i) => {
      const data = String(row).split('||');
      arr[i] = {
        word: data[0].trim(),
        case: DEFAULT_CASE,
        rate: DEFAULT_RATE,
        loopCount: 0,
      };
      if (typeof data[1] !== 'undefined') {
        const settingTexts = data[1].split(',');
        settingTexts.forEach((text) => {
          const setting = text.split(':');
          const key = setting[0].trim();
          if (OPTION_KEYS.indexOf(key) !== -1 &&
              typeof setting[1] !== 'undefined') {
            arr[i][key] = setting[1].trim();
          }
        });
      }
      arr[i].normWord = normalizeText(arr[i].word, isIgnoreCase(arr[i]));
    });
    return arr;
  }

  /**
   * 大文字小文字を区別しない設定か判定
   * @param {object} data キーワード設定
   * @return {boolean}
   */
  function isIgnoreCase(data) {
    return 'case' in data && parseInt(data.case, 10) === 0;
  }

  /**
   * 比較用に文字列を正規化
   * @param {string} str 対象文字列
   * @param {boolean} ignoreCase 大文字小文字を区別しないか
   * @return {string}
   */
  function normalizeText(str, ignoreCase) {
    return zenkakuToHankaku(ignoreCase ? str.toLocaleLowerCase() : str);
  }

  /**
   * 全角英数字を半角へ統一
   * @param {string} str 変換対象
   * @return {string}
   */
  function zenkakuToHankaku(str) {
    return String(str).replace(/[Ａ-Ｚａ-ｚ０-９]/g, (s) => {
      return String.fromCharCode(s.charCodeAt(0) - 0xFEE0);
    });
  }

  /**
   * 記事タイトルとキーワードの一致判定
   * @param {string} textContent 記事タイトル
   * @param {object} data キーワード設定
   * @return {boolean}
   */
  function judgeText(textContent, data) {
    if (!textContent || !data.word) {
      return false;
    }
    const ignoreCase = isIgnoreCase(data);
    // makeObject で正規化済みならそれを使う（記事ごとの再計算を避ける）
    const word = typeof data.normWord === 'string' ?
      data.normWord : normalizeText(data.word, ignoreCase);
    return normalizeText(textContent, ignoreCase).indexOf(word) !== -1;
  }

  /**
   * rate設定に応じた表示可否を返す
   * @param {string} rateSetting rate設定値
   * @param {number} count キーワード一致回数
   * @return {{show: boolean, resetLoop: boolean}}
   */
  function applyRateRule(rateSetting, count) {
    const value = String(rateSetting);
    const rateNum = 100 - Number(value.replace('!', ''));
    // 100%（以上・不正値含む）は常に非表示
    if (!(rateNum > 0)) {
      return {show: false, resetLoop: false};
    }
    // 表示する割合（%）。負の rate は常に表示
    const showNum = Math.min(rateNum, 100);
    // 一致 count 件目までの表示件数が増えたときに表示する
    // （! なしは周期の後ろ側、! ありは周期の先頭で表示）
    const round = value.indexOf('!') !== -1 ? Math.ceil : Math.floor;
    const show = round(count * showNum / 100) >
        round((count - 1) * showNum / 100);

    return {
      show: show,
      resetLoop: (count * showNum) % 100 === 0,
    };
  }

  return {
    makeObject: makeObject,
    zenkakuToHankaku: zenkakuToHankaku,
    normalizeText: normalizeText,
    judgeText: judgeText,
    applyRateRule: applyRateRule,
  };
}));
