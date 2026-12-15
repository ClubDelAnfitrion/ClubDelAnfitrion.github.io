(() => {
  const dialog = document.getElementById("cookie-preferences");
  const settings = document.getElementById("cookie-settings");
  const key = "cda_optional_media";
  let choice = "";
  try { choice = localStorage.getItem(key) || ""; } catch (_) {}
  window.cdaMediaConsent = () => choice;
  if (choice === "allow") document.dispatchEvent(new Event("cda:media-consent"));
  settings.addEventListener("click", () => {
    dialog.returnValue = "";
    if (!dialog.open) dialog.showModal();
  });
  dialog.addEventListener("close", () => {
    if (!["essential", "allow"].includes(dialog.returnValue)) return;
    choice = dialog.returnValue;
    try { localStorage.setItem(key, choice); } catch (_) {}
    document.dispatchEvent(new Event("cda:media-consent"));
  });
})();
