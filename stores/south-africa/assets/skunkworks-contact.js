// Native Shopify handles submission, CAPTCHA and delivery even when this asset is blocked.
(() => {
  const tag = 'swa-store-contact';
  if (customElements.get(tag)) return;
  const pendingKey = 'swa:contact:attempt-v1';
  function allowed() {
    try {
      return window.Shopify?.customerPrivacy?.analyticsProcessingAllowed?.() === true
        && !window.Shopify.designMode;
    } catch { return false; }
  }

  class StoreContact extends HTMLElement {
    connectedCallback() {
      if (this.listeners) return;
      this.listeners = new AbortController();
      const { signal } = this.listeners;
      const form = this.querySelector('form');
      if (!form) return;
      let started = false;
      let attempted = false;
      let viewed = false;
      const success = !!this.querySelector('[data-contact-success]');
      const error = !!this.querySelector('[data-contact-error]');
      const publish = (action) => {
        if (!allowed()) return;
        const event = 'skunkworks:contact_' + action;
        const detail = { surface: 'store_contact', version: 1 };
        try {
          this.dispatchEvent(new CustomEvent(event, { bubbles: true, detail: { ...detail } }));
          Promise.resolve(window.Shopify.analytics?.publish?.(event, detail)).catch(() => {});
        } catch { /* Analytics must never interrupt contact. */ }
      };
      const ready = () => {
        if (signal.aborted || viewed || !allowed()) return;
        viewed = true;
        publish('view');
        if (!success && !error) return;
        // A thank-you URL alone isn't a conversion. Consume the tab-local marker once.
        try {
          const time = Number(sessionStorage.getItem(pendingKey));
          sessionStorage.removeItem(pendingKey);
          const age = Date.now() - time;
          if (time && age >= 0 && age < 900000) publish(success ? 'success' : 'error');
        } catch { /* Blocked storage means no result event. */ }
      };
      document.addEventListener('visitorConsentCollected', () => {
        if (!allowed()) {
          try { sessionStorage.removeItem(pendingKey); } catch {}
          return;
        }
        ready();
      }, { signal });
      const init = () => {
        if (signal.aborted) return;
        if (window.Shopify?.customerPrivacy) return ready();
        try {
          window.Shopify?.loadFeatures?.([{ name: 'consent-tracking-api', version: '0.1' }],
            (failure) => { if (!failure) ready(); });
        } catch {}
      };
      if (document.readyState === 'complete') init();
      else {
        ready();
        window.addEventListener('load', init, { once: true, signal });
      }
      this.addEventListener('click', (e) => {
        const channel = e.target.closest('[data-contact-channel]')?.dataset.contactChannel;
        if (['email', 'phone', 'whatsapp'].includes(channel)) publish(channel);
      }, { signal });
      form.addEventListener('input', () => {
        if (!started && allowed()) {
          started = true;
          publish('start');
        }
      }, { signal });
      form.addEventListener('submit', () => {
        if (attempted || !allowed() || !form.checkValidity()) return;
        attempted = true;
        try { sessionStorage.setItem(pendingKey, String(Date.now())); } catch {}
        publish('submit');
      }, { signal });
      window.addEventListener('pageshow', (event) => {
        if (event.persisted) attempted = false;
      }, { signal });
    }

    disconnectedCallback() {
      this.listeners?.abort();
      this.listeners = null;
    }
  }
  customElements.define(tag, StoreContact);
})();
