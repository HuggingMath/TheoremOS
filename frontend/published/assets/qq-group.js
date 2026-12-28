// Keep the group number readable even when the clipboard is unavailable.
for (const group of document.querySelectorAll('.qq-group')) {
  const number = group.querySelector('strong');
  const button = group.querySelector('button');
  const label = button.textContent;
  let reset;
  button.hidden = false;
  button.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(number.textContent);
      button.textContent = button.dataset.copied;
    } catch {
      window.getSelection()?.selectAllChildren(number);
      button.textContent = button.dataset.manual;
    }
    reset = setTimeout(() => {
      button.textContent = label;
    }, 2500);
  });
}
