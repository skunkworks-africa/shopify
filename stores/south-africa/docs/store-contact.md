# Africa store contact page

This is a shop-specific Horizon overlay. Keep it outside the shared multi-store theme sync. Apply only the three storefront files under this directory to the South African store, preserving their paths relative to this directory. Run the tests from here with `node --test scripts/store-contact.test.mjs`. Review both viewports and confirm the contact page still has the contact template assigned before publishing.

Shopify handles POST, spam protection and email delivery. A visitor can contact Sales without accepting analytics. The unchecked permission box is only for an enquiry response. The enquiry fields, source marker and topic values form the notification contract with the separate store-contact-hook package. The page sends no second copy to Azure. A native success is independent of downstream delivery and Forms persistence.

## Measurement

With Shopify analytics permission the page publishes these Shopify custom events and corresponding bubbling browser events. Only the fixed surface and schema version are passed.

| Event | Meaning |
| --- | --- |
| skunkworks:contact_view | Page is available while analytics is permitted |
| skunkworks:contact_start | First permitted input |
| skunkworks:contact_submit | Valid submit attempt, before possible spam challenge |
| skunkworks:contact_success | Shopify success markup after a recent same-tab attempt |
| skunkworks:contact_error | Shopify error markup after a recent same-tab attempt |
| skunkworks:contact_email | Sales email link selected |
| skunkworks:contact_phone | Telephone link selected |
| skunkworks:contact_whatsapp | WhatsApp link selected |

The result marker is a consent-gated session storage timestamp with a 15-minute window. A missing marker or blocked storage suppresses the result. Link clicks represent intent only. Use a verified Forms receipt for operational counts. No GA4 conversion, ad audience or third-party tracker is created. If an approved customer pixel subscribes later, use one event destination per metric and exclude page URLs, query strings and free text.

## Rollback

Restore the previous contact JSON template from the shop-specific release snapshot. Remove the two unused contact files only after checking references. The header, menus and global stylesheet are independent.
