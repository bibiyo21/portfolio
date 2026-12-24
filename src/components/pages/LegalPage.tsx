import type { ContentData } from '../../lib/content-schemas'
import { Container } from '../layout/Container'
import { PageShell } from './PageShell'

/** The privacy notice or terms of use, rendered from src/content/legal.yaml. */
export function LegalPage({ page }: { page: ContentData['legal']['privacy'] }) {
  return (
    <PageShell title={page.seoTitle} description={page.seoDescription}>
      <Container className="pb-20 pt-12 md:pt-16">
        <article className="max-w-3xl">
          <h1 className="t-display-l">{page.title}</h1>
          <p className="t-caption mt-4 text-ink-mute">
            Last updated <time dateTime={page.updated}>{page.updated}</time>
          </p>
          <p className="t-body-l mt-6 text-ink-soft">{page.intro}</p>
          {page.sections.map((s) => (
            <section key={s.heading} className="mt-10">
              <h2 className="t-heading-m">{s.heading}</h2>
              {s.paragraphs.map((p) => (
                <p key={p} className="mt-4 text-ink-soft">
                  {p}
                </p>
              ))}
              {s.items.length ? (
                <ul className="mt-4 list-disc space-y-2 pl-5 text-ink-soft">
                  {s.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              ) : null}
              {s.closing.map((p) => (
                <p key={p} className="mt-4 text-ink-soft">
                  {p}
                </p>
              ))}
              {s.links.length ? (
                <ul className="mt-4 space-y-2">
                  {s.links.map((l) => (
                    <li key={l.href}>
                      <a className="text-burgundy underline underline-offset-4" href={l.href} target="_blank" rel="noopener noreferrer">
                        {l.label}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </article>
      </Container>
    </PageShell>
  )
}
