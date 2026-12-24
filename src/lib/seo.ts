import type { ContentData } from './content-schemas.ts'

// Builds the search and share metadata from the YAML content at build time, so it is in the initial HTML.
// Everything here is derived from verified content: no invented employers, awards or locations.

export interface SeoOptions {
  /** Canonical origin, e.g. https://ibrahemsotejo.com (no trailing slash). */
  siteUrl: string
  /** False for preview and development builds: adds noindex and a disallow-all robots.txt. */
  indexable: boolean
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function absolute(siteUrl: string, path: string): string {
  return new URL(path, siteUrl + '/').toString()
}

type SeoContent = Pick<ContentData, 'profile' | 'skills'> & Partial<Pick<ContentData, 'affiliations' | 'faq'>>

const personId = (siteUrl: string) => `${siteUrl}/#person`

export function personJsonLd(content: SeoContent, siteUrl: string) {
  const { profile, skills } = content
  // Only résumé-confirmed skills, never the "current interests" category.
  const knowsAbout = skills.categories.filter((c) => c.kind === 'confirmed').flatMap((c) => c.skills.map((s) => s.name))
  // Only published standalone affiliations; no role or relationship is implied beyond "affiliation".
  const affiliation = (content.affiliations?.items ?? [])
    .filter((a) => a.published && !a.parentCompany)
    .map((a) => {
      const sameAs = [a.links.facebook, a.links.website, a.url].filter((u): u is string => Boolean(u))
      return {
        '@type': 'Organization',
        name: a.name,
        ...(a.description ? { description: a.description } : {}),
        ...(a.logo ? { logo: absolute(siteUrl, a.logo) } : {}),
        ...(sameAs.length ? { sameAs } : {}),
      }
    })
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': personId(siteUrl),
    name: profile.name,
    jobTitle: profile.title,
    description: profile.seo.description,
    url: siteUrl + '/',
    ...(profile.portrait ? { image: absolute(siteUrl, profile.portrait.src) } : {}),
    sameAs: [profile.links.linkedin, profile.links.github],
    homeLocation: { '@type': 'Country', name: profile.location },
    knowsAbout,
    ...(affiliation.length ? { affiliation } : {}),
  }
}

/**
 * The site, the page as a profile of the person, and the on-page FAQ, linked to the Person by @id.
 * Only text that is visible on the page is described.
 */
export function siteJsonLd(content: SeoContent, siteUrl: string) {
  const { profile, faq } = content
  const url = siteUrl + '/'
  const person = { '@id': personId(siteUrl) }
  // FAQ answers carry {email}-style tokens that the page turns into links; here they become plain text.
  const tokens: Record<string, string> = {
    email: profile.email,
    phone: profile.phoneDisplay,
    whatsapp: 'WhatsApp',
    linkedin: 'LinkedIn',
    github: 'GitHub',
  }
  const plain = (answer: string) => answer.replace(/\{([a-z]+)\}/g, (all, key: string) => tokens[key] ?? all)
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url,
        name: profile.name,
        description: profile.seo.description,
        inLanguage: 'en',
        publisher: person,
      },
      {
        '@type': 'ProfilePage',
        '@id': `${siteUrl}/#profile`,
        url,
        name: profile.seo.title,
        inLanguage: 'en',
        isPartOf: { '@id': `${siteUrl}/#website` },
        about: person,
        mainEntity: person,
        primaryImageOfPage: absolute(siteUrl, profile.seo.ogImage),
      },
      ...(faq?.items.length
        ? [
            {
              '@type': 'FAQPage',
              '@id': `${siteUrl}/#faq`,
              isPartOf: { '@id': `${siteUrl}/#website` },
              mainEntity: faq.items.map((item) => ({
                '@type': 'Question',
                name: item.question,
                acceptedAnswer: { '@type': 'Answer', text: plain(item.answer) },
              })),
            },
          ]
        : []),
    ],
  }
}

