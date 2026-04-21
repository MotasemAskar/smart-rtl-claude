const toggle = document.getElementById('toggle');

chrome.storage.sync.get({ rtlEnabled: true }, (res) => {
  toggle.checked = res.rtlEnabled;
});

toggle.addEventListener('change', () => {
  chrome.storage.sync.set({ rtlEnabled: toggle.checked });
});
