// AllBot landing page — tiny progressive enhancement only.
// The page is fully readable with JavaScript disabled.
document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", async () => {
    const original = button.textContent;
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = "Copied ✓";
    } catch {
      button.textContent = "Copy failed — select the text";
    }
    setTimeout(() => { button.textContent = original; }, 2000);
  });
});