export function headTags(content: SeoContent, opts: SeoOptions): string {
  const { seo } = content.profile
  const url = opts.siteUrl + '/'
  const image = absolute(opts.siteUrl, seo.ogImage)
  // "<" is escaped so the JSON can never close the script element.
  const safe = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c')
  const jsonLd = safe(personJsonLd(content, opts.siteUrl))
  const siteLd = safe(siteJsonLd(content, opts.siteUrl))
  return [
    `<title>${esc(seo.title)}</title>`,
    `<meta name="description" content="${esc(seo.description)}" />`,
    `<meta name="author" content="${esc(content.profile.name)}" />`,
    // Lets search results use the full description and the large preview image.
    `<meta name="robots" content="${opts.indexable ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex, nofollow'}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="profile" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:site_name" content="${esc(content.profile.name)}" />`,
    `<meta property="og:title" content="${esc(seo.title)}" />`,
    `<meta property="og:description" content="${esc(seo.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(seo.ogImageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(seo.title)}" />`,
    `<meta name="twitter:description" content="${esc(seo.description)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
    `<meta name="twitter:image:alt" content="${esc(seo.ogImageAlt)}" />`,
    `<script type="application/ld+json">${jsonLd}</script>`,
    `<script type="application/ld+json">${siteLd}</script>`,
  ].join('\n    ')
}

export interface PageSeo {
  /** Path of the page, e.g. /case-studies/nutridense-inventory. */
  path: string
  title: string
  description: string
  /** Breadcrumb trail after "Home", in order. The last item is the page itself. */
  trail: { name: string; path: string }[]
  /** Case studies only: share image, keywords and dates, which also switch on the article structured data. */
  article?: {
    headline: string
    keywords: string[]
    image?: { src: string; alt: string; width: number; height: number }
    published?: string
    modified?: string
  }
}

/** Head tags for a standalone page: its own title, description and canonical URL, plus a breadcrumb trail. */
export function pageHeadTags(content: SeoContent, opts: SeoOptions, page: PageSeo): string {
  const { seo } = content.profile
  const url = absolute(opts.siteUrl, page.path)
  const art = page.article
  const image = absolute(opts.siteUrl, art?.image?.src ?? seo.ogImage)
  const imageAlt = art?.image?.alt ?? seo.ogImageAlt
  const imageType = /\.jpe?g$/i.test(art?.image?.src ?? '') ? 'image/jpeg' : 'image/png'
  const imageW = art?.image?.width ?? 1200
  const imageH = art?.image?.height ?? 630
  const safe = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c')
  const article = art && {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    '@id': `${url}#article`,
    headline: art.headline,
    description: page.description,
    url,
    mainEntityOfPage: url,
    inLanguage: 'en',
    image,
    ...(art.keywords.length ? { keywords: art.keywords.join(', ') } : {}),
    ...(art.published ? { datePublished: art.published } : {}),
    ...(art.modified ?? art.published ? { dateModified: art.modified ?? art.published } : {}),
    author: { '@id': personId(opts.siteUrl) },
    publisher: { '@id': personId(opts.siteUrl) },
    isPartOf: { '@id': `${opts.siteUrl}/#website` },
  }
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Home', path: '/' }, ...page.trail].map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: absolute(opts.siteUrl, c.path),
    })),
  }
  return [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}" />`,
    `<meta name="author" content="${esc(content.profile.name)}" />`,
    ...(art?.keywords.length ? [`<meta name="keywords" content="${esc(art.keywords.join(', '))}" />`] : []),
    `<meta name="robots" content="${opts.indexable ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex, nofollow'}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="article" />`,
    ...(art?.published ? [`<meta property="article:published_time" content="${art.published}" />`] : []),
    ...(art?.modified ?? art?.published ? [`<meta property="article:modified_time" content="${art.modified ?? art.published}" />`] : []),
    ...(art ? [`<meta property="article:author" content="${esc(content.profile.name)}" />`, `<meta property="article:section" content="Case studies" />`] : []),
    ...(art?.keywords ?? []).map((k) => `<meta property="article:tag" content="${esc(k)}" />`),
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:site_name" content="${esc(content.profile.name)}" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:type" content="${imageType}" />`,
    `<meta property="og:image:width" content="${imageW}" />`,
    `<meta property="og:image:height" content="${imageH}" />`,
    `<meta property="og:image:alt" content="${esc(imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(page.title)}" />`,
    `<meta name="twitter:description" content="${esc(page.description)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
    `<meta name="twitter:image:alt" content="${esc(imageAlt)}" />`,
    ...(article ? [`<script type="application/ld+json">${safe(article)}</script>`] : []),
    `<script type="application/ld+json">${safe(crumbs)}</script>`,
  ].join('\n    ')
}

export function robotsTxt(opts: SeoOptions): string {
  if (!opts.indexable) return 'User-agent: *\nDisallow: /\n'
  return `User-agent: *\nAllow: /\n\nSitemap: ${opts.siteUrl}/sitemap.xml\n`
}

/** `paths` are extra standalone pages (case studies), listed after the home page. */
export function sitemapXml(opts: SeoOptions, lastmod: string, paths: string[] = []): string {
  const urls = ['/', ...paths].map((p) =>
    ['  <url>', `    <loc>${esc(p === '/' ? opts.siteUrl + '/' : absolute(opts.siteUrl, p))}</loc>`, `    <lastmod>${lastmod}</lastmod>`, '  </url>'].join('\n'),
  )
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>', ''].join('\n')
}

/** Every standalone page of the site as path, title and description, in sitemap order. */
export function standalonePages(projects: ContentData['projects']): PageSeo[] {
  const index = projects.caseStudiesPage
  if (!index) return []
  const indexPage: PageSeo = {
    path: '/case-studies',
    title: index.seoTitle,
    description: index.seoDescription,
    trail: [{ name: 'Case studies', path: '/case-studies' }],
  }
  const studies = projects.items.flatMap((p) =>
    p.caseStudy
      ? [
          {
            path: `/case-studies/${p.caseStudy.slug}`,
            title: p.caseStudy.seoTitle,
            description: p.caseStudy.seoDescription,
            trail: [indexPage.trail[0]!, { name: p.name, path: `/case-studies/${p.caseStudy.slug}` }],
            article: {
              headline: p.caseStudy.headline,
              keywords: p.caseStudy.keywords,
              image: p.caseStudy.ogImage,
              published: p.caseStudy.published,
              modified: p.caseStudy.modified,
            },
          },
        ]
      : [],
  )
  return [indexPage, ...studies]
}

/** The privacy notice and terms of use, in sitemap order. */
export function legalPages(legal: ContentData['legal']): PageSeo[] {
  return ([['/privacy', legal.privacy], ['/terms', legal.terms]] as const).map(([path, p]) => ({
    path,
    title: p.seoTitle,
    description: p.seoDescription,
    trail: [{ name: p.title, path }],
  }))
}
