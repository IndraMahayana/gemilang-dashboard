export function getDisplayImageUrl(value: string | null | undefined) {
  const rawUrl = value?.trim()
  if (!rawUrl) return null

  try {
    const url = new URL(rawUrl)
    if (url.hostname === 'drive.google.com' || url.hostname === 'docs.google.com') {
      const fileId = url.searchParams.get('id') || url.pathname.match(/\/file\/d\/([^/]+)/)?.[1]
      if (fileId) {
        return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1200`
      }
    }
  } catch {
    return rawUrl
  }

  return rawUrl
}
