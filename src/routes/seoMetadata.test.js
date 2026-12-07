import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const socialImage = 'https://castaway-isle.vercel.app/castaway-social-preview.jpg';
const pageSources = {
  home: new URL('./+page.svelte', import.meta.url),
  demo: new URL('./demo/+page.svelte', import.meta.url),
  privacy: new URL('./privacy/+page.svelte', import.meta.url)
};

function readHead(url) {
  const source = readFileSync(url, 'utf8');
  const match = source.match(/<svelte:head>([\s\S]*?)<\/svelte:head>/);
  assert.ok(match, `Svelte head exists in ${url.pathname}`);
  return match[1];
}

function meta(head, attribute, name) {
  const tags = head.match(/<meta\b[^>]*>/g) || [];
  const tag = tags.find((candidate) => candidate.includes(`${attribute}="${name}"`));
  return tag?.match(/content="([^"]*)"/)?.[1] || null;
}

test('the HTML shell leaves route-specific SEO fields to prerendered Svelte pages', () => {
  const htmlShell = readFileSync(new URL('../app.html', import.meta.url), 'utf8');
  const layoutConfig = readFileSync(new URL('./+layout.js', import.meta.url), 'utf8');
  assert.doesNotMatch(htmlShell, /<title/i, 'the shell must not append a duplicate default title');
  assert.doesNotMatch(htmlShell, /name="description"/i, 'the shell must not shadow route descriptions');
  assert.doesNotMatch(htmlShell, /name="twitter:card"/i, 'the shell must not duplicate page social cards');
  assert.match(layoutConfig, /export const ssr = true;/, 'public page metadata must be rendered into HTML for crawlers');
});

test('public routes publish complete, route-specific social cards from the shared preview image', () => {
  const heads = Object.fromEntries(Object.entries(pageSources).map(([route, url]) => [route, readHead(url)]));
  for (const [route, head] of Object.entries(heads)) {
    const title = head.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = meta(head, 'name', 'description');
    assert.ok(title, `${route} has a document title`);
    assert.ok(description, `${route} has a meta description`);
    assert.equal(meta(head, 'property', 'og:title'), title, `${route} Open Graph title matches its page title`);
    assert.ok(meta(head, 'property', 'og:description'), `${route} has an Open Graph description`);
    assert.equal(meta(head, 'property', 'og:image'), socialImage, `${route} uses the shared social preview`);
    assert.ok(meta(head, 'property', 'og:image:alt'), `${route} provides social image alt text`);
    assert.equal(meta(head, 'property', 'og:url'), `https://castaway-isle.vercel.app${route === 'home' ? '/' : `/${route}`}`);
    assert.equal(meta(head, 'name', 'twitter:card'), 'summary_large_image');
    assert.equal(meta(head, 'name', 'twitter:title'), title);
    assert.ok(meta(head, 'name', 'twitter:description'));
    assert.equal(meta(head, 'name', 'twitter:image'), socialImage);
    assert.ok(meta(head, 'name', 'twitter:image:alt'), `${route} provides Twitter image alt text`);
  }
  const titles = Object.values(heads).map((head) => head.split('<title>')[1]?.split('</title>')[0]);
  const descriptions = Object.values(heads).map((head) => meta(head, 'name', 'description'));
  assert.equal(new Set(titles).size, titles.length, 'each public route has a unique title');
  assert.equal(new Set(descriptions).size, descriptions.length, 'each public route has a unique description');
});
