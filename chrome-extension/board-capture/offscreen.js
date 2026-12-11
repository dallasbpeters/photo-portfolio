/**
 * The extension's hidden page: puts words on the clipboard for a picker in a
 * frame from another site, which may not write to it (background.js).
 */
chrome.runtime.onMessage.addListener((message, _sender, respond) => {
  if (message?.to !== "offscreen-copy") {
    return;
  }
  const box = document.getElementById("copy");
  box.value = String(message.text ?? "");
  box.select();
  respond(document.execCommand("copy"));
});
