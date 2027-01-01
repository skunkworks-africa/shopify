import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../assets/skunkworks-contact.js', import.meta.url), 'utf8');
const markup = readFileSync(new URL('../sections/skunkworks-contact.liquid', import.meta.url), 'utf8');
test('standalone contact template, native delivery and the Sales notification contract', () => {
  const template = JSON.parse(readFileSync(new URL('../templates/page.contact.json', import.meta.url), 'utf8'));
  assert.equal(template.sections.main.type, 'skunkworks-contact');
  assert.match(markup, /form 'contact', id: form_id/);
  assert.match(markup, /form\.posted_successfully\?/);
  assert.match(markup, /store\.skunkworks\.africa\/contact\/v1/);
  for (const field of ['id', 'Source', 'Topic', 'name', 'email', 'phone', 'body', 'Permission'])
    assert.ok(markup.includes('name="contact[' + field + ']"'));
  assert.match(markup, /contact\[Permission\]" required value="Reply allowed"/);
  assert.doesNotMatch(source, /FormData|\.value\b|fetch\(|sendBeacon|\.href|localStorage|gtag\(/);
});

function page({ allowed = false, result, storage = new Map(), trackingError = false } = {}) {
  const events = [];
  const form = Object.assign(new EventTarget(), { checkValidity: () => true });
  const document = Object.assign(new EventTarget(), { readyState: 'complete' });
  const window = Object.assign(new EventTarget(), { Shopify: {
    customerPrivacy: { analyticsProcessingAllowed: () => allowed },
    analytics: { publish(name, data) {
      if (trackingError) throw new Error();
      assert.deepEqual(Object.keys(data), ['surface', 'version']);
      events.push(name);
    } }
  }});
  let Contact;
  runInNewContext(source, {
    window, document, AbortController, CustomEvent,
    HTMLElement: class extends EventTarget {
      querySelector(s) { return s === 'form' ? form : !!result && s === '[data-contact-' + result + ']'; }
      closest() { return { dataset: { contactChannel: 'email' } }; }
    },
    customElements: { get: () => Contact, define: (_, ctor) => { Contact = ctor; } },
    sessionStorage: { setItem: (k, v) => storage.set(k, v), getItem: k => storage.get(k), removeItem: k => storage.delete(k) }
  });
  const element = new Contact();
  element.connectedCallback();
  element.connectedCallback();
  return { storage, events, element, form,
    consent(value) { allowed = value; document.dispatchEvent(new Event('visitorConsentCollected')); } };
}

test('no events before permission or after revocation, no contact data in event payload', () => {
  const p = page();
  p.form.dispatchEvent(new Event('input'));
  p.element.dispatchEvent(new Event('click'));
  assert.equal(p.events.length, 0);
  p.consent(true);
  p.element.dispatchEvent(new Event('click'));
  p.form.dispatchEvent(new Event('input'));
  p.form.dispatchEvent(new Event('input'));
  p.consent(false);
  p.form.dispatchEvent(new Event('submit'));
  assert.equal(p.storage.size, 0);
  assert.deepEqual(p.events, ['skunkworks:contact_view', 'skunkworks:contact_email', 'skunkworks:contact_start']);
});

test('result requires a recent attempt and is consumed only once, even on refresh', () => {
  for (const result of ['success', 'error']) {
    const p = page({ allowed: true });
    p.form.dispatchEvent(new Event('submit'));
    p.form.dispatchEvent(new Event('submit'));
    assert.deepEqual(p.events, ['skunkworks:contact_view', 'skunkworks:contact_submit']);
    const options = { result, allowed: true, storage: p.storage };
    assert.deepEqual(page(options).events, ['skunkworks:contact_view', 'skunkworks:contact_' + result]);
    assert.deepEqual(page(options).events, ['skunkworks:contact_view']);
  }
});

test('analytics failure cannot cancel native submission', () => {
  const p = page({ allowed: true, trackingError: true });
  assert.equal(p.form.dispatchEvent(new Event('submit', { cancelable: true })), true);
  p.element.disconnectedCallback();
});
