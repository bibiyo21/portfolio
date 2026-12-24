import { PRIVACY_PATH, TERMS_PATH } from '../../lib/routes'

/** Footer links to the privacy notice and terms of use. Used by both footers, which are dark. */
export function LegalLinks() {
  const link = 'link-draw inline-flex min-h-11 items-center text-sm text-on-dark-soft hover:text-peach'
  return (
    <nav aria-label="Legal">
      <ul className="flex gap-6">
        <li>
          <a href={PRIVACY_PATH} className={link}>
            Privacy Notice
          </a>
        </li>
        <li>
          <a href={TERMS_PATH} className={link}>
            Terms of Use
          </a>
        </li>
      </ul>
    </nav>
  )
}
