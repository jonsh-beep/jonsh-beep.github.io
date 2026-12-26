// The largest scale (at most 1) at which content fits `room` pixels.
// `height(k)` is how tall the content lays out when it is drawn at scale k (so 1/k times as wide).
// A fixed number of halvings, so it always ends, however the text wraps.
export function fitScale(height, room) {
  if (room <= 0 || height(1) <= room) return 1
  let low = 0.2, high = 1
  for (let n = 0; n < 12; n++) {
    const mid = (low + high) / 2
    if (height(mid) * mid > room) high = mid
    else low = mid
  }
  return low
}
