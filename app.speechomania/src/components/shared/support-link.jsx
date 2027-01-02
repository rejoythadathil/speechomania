const EMAIL = import.meta.env.VITE_SUPPORT_EMAIL

export const hasSupport = Boolean(EMAIL)

export function SupportLink({ className, children = EMAIL }) {
  return EMAIL ? (
    <a className={className} href={`mailto:${EMAIL}`}>
      {children}
    </a>
  ) : null
}
