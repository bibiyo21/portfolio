import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const pages = [
  { path: '/privacy', title: 'Privacy Notice' },
  { path: '/terms', title: 'Terms of Use' },
]

for (const { path, title } of pages) {
  test(`${title} is linked from the footer, readable and accessible`, async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('footer').getByRole('link', { name: title })).toHaveAttribute('href', path)

    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expect(page).toHaveTitle(`${title} | Ibrahem Sotejo`)
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations.map((v) => v.id)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
}
