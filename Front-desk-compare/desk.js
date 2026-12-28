// Preview wrapper only. The two app bundles remain byte-for-byte unchanged.
const start = new MutationObserver(() => {
  const button = document.querySelector('nav [data-route="desk"]')
  if (button) {
    start.disconnect()
    button.click()
  }
})
start.observe(document.body, { childList: true, subtree: true })

