/* global chrome, FilterState */
const keyName = FilterState.keyName;
const btn = document.getElementById('save');
const textArea = document.getElementById('textArea');
const statusEl = document.getElementById('status');

/**
 * 表示中の Google ニュースタブへ再スキャンを依頼
 */
function send() {
  const queryOptions = {
    active: true,
    currentWindow: true,
    url: ['*://news.google.com/*'],
  };
  chrome.tabs.query(queryOptions, (tabs) => {
    if (tabs.length < 1) {
      statusEl.textContent = chrome.i18n.getMessage('savedOnly');
      return;
    }
    chrome.tabs.sendMessage(tabs[0].id, {name: 'apply'}, (response) => {
      if (chrome.runtime.lastError || !Number.isInteger(response)) {
        statusEl.textContent = chrome.i18n.getMessage('reloadNeeded');
        return;
      }
      statusEl.textContent = chrome.i18n.getMessage('applied', [response + '']);
    });
  });
}

btn.addEventListener('click', () => {
  const arr = textArea.value.trim().split(/\n/);
  chrome.storage.local.set({[keyName]: JSON.stringify(arr)}, send);
});

chrome.storage.local.get([keyName], (result) => {
  textArea.value = FilterState.parseStoredRows(result[keyName]).join('\n');
});

document.querySelectorAll('[data-lang-name]').forEach((el) => {
  const text = chrome.i18n.getMessage(el.getAttribute('data-lang-name'));
  el.insertAdjacentText('afterbegin', text);
});

// Information の項目の文言を包む（data-href があればリンク、無ければ span）
document.querySelectorAll('.info li').forEach((el) => {
  const href = el.getAttribute('data-href');
  const inner = document.createElement(href ? 'a' : 'span');
  if (href) {
    inner.href = href;
    inner.target = '_blank';
    inner.rel = 'noopener';
  }
  inner.append(...el.childNodes);
  el.append(inner);
});
