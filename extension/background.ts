// Manifest V3 Service Worker: open VeilDesk Side Panel directly on toolbar click
if (typeof chrome !== "undefined" && chrome.sidePanel?.setPanelBehavior) {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch(() => {
      // Ignore if browser does not support setPanelBehavior
    });
}

if (typeof chrome !== "undefined" && chrome.runtime?.onInstalled) {
  chrome.runtime.onInstalled.addListener(() => {
    chrome.sidePanel
      ?.setPanelBehavior({ openPanelOnActionClick: true })
      .catch(() => {});
  });
}
