// Sends the clicked command to the Netflix tab.
for (const button of document.querySelectorAll("button")) {
  button.onclick = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    try {
      await chrome.tabs.sendMessage(tab.id, { action: button.dataset.action });
      window.close();
    } catch {
      document.getElementById("status").textContent = "Open or refresh a Netflix tab first.";
    }
  };
}
