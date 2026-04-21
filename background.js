// Handle the Ctrl+Shift+R (Cmd+Shift+R on Mac) toggle shortcut
chrome.commands?.onCommand.addListener(async (command) => {
  if (command !== 'toggle-rtl') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'toggle' });
  } catch (e) {
    // Tab might not have the content script loaded — silently ignore
  }
});
