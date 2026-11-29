/* global chrome */
chrome.runtime.onMessage.addListener((obj, sender) => {
  if (typeof obj.count !== 'undefined' && sender.tab) {
    chrome.action.setBadgeText({text: obj.count, tabId: sender.tab.id});
  }
});
