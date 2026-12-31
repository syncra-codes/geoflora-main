import { expect, test } from '@playwright/test'

const DESKTOP_ROUTES = [
  '/',
  '/plants',
  '/plants/lagundi',
  '/map',
  '/scan',
  '/about',
  '/sources',
  '/admin/access/sign-in',
  '/admin',
  '/catalog',
  '/admin/sources',
  '/admin/texts',
  '/admin/gis',
  '/admin/review',
  '/admin/publish',
  '/admin/accounts',
  '/verification/access/sign-in',
  '/verification',
  '/verification/queue',
  '/verification/sightings',
]

const MOBILE_ROUTES = ['/', '/plants', '/map', '/admin', '/admin/review', '/verification']

async function auditRoute(page, route, viewport) {
  const consoleErrors = []
  const pageErrors = []
  const httpErrors = []

  const onConsole = msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()) }
  const onPageError = err => pageErrors.push(err.message)
  const onResponse = res => { if (res.status() >= 400) httpErrors.push(`${res.status()} ${res.url()}`) }

  page.on('console', onConsole)
  page.on('pageerror', onPageError)
  page.on('response', onResponse)

  try {
    await page.setViewportSize(viewport)
    await page.goto(route, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.body.innerText.trim().length > 0 && document.body.innerText.trim() !== 'Loading…')

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    const brokenImgs = await page.evaluate(() =>
      [...document.querySelectorAll('img')]
        .filter(img => {
          const rect = img.getBoundingClientRect()
          return rect.width > 0 && rect.height > 0 && img.complete && img.naturalWidth === 0
        })
        .map(img => img.getAttribute('src')),
    )

    expect(consoleErrors, `console errors on ${route}`).toEqual([])
    expect(pageErrors, `page errors on ${route}`).toEqual([])
    expect(httpErrors, `HTTP errors on ${route}`).toEqual([])
    expect(brokenImgs, `broken images on ${route}`).toEqual([])
    expect(overflow, `horizontal overflow on ${route} (${viewport.width}x${viewport.height})`).toBe(false)
  } finally {
    page.off('console', onConsole)
    page.off('pageerror', onPageError)
    page.off('response', onResponse)
  }
}

test('desktop routes load cleanly without errors, broken images, or overflow', async ({ page }) => {
  for (const route of DESKTOP_ROUTES) {
    await auditRoute(page, route, { width: 1440, height: 900 })
  }
})

test('mobile spot-check routes load cleanly without overflow', async ({ page }) => {
  for (const route of MOBILE_ROUTES) {
    await auditRoute(page, route, { width: 390, height: 844 })
  }
})

test('staff sign-in screens load global staff.css styles directly (E2E-01)', async ({ page }) => {
  for (const route of ['/admin/access/sign-in', '/verification/access/sign-in']) {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route, { waitUntil: 'networkidle' })
    const styles = await page.evaluate(() => {
      const shell = getComputedStyle(document.querySelector('.staff-access'))
      const card = getComputedStyle(document.querySelector('.access-card'))
      const primary = getComputedStyle(document.querySelector('.staff-primary'))
      return {
        shellBackground: shell.backgroundColor,
        cardPaddingTop: parseFloat(card.paddingTop),
        primaryBackground: primary.backgroundColor,
      }
    })
    expect(styles.shellBackground, `missing staff page background on ${route}`).not.toBe('rgba(0, 0, 0, 0)')
    expect(styles.cardPaddingTop, `missing card vertical padding on ${route}`).toBeGreaterThan(0)
    expect(styles.primaryBackground, `missing primary button style on ${route}`).not.toBe('rgba(0, 0, 0, 0)')
  }
})
