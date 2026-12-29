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

// The QR link also works as a direct image link without dialog support.
const qrDialog = document.getElementById('qq-code');
if (qrDialog?.showModal) {
  for (const link of document.querySelectorAll('.qq-scan')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      qrDialog.showModal();
    });
  }
}
