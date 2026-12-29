export const patterns=[
  '10010010'+'00100010'+'10110101',
  '11001001'+'00100110'+'01011101',
  '10001000'+'00100010'+'01110111',
  '10101001'+'01001010'+'11110111'
]
export const basic=i=>patterns[i].split('').map(v=>v==='1')
export const filmBpm=120
export const filmBars=4
export const defaultTone=.52
