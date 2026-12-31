/** Draws a real EAN-13 barcode in the page and returns it as a PNG data URL. */
export function barcodePng(page, code) {
  return page.evaluate(value => {
    const L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011']
    const parity = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL']
    const invert = pattern => pattern.replace(/[01]/g, digit => digit === '0' ? '1' : '0')
    let pixels = '101'
    for (let i = 1; i <= 6; i++) {
      const pattern = L[Number(value[i])]
      pixels += parity[Number(value[0])][i - 1] === 'L' ? pattern : invert(pattern).split('').reverse().join('')
    }
    pixels += '01010'
    for (let i = 7; i <= 12; i++) pixels += invert(L[Number(value[i])])
    pixels += '101'
    const canvas = document.createElement('canvas')
    canvas.width = 4 * (pixels.length + 26)
    canvas.height = 180
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = 'black'
    for (let i = 0; i < pixels.length; i++) if (pixels[i] === '1') ctx.fillRect(4 * (i + 13), 20, 4, 135)
    return canvas.toDataURL('image/png')
  }, code)
}
