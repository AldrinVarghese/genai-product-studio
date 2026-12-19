// Plain-language labels and small helpers shared by the views.

export const CHECK_LABELS = {
  resolution: 'Resolution',
  aspect_ratio: 'Aspect ratio',
  brightness: 'Brightness',
  sharpness: 'Sharpness',
  white_background: 'White background',
  product_fill: 'Product fill',
}

export const TEMPLATE_LABELS = {
  main_image_white: 'Main image · white',
  lifestyle_kitchen: 'Lifestyle · kitchen',
  lifestyle_outdoor: 'Lifestyle · outdoor',
  lifestyle_desk: 'Lifestyle · desk',
}

export const checkLabel = (name) => CHECK_LABELS[name] ?? name
export const templateLabel = (name) => TEMPLATE_LABELS[name] ?? name

// The reviewer's status for one image, as a word + a tone (status is never colour alone).
export function reviewState(item, decision) {
  if (decision === 'approved') return { key: 'approved', word: 'Approved', tone: 'green' }
  if (decision === 'rejected') return { key: 'rejected', word: 'Rejected', tone: 'red' }
  if (item.status === 'fail') return { key: 'fix', word: 'Needs a fix', tone: 'amber' }
  return { key: 'ready', word: 'Ready to review', tone: 'blue' }
}

// "15 of 24 pass. 9 need a fix — mostly product fill." Built only from the batch data.
export function batchVerdict(items) {
  const failed = items.filter((i) => i.status === 'fail')
  const counts = {}
  failed.forEach((i) => i.quality.failed.forEach((name) => { counts[name] = (counts[name] ?? 0) + 1 }))
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
  return {
    passed: items.length - failed.length,
    failed: failed.length,
    topCheck: top ? checkLabel(top[0]).toLowerCase() : null,
    topCount: top ? top[1] : 0,
  }
}

export function formatDate(iso) {
  const d = new Date(iso)
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}
