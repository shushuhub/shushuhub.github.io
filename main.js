const copy = document.querySelector('.join button')
const number = document.querySelector('#number')
const label = copy.querySelector('span')
let reset
if (navigator.clipboard?.writeText) {
  copy.hidden = false
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(number.textContent.trim())
      label.textContent = '已复制 ✓'
    } catch {
      const range = document.createRange()
      range.selectNodeContents(number)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      label.textContent = '请手动复制'
    }
    clearTimeout(reset)
    reset = setTimeout(() => { label.textContent = '复制群号' }, 2400)
  })
}
