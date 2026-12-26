// A TV left open keeps running the old build after a new one is published. Compare the script it loaded with the one on the server.
export const bundleOf = (html) => String(html).match(/assets\/index-[\w-]+\.js/)?.[0] || null

export async function newVersionOut() {
  try {
    const mine = bundleOf([...document.scripts].map((s) => s.src).join(' '))
    if (!mine) return false // dev server
    const res = await fetch(location.pathname, { cache: 'no-store' })
    const now = res.ok ? bundleOf(await res.text()) : null
    return !!now && now !== mine
  } catch { return false }
}
