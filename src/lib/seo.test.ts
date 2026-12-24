import { describe, expect, it } from 'vitest'
import { seoOptions } from '../../scripts/vite-content-plugin.ts'
import { affiliations, profile, skills } from './content-loader'
import { headTags, pageHeadTags, personJsonLd, robotsTxt, sitemapXml, standalonePages, legalPages } from './seo'
import { projects } from './content-loader'

const content = { profile, skills }
const prod = { siteUrl: 'https://example.com', indexable: true }

describe('SEO metadata', () => {
  it('builds title, description, canonical, Open Graph and Twitter tags from the content', () => {
    const html = headTags(content, prod)
    expect(html).toContain('<title>Ibrahem Sotejo | Freelance Web Developer, Philippines</title>')
    expect(html).toContain('<link rel="canonical" href="https://example.com/" />')
    expect(html).toContain('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />')
    for (const p of ['og:title', 'og:description', 'og:type', 'og:url', 'og:image', 'og:image:alt', 'og:site_name'])
      expect(html, p).toContain(`property="${p}"`)
    expect(html).toContain('<meta property="og:image" content="https://example.com/images/illustrations/og-image.png" />')
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />')
    // One of each: no duplicate metadata.
    expect(html.match(/<title>/g)).toHaveLength(1)
    expect(html.match(/name="description"/g)).toHaveLength(1)
  })

  it('describes a Person with verified facts only', () => {
    const ld = personJsonLd(content, prod.siteUrl)
    expect(ld).toMatchObject({ '@type': 'Person', name: 'Ibrahem Sotejo', jobTitle: 'Solutions Architect', url: 'https://example.com/' })
    expect(ld.sameAs).toEqual([profile.links.linkedin, profile.links.github])
    expect(ld.image).toBe('https://example.com/images/profile/ibrahem-professional-portrait.jpg')
    // Current interests (GPT, MCP and the like) are not résumé skills, so they are not claimed.
    const interests = skills.categories.filter((c) => c.kind !== 'confirmed').flatMap((c) => c.skills.map((s) => s.name))
    for (const i of interests) expect(ld.knowsAbout).not.toContain(i)
    expect(ld.knowsAbout).toContain('React.js')
    expect(JSON.stringify(ld)).not.toMatch(/worksFor|award|alumniOf|founder/i)
  })

  it('names published affiliations as organisations, without implying a role', () => {
    const ld = personJsonLd({ ...content, affiliations }, prod.siteUrl)
    expect(ld.affiliation).toEqual([
      expect.objectContaining({
        '@type': 'Organization',
        name: 'Kora Design Solutions',
        logo: 'https://example.com/images/affiliations/kora-design-solutions-logo.jpg',
        sameAs: ['https://www.facebook.com/koradesignsolutions'],
      }),
    ])
    // The employer-nested Innovators Club is not a standalone affiliation.
    expect(JSON.stringify(ld)).not.toContain('Innovators')
    expect(JSON.stringify(ld)).not.toMatch(/worksFor|founder|owner|employee/i)
    expect(headTags({ ...content, affiliations }, prod)).toContain('"affiliation":[{"@type":"Organization","name":"Kora Design Solutions"')
  })

  it('keeps the JSON-LD from breaking out of its script element', () => {
    const tricky = { ...profile, seo: { ...profile.seo, description: '</script><script>alert(1)</script>' } }
    expect(headTags({ profile: tricky, skills }, prod)).not.toContain('</script><script>')
  })

  it('keeps previews and development builds out of search results', () => {
    const preview = { ...prod, indexable: false }
    expect(headTags(content, preview)).toContain('content="noindex, nofollow"')
    expect(robotsTxt(preview)).toBe('User-agent: *\nDisallow: /\n')
    expect(robotsTxt(prod)).toContain('Sitemap: https://example.com/sitemap.xml')
  })

  it('lists only the canonical root URL in the sitemap', () => {
    const xml = sitemapXml(prod, '2026-11-07')
    expect(xml.match(/<loc>/g)).toHaveLength(1)
    expect(xml).toContain('<loc>https://example.com/</loc>')
  })

  it('takes the canonical origin from SITE_URL, else the YAML, and never indexes a Vercel preview', () => {
    expect(seoOptions({ profile }, {})).toEqual({ siteUrl: profile.seo.siteUrl, indexable: true })
    expect(seoOptions({ profile }, { SITE_URL: 'https://ibrahemsotejo.com/' }).siteUrl).toBe('https://ibrahemsotejo.com')
    expect(seoOptions({ profile }, { VERCEL_ENV: 'preview' }).indexable).toBe(false)
    expect(seoOptions({ profile }, { VERCEL_ENV: 'production' }).indexable).toBe(true)
    expect(profile.seo.siteUrl).not.toMatch(/-git-|localhost/)
  })

  it('gives the privacy notice and terms their own paths and titles', () => {
    const pages = legalPages({ privacy: { title: 'Privacy Notice', seoTitle: 'P', seoDescription: 'p' }, terms: { title: 'Terms of Use', seoTitle: 'T', seoDescription: 't' } } as Parameters<typeof legalPages>[0])
    expect(pages.map((p) => [p.path, p.title])).toEqual([['/privacy', 'P'], ['/terms', 'T']])
  })

  it('gives each standalone page its own title, canonical URL and breadcrumb, and lists it in the sitemap', () => {
    const pages = standalonePages(projects)
    expect(pages.map((p) => p.path)).toEqual(['/case-studies', '/case-studies/nutridense-inventory', '/case-studies/sconnect-integration'])
    const html = pageHeadTags(content, prod, pages[1]!)
    expect(html).toContain(`<title>${pages[1]!.title}</title>`)
    expect(html).toContain('<link rel="canonical" href="https://example.com/case-studies/nutridense-inventory" />')
    expect(html).toContain('BreadcrumbList')
    expect(html.match(/<title>/g)).toHaveLength(1)
    const xml = sitemapXml(prod, '2026-11-17', pages.map((p) => p.path))
    expect(xml).toContain('<loc>https://example.com/</loc>')
    expect(xml).toContain('<loc>https://example.com/case-studies/sconnect-integration</loc>')
  })

  it('gives each case study its own share image, keywords, article dates and TechArticle data', () => {
    const pages = standalonePages(projects).filter((p) => p.article)
    expect(pages).toHaveLength(2)
    for (const p of pages) {
      const html = pageHeadTags(content, prod, p)
      const slug = p.path.split('/').pop()
      expect(html).toContain(`<meta property="og:image" content="https://example.com/images/projects/og-${slug}.jpg" />`)
      expect(html).toContain('<meta property="og:image:type" content="image/jpeg" />')
      expect(html).toContain('<meta property="og:type" content="article" />')
      expect(html).toContain('<meta property="article:published_time" content="2026-11-17" />')
      expect(html).toContain('<meta name="keywords" content="')
      expect(html).toContain('"@type":"TechArticle"')
      expect(html).toContain('"@type":"BreadcrumbList"')
      expect(html).toContain(`<meta name="twitter:image" content="https://example.com/images/projects/og-${slug}.jpg" />`)
      expect(html.match(/<title>/g)).toHaveLength(1)
      expect(html.match(/rel="canonical"/g)).toHaveLength(1)
    }
    // The index page has no article data and keeps the site share image.
    const index = pageHeadTags(content, prod, standalonePages(projects)[0]!)
    expect(index).not.toContain('TechArticle')
    expect(index).toContain('og-image.png')
  })
})
