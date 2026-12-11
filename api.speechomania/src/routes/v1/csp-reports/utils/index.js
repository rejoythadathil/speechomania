const withoutQuery = (value) => {
  if (typeof value !== 'string' || !value) return null
  try {
    const url = new URL(value)
    return `${url.origin}${url.pathname}`
  } catch {
    return value.slice(0, 100)
  }
}

const pathOf = (value) => {
  try {
    return new URL(value).pathname
  } catch {
    return null
  }
}

export function cspViolation(body) {
  const legacy = body?.['csp-report']
  const modern = Array.isArray(body)
    ? body.find((entry) => entry?.type === 'csp-violation')?.body
    : null
  const report = legacy ?? modern
  if (!report || typeof report !== 'object') return null
  return {
    directive:
      report['effective-directive'] ??
      report.effectiveDirective ??
      report['violated-directive'] ??
      null,
    blocked: withoutQuery(report['blocked-uri'] ?? report.blockedURL),
    page: pathOf(report['document-uri'] ?? report.documentURL),
    source: withoutQuery(report['source-file'] ?? report.sourceFile),
    line: Number(report['line-number'] ?? report.lineNumber) || null,
    enforced: (report.disposition ?? 'report') === 'enforce'
  }
}
