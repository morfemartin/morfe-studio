/*
 * Arrive Aruba — static storefront runtime.
 *
 * GitHub Pages only serves files, so the parts of the Shopify theme that talk to the
 * Shopify server (Ajax cart, predictive search, search results) are answered here, in
 * the browser. The theme's own theme.js runs unchanged: this file intercepts the same
 * endpoints it calls (/cart/add.js, /cart/change.js, /search/suggest) and replies with
 * the markup the theme's sections would have returned.
 *
 * The bag is kept in localStorage. "Check out" hands the bag to the real Shopify store
 * through a cart permalink (https://<store>/cart/<variant>:<qty>,...).
 */
(function () {
  'use strict';

  var DATA = {"base":"/arrivearuba-3d","store":"https://www.arrivearuba.com","locale":{"cart":{"title":"Your bag","open":"Open cart","empty":"Your bag is waiting.","continue_shopping":"Explore the collection","quantity":"Quantity for {{ product }}","remove":"Remove","subtotal":"Subtotal","view_cart":"View bag","checkout":"Checkout","note":"Taxes and shipping calculated at checkout"},"search":{"title":"Search","placeholder":"Search pieces, collections and stories","submit":"Search","results_for":"Results for “{{ terms }}”","no_results":"No results found.","result_count":"{{ count }} results"},"products":{"product":{"decrease_quantity":"Decrease quantity","increase_quantity":"Increase quantity"}}},"variants":{"50705702879280":{"product_title":"Arrive Aruba Crew Tee","handle":"arrive-aruba-crew-tee","url":"/arrivearuba-3d/products/arrive-aruba-crew-tee?variant=50705702879280","variant_title":"Orange / XS","price":5000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-mock-orange-front_0e11f854-f2ae-4e12-9a07-9bfcc1b37cb5.png?v=1794951637","image_alt":"Arrive Aruba Crew Tee"},"50705702912048":{"product_title":"Arrive Aruba Crew Tee","handle":"arrive-aruba-crew-tee","url":"/arrivearuba-3d/products/arrive-aruba-crew-tee?variant=50705702912048","variant_title":"Orange / S","price":5000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-mock-orange-front_0e11f854-f2ae-4e12-9a07-9bfcc1b37cb5.png?v=1794951637","image_alt":"Arrive Aruba Crew Tee"},"50705702944816":{"product_title":"Arrive Aruba Crew Tee","handle":"arrive-aruba-crew-tee","url":"/arrivearuba-3d/products/arrive-aruba-crew-tee?variant=50705702944816","variant_title":"Orange / M","price":5000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-mock-orange-front_0e11f854-f2ae-4e12-9a07-9bfcc1b37cb5.png?v=1794951637","image_alt":"Arrive Aruba Crew Tee"},"50705702977584":{"product_title":"Arrive Aruba Crew Tee","handle":"arrive-aruba-crew-tee","url":"/arrivearuba-3d/products/arrive-aruba-crew-tee?variant=50705702977584","variant_title":"Orange / L","price":5000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-mock-orange-front_0e11f854-f2ae-4e12-9a07-9bfcc1b37cb5.png?v=1794951637","image_alt":"Arrive Aruba Crew Tee"},"50705703010352":{"product_title":"Arrive Aruba Crew Tee","handle":"arrive-aruba-crew-tee","url":"/arrivearuba-3d/products/arrive-aruba-crew-tee?variant=50705703010352","variant_title":"Orange / XL","price":5000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-mock-orange-front_0e11f854-f2ae-4e12-9a07-9bfcc1b37cb5.png?v=1794951637","image_alt":"Arrive Aruba Crew Tee"},"50705703043120":{"product_title":"Arrive Aruba Crew Tee","handle":"arrive-aruba-crew-tee","url":"/arrivearuba-3d/products/arrive-aruba-crew-tee?variant=50705703043120","variant_title":"Orange / 2XL","price":5000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-mock-orange-front_0e11f854-f2ae-4e12-9a07-9bfcc1b37cb5.png?v=1794951637","image_alt":"Arrive Aruba Crew Tee"},"50705703075888":{"product_title":"Arrive Aruba Crew Tee","handle":"arrive-aruba-crew-tee","url":"/arrivearuba-3d/products/arrive-aruba-crew-tee?variant=50705703075888","variant_title":"Cream / XS","price":5000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623","image_alt":"Arrive Aruba Crew Tee"},"50705703108656":{"product_title":"Arrive Aruba Crew Tee","handle":"arrive-aruba-crew-tee","url":"/arrivearuba-3d/products/arrive-aruba-crew-tee?variant=50705703108656","variant_title":"Cream / S","price":5000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623","image_alt":"Arrive Aruba Crew Tee"},"50705703141424":{"product_title":"Arrive Aruba Crew Tee","handle":"arrive-aruba-crew-tee","url":"/arrivearuba-3d/products/arrive-aruba-crew-tee?variant=50705703141424","variant_title":"Cream / M","price":5000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623","image_alt":"Arrive Aruba Crew Tee"},"50705703174192":{"product_title":"Arrive Aruba Crew Tee","handle":"arrive-aruba-crew-tee","url":"/arrivearuba-3d/products/arrive-aruba-crew-tee?variant=50705703174192","variant_title":"Cream / L","price":5000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623","image_alt":"Arrive Aruba Crew Tee"},"50705703206960":{"product_title":"Arrive Aruba Crew Tee","handle":"arrive-aruba-crew-tee","url":"/arrivearuba-3d/products/arrive-aruba-crew-tee?variant=50705703206960","variant_title":"Cream / XL","price":5000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623","image_alt":"Arrive Aruba Crew Tee"},"50705703239728":{"product_title":"Arrive Aruba Crew Tee","handle":"arrive-aruba-crew-tee","url":"/arrivearuba-3d/products/arrive-aruba-crew-tee?variant=50705703239728","variant_title":"Cream / 2XL","price":5000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623","image_alt":"Arrive Aruba Crew Tee"},"50660413997104":{"product_title":"Medium Fit Full Zip Hoodie","handle":"medium-fit-full-zip-hoodie","url":"/arrivearuba-3d/products/medium-fit-full-zip-hoodie?variant=50660413997104","variant_title":"XS / Blue","price":7000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729","image_alt":"Medium Fit Full Zip Hoodie"},"50660402790448":{"product_title":"Medium Fit Full Zip Hoodie","handle":"medium-fit-full-zip-hoodie","url":"/arrivearuba-3d/products/medium-fit-full-zip-hoodie?variant=50660402790448","variant_title":"S / Blue","price":7000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729","image_alt":"Medium Fit Full Zip Hoodie"},"50660402823216":{"product_title":"Medium Fit Full Zip Hoodie","handle":"medium-fit-full-zip-hoodie","url":"/arrivearuba-3d/products/medium-fit-full-zip-hoodie?variant=50660402823216","variant_title":"M / Blue","price":7000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729","image_alt":"Medium Fit Full Zip Hoodie"},"50660402855984":{"product_title":"Medium Fit Full Zip Hoodie","handle":"medium-fit-full-zip-hoodie","url":"/arrivearuba-3d/products/medium-fit-full-zip-hoodie?variant=50660402855984","variant_title":"L / Blue","price":7000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729","image_alt":"Medium Fit Full Zip Hoodie"},"50660402888752":{"product_title":"Medium Fit Full Zip Hoodie","handle":"medium-fit-full-zip-hoodie","url":"/arrivearuba-3d/products/medium-fit-full-zip-hoodie?variant=50660402888752","variant_title":"XL / Blue","price":7000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729","image_alt":"Medium Fit Full Zip Hoodie"},"50660402921520":{"product_title":"Medium Fit Full Zip Hoodie","handle":"medium-fit-full-zip-hoodie","url":"/arrivearuba-3d/products/medium-fit-full-zip-hoodie?variant=50660402921520","variant_title":"2XL / Blue","price":7000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729","image_alt":"Medium Fit Full Zip Hoodie"},"50660385816624":{"product_title":"Short Sleeve Polo – Performance Piqué","handle":"short-sleeve-polo-polo","url":"/arrivearuba-3d/products/short-sleeve-polo-polo?variant=50660385816624","variant_title":"Blue / S","price":6000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-blue-front_5ba20f58-464d-44cc-bf22-d199672f76dd.jpg?v=1791327728","image_alt":"Short Sleeve Polo – Performance Piqué"},"50660389421104":{"product_title":"Short Sleeve Polo – Performance Piqué","handle":"short-sleeve-polo-polo","url":"/arrivearuba-3d/products/short-sleeve-polo-polo?variant=50660389421104","variant_title":"Blue / M","price":6000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-blue-front_5ba20f58-464d-44cc-bf22-d199672f76dd.jpg?v=1791327728","image_alt":"Short Sleeve Polo – Performance Piqué"},"50660389453872":{"product_title":"Short Sleeve Polo – Performance Piqué","handle":"short-sleeve-polo-polo","url":"/arrivearuba-3d/products/short-sleeve-polo-polo?variant=50660389453872","variant_title":"Blue / L","price":6000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-blue-front_5ba20f58-464d-44cc-bf22-d199672f76dd.jpg?v=1791327728","image_alt":"Short Sleeve Polo – Performance Piqué"},"50660389486640":{"product_title":"Short Sleeve Polo – Performance Piqué","handle":"short-sleeve-polo-polo","url":"/arrivearuba-3d/products/short-sleeve-polo-polo?variant=50660389486640","variant_title":"Blue / XL","price":6000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-blue-front_5ba20f58-464d-44cc-bf22-d199672f76dd.jpg?v=1791327728","image_alt":"Short Sleeve Polo – Performance Piqué"},"50660389519408":{"product_title":"Short Sleeve Polo – Performance Piqué","handle":"short-sleeve-polo-polo","url":"/arrivearuba-3d/products/short-sleeve-polo-polo?variant=50660389519408","variant_title":"Marsh Green / S","price":6000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-marsh-green-front_7c4a1c68-996c-4872-89be-7820669d881a.jpg?v=1791327728","image_alt":"Short Sleeve Polo – Performance Piqué"},"50660389552176":{"product_title":"Short Sleeve Polo – Performance Piqué","handle":"short-sleeve-polo-polo","url":"/arrivearuba-3d/products/short-sleeve-polo-polo?variant=50660389552176","variant_title":"Marsh Green / M","price":6000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-marsh-green-front_7c4a1c68-996c-4872-89be-7820669d881a.jpg?v=1791327728","image_alt":"Short Sleeve Polo – Performance Piqué"},"50660389584944":{"product_title":"Short Sleeve Polo – Performance Piqué","handle":"short-sleeve-polo-polo","url":"/arrivearuba-3d/products/short-sleeve-polo-polo?variant=50660389584944","variant_title":"Marsh Green / L","price":6000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-marsh-green-front_7c4a1c68-996c-4872-89be-7820669d881a.jpg?v=1791327728","image_alt":"Short Sleeve Polo – Performance Piqué"},"50660389617712":{"product_title":"Short Sleeve Polo – Performance Piqué","handle":"short-sleeve-polo-polo","url":"/arrivearuba-3d/products/short-sleeve-polo-polo?variant=50660389617712","variant_title":"Marsh Green / XL","price":6000,"image":"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-marsh-green-front_7c4a1c68-996c-4872-89be-7820669d881a.jpg?v=1791327728","image_alt":"Short Sleeve Polo – Performance Piqué"}},"search":[{"handle":"arrive-aruba-crew-tee","text":"arrive aruba crew tee arrive aruba  upf 50+ [object object] [object object] [object object] [object object] [object object] [object object] [object object] [object object]  made for the first warm afternoon on the island, and every one after. a regular-fit tee in soft, matte jersey that stays light in the aruba heat, finished with the arrive aruba mark on the chest and a small divi-divi tree by the hem. \n  details  \n \n regular fit: easy through the body \n soft matte jersey with a cotton-like feel \n light jersey with a little stretch \n arrive aruba mark embroidered on the left chest in warm gold thread \n divi-divi tree embroidered at the lower right hem \n self-fabric neckband and twin-needle hems for a clean finish \n \n  fabric &amp; composition  \n \n 91% polyester, 9% spandex \n single jersey knit \n \n  care  \n \n machine wash cold, inside out, with similar colors \n do not bleach \n do not use fabric softener \n tumble dry low or hang to dry \n do not iron directly on the embroidery \n do not dry clean \n ","card":"<article class=\"product-card\" style=\"--reveal-delay:0s\" data-reveal>\n  <a class=\"product-card-media\" href=\"/arrivearuba-3d/products/arrive-aruba-crew-tee\" aria-label=\"Arrive Aruba Crew Tee\">\n    \n      <img src=\"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623&amp;width=900\" srcset=\"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623&amp;width=320 320w, https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623&amp;width=480 480w, https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623&amp;width=640 640w, https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623&amp;width=900 900w\" sizes=\"(min-width: 750px) 25vw, 50vw\" alt=\"Arrive Aruba UPF 50+ performance crew neck T-shirt in Cannoli Cream, front view with embroidered logo on the left chest and divi-divi tree at the hem\" width=\"900\" height=\"900\" loading=\"lazy\">\n    \n    <div class=\"product-badges product-badges--card\"><span class=\"product-badge product-badge--upf\"><svg class=\"product-feature-icon\" viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5\"/></svg><span>UPF 50+</span></span></div>\n    \n  </a>\n  \n    <button class=\"wishlist-button\" type=\"button\" data-wishlist=\"10301655351344\" data-wishlist-title=\"Arrive Aruba Crew Tee\" data-wishlist-url=\"/arrivearuba-3d/products/arrive-aruba-crew-tee\" data-wishlist-price=\"$50.00\" data-wishlist-image=\"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623&width=240\" data-wishlist-message=\"Saved pieces updated\" aria-label=\"Save Arrive Aruba Crew Tee\" aria-pressed=\"false\">\n      <svg viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M20.8 4.7a5.4 5.4 0 0 0-7.7 0L12 5.8l-1.1-1.1a5.4 5.4 0 0 0-7.7 7.7l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.4 5.4 0 0 0 0-7.7Z\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>\n    </button>\n  \n  <div class=\"product-card-info\">\n    <div class=\"product-card-head\">\n      <h3 class=\"product-card-title\"><a href=\"/arrivearuba-3d/products/arrive-aruba-crew-tee\">Arrive Aruba Crew Tee</a></h3>\n      \n        <div class=\"product-card-swatches\" aria-hidden=\"true\">\n          \n            <span class=\"product-card-swatch\" style=\"--swatch-color:rgb(255 138 0)\" title=\"Orange\"></span>\n          \n            <span class=\"product-card-swatch\" style=\"--swatch-color:rgb(240 240 229)\" title=\"Cream\"></span>\n          \n          \n        </div>\n      \n    </div>\n    <p class=\"product-card-meta\">Regular fit · XS–2XL · Single jersey</p>\n    <div class=\"product-card-buy\">\n      <div class=\"product-card-price\"><div class=\"price\" data-price>\n  <span data-product-price>$50.00</span>\n  <span class=\"price-compare\" data-product-compare hidden>\n    \n  </span>\n</div>\n</div>\n    </div>\n  </div>\n</article>\n","predictive":"<li><a class=\"predictive-card\" href=\"/arrivearuba-3d/products/arrive-aruba-crew-tee\"><img src=\"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-upf-50-performance-tee-cannoli-cream-front_432837d5-8df4-4834-8e32-3742ca009767.png?v=1794951623&amp;width=240\" alt=\"Arrive Aruba Crew Tee\" width=\"240\" height=\"240\" loading=\"lazy\"><span><strong>Arrive Aruba Crew Tee</strong><br>$50.00</span></a></li>"},{"handle":"medium-fit-full-zip-hoodie","text":"medium fit full zip hoodie arrive aruba   [object object] [object object] [object object] [object object] [object object] [object object] [object object]   the island stays with you.  \n a full-zip hoodie in soft, heavyweight french terry, cut in a medium fit that layers easily from cool evenings to early flights home. finished with a custom engraved zip pull, matte silver hardware and a discreet embroidered arrive aruba mark on the chest. \n  details  \n \n fabric: french terry, 80% cotton, 20% polyester, 300 g/m², pre-washed \n cuffs and hem: 1x1 rib, 95% cotton, 5% elastane \n medium fit, unisex \n double-layer hood with round drawcord and custom matte silver cord ends \n ykk metal zip with custom engraved \"a\" pull \n split kangaroo pocket \n embroidered arrive aruba logo on the left chest and a small embroidered sun mark at the back neck \n nickel-free hardware \n made in turkey \n \n  care:  machine wash cold, gentle cycle, max 30 °c, with similar colors and inside out. do not bleach. do not tumble dry; line dry in shade, flat or hanging. do not wring or dry clean. do not iron directly; if needed, iron on low heat inside out, with no direct steam on the embroidery. ","card":"<article class=\"product-card\" style=\"--reveal-delay:0s\" data-reveal>\n  <a class=\"product-card-media\" href=\"/arrivearuba-3d/products/medium-fit-full-zip-hoodie\" aria-label=\"Medium Fit Full Zip Hoodie\">\n    \n      <img src=\"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729&amp;width=900\" srcset=\"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729&amp;width=320 320w, https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729&amp;width=480 480w, https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729&amp;width=640 640w, https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729&amp;width=900 900w\" sizes=\"(min-width: 750px) 25vw, 50vw\" alt=\"Arrive Aruba blue full-zip hoodie, front view with embroidered chest logo and split kangaroo pocket.\" width=\"900\" height=\"900\" loading=\"lazy\">\n    \n    \n    \n  </a>\n  \n    <button class=\"wishlist-button\" type=\"button\" data-wishlist=\"10298323861552\" data-wishlist-title=\"Medium Fit Full Zip Hoodie\" data-wishlist-url=\"/arrivearuba-3d/products/medium-fit-full-zip-hoodie\" data-wishlist-price=\"$70.00\" data-wishlist-image=\"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729&width=240\" data-wishlist-message=\"Saved pieces updated\" aria-label=\"Save Medium Fit Full Zip Hoodie\" aria-pressed=\"false\">\n      <svg viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M20.8 4.7a5.4 5.4 0 0 0-7.7 0L12 5.8l-1.1-1.1a5.4 5.4 0 0 0-7.7 7.7l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.4 5.4 0 0 0 0-7.7Z\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>\n    </button>\n  \n  <div class=\"product-card-info\">\n    <div class=\"product-card-head\">\n      <h3 class=\"product-card-title\"><a href=\"/arrivearuba-3d/products/medium-fit-full-zip-hoodie\">Medium Fit Full Zip Hoodie</a></h3>\n      \n        <div class=\"product-card-swatches\" aria-hidden=\"true\">\n          \n            <span class=\"product-card-swatch\" style=\"--swatch-color:rgb(0 91 211)\" title=\"Blue\"></span>\n          \n          \n        </div>\n      \n    </div>\n    <p class=\"product-card-meta\">Medium fit · XS–2XL · French terry</p>\n    <div class=\"product-card-buy\">\n      <div class=\"product-card-price\"><div class=\"price\" data-price>\n  <span data-product-price>$70.00</span>\n  <span class=\"price-compare\" data-product-compare hidden>\n    \n  </span>\n</div>\n</div>\n    </div>\n  </div>\n</article>\n","predictive":"<li><a class=\"predictive-card\" href=\"/arrivearuba-3d/products/medium-fit-full-zip-hoodie\"><img src=\"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-full-zip-hoodie-blue-front.jpg?v=1791327729&amp;width=240\" alt=\"Medium Fit Full Zip Hoodie\" width=\"240\" height=\"240\" loading=\"lazy\"><span><strong>Medium Fit Full Zip Hoodie</strong><br>$70.00</span></a></li>"},{"handle":"short-sleeve-polo-polo","text":"short sleeve polo – performance piqué arrive aruba  upf 50+ [object object] [object object] [object object] [object object] [object object] [object object]   effortless from the first step on the island.  \n a classic polo in performance piqué knit, made to keep its shape and move with you from the airport to the sunset. finished with custom pearlescent buttons engraved with the arrive aruba name and a discreet embroidered mark on the left chest. \n  details  \n \n fabric: 91% polyester, 9% spandex, performance piqué knit \n regular classic fit \n three-button placket with custom laser-engraved pearlescent buttons, plus one spare button included \n embroidered arrive aruba logo on the left chest and a small embroidered mark at the back neck \n closed sides, straight double-stitched hem \n made in turkey \n \n  care:  machine wash cold, gentle cycle, max 30 °c, with similar colors and inside out. do not bleach. do not tumble dry; line dry in shade, flat or hanging. do not wring or dry clean. if needed, iron on low heat inside out, with no direct steam on the embroidery. ","card":"<article class=\"product-card\" style=\"--reveal-delay:0s\" data-reveal>\n  <a class=\"product-card-media\" href=\"/arrivearuba-3d/products/short-sleeve-polo-polo\" aria-label=\"Short Sleeve Polo – Performance Piqué\">\n    \n      <img src=\"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-blue-front_5ba20f58-464d-44cc-bf22-d199672f76dd.jpg?v=1791327728&amp;width=900\" srcset=\"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-blue-front_5ba20f58-464d-44cc-bf22-d199672f76dd.jpg?v=1791327728&amp;width=320 320w, https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-blue-front_5ba20f58-464d-44cc-bf22-d199672f76dd.jpg?v=1791327728&amp;width=480 480w, https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-blue-front_5ba20f58-464d-44cc-bf22-d199672f76dd.jpg?v=1791327728&amp;width=640 640w, https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-blue-front_5ba20f58-464d-44cc-bf22-d199672f76dd.jpg?v=1791327728&amp;width=900 900w\" sizes=\"(min-width: 750px) 25vw, 50vw\" alt=\"\" width=\"900\" height=\"900\" loading=\"lazy\">\n    \n    <div class=\"product-badges product-badges--card\"><span class=\"product-badge product-badge--upf\"><svg class=\"product-feature-icon\" viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5\"/></svg><span>UPF 50+</span></span></div>\n    \n  </a>\n  \n    <button class=\"wishlist-button\" type=\"button\" data-wishlist=\"10298317602864\" data-wishlist-title=\"Short Sleeve Polo – Performance Piqué\" data-wishlist-url=\"/arrivearuba-3d/products/short-sleeve-polo-polo\" data-wishlist-price=\"$60.00\" data-wishlist-image=\"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-blue-front_5ba20f58-464d-44cc-bf22-d199672f76dd.jpg?v=1791327728&width=240\" data-wishlist-message=\"Saved pieces updated\" aria-label=\"Save Short Sleeve Polo – Performance Piqué\" aria-pressed=\"false\">\n      <svg viewBox=\"0 0 24 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M20.8 4.7a5.4 5.4 0 0 0-7.7 0L12 5.8l-1.1-1.1a5.4 5.4 0 0 0-7.7 7.7l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.4 5.4 0 0 0 0-7.7Z\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>\n    </button>\n  \n  <div class=\"product-card-info\">\n    <div class=\"product-card-head\">\n      <h3 class=\"product-card-title\"><a href=\"/arrivearuba-3d/products/short-sleeve-polo-polo\">Short Sleeve Polo – Performance Piqué</a></h3>\n      \n        <div class=\"product-card-swatches\" aria-hidden=\"true\">\n          \n            <span class=\"product-card-swatch\" style=\"--swatch-color:rgb(0 91 211)\" title=\"Blue\"></span>\n          \n            <span class=\"product-card-swatch\" style=\"--swatch-color:rgb(146 175 136)\" title=\"Marsh Green\"></span>\n          \n          \n        </div>\n      \n    </div>\n    <p class=\"product-card-meta\">Regular fit · S–XL · Performance piqué</p>\n    <div class=\"product-card-buy\">\n      <div class=\"product-card-price\"><div class=\"price\" data-price>\n  <span data-product-price>$60.00</span>\n  <span class=\"price-compare\" data-product-compare hidden>\n    \n  </span>\n</div>\n</div>\n    </div>\n  </div>\n</article>\n","predictive":"<li><a class=\"predictive-card\" href=\"/arrivearuba-3d/products/short-sleeve-polo-polo\"><img src=\"https://cdn.shopify.com/s/files/1/0698/7733/4064/files/arrive-aruba-performance-pique-polo-blue-front_5ba20f58-464d-44cc-bf22-d199672f76dd.jpg?v=1791327728&amp;width=240\" alt=\"Short Sleeve Polo – Performance Piqué\" width=\"240\" height=\"240\" loading=\"lazy\"><span><strong>Short Sleeve Polo – Performance Piqué</strong><br>$60.00</span></a></li>"}]};
  var STORAGE_KEY = 'arrive-static-cart';
  var nativeFetch = window.fetch.bind(window);

  // ------------------------------------------------------------ helpers
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };
  var money = function (cents) {
    return '$' + (Number(cents || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  var t = function (path, vars) {
    var value = path.split('.').reduce(function (node, key) { return node == null ? node : node[key]; }, DATA.locale);
    if (value && typeof value === 'object') value = vars && vars.count === 1 ? (value.one || value.other) : (value.other || value.one);
    if (value == null) return path;
    return String(value).replace(/\{\{\s*(\w+)\s*\}\}/g, function (_, k) { return vars && vars[k] != null ? vars[k] : ''; });
  };
  var imageUrl = function (src, width) { return src ? src + (src.indexOf('?') > -1 ? '&' : '?') + 'width=' + width : ''; };

  // ------------------------------------------------------------ cart state
  var readCart = function () {
    try {
      var lines = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(lines) ? lines.filter(function (l) { return DATA.variants[l.id] && l.quantity > 0; }) : [];
    } catch (e) { return []; }
  };
  var saveCart = function (lines) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines)); } catch (e) { /* private mode */ }
  };
  var cartState = function () {
    var lines = readCart();
    var items = lines.map(function (line, i) {
      var v = DATA.variants[line.id];
      return { line: i + 1, id: line.id, quantity: line.quantity, variant: v, final_line_price: v.price * line.quantity };
    });
    return {
      items: items,
      item_count: items.reduce(function (n, i) { return n + i.quantity; }, 0),
      total_price: items.reduce(function (n, i) { return n + i.final_line_price; }, 0),
    };
  };

  // ------------------------------------------------------------ markup (mirrors the theme sections)
  var closeIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19" stroke="currentColor" stroke-width="1.5"/></svg>';
  var lineMedia = function (item, width) {
    if (!item.variant.image) return '<span class="cart-line-media product-placeholder"></span>';
    return '<img class="cart-line-media" src="' + esc(imageUrl(item.variant.image, width)) + '" alt="' + esc(item.variant.image_alt) + '" loading="lazy" width="' + width + '" height="' + width + '">';
  };

  var drawerHtml = function (sectionId, cart) {
    var body;
    if (!cart.items.length) {
      body = '<div class="cart-empty"><div><p class="serif-heading">' + esc(t('cart.empty')) + '</p><a class="button button--primary" href="' + DATA.base + '/collections/all">' + esc(t('cart.continue_shopping')) + '</a></div></div>';
    } else {
      body = '<div class="cart-lines">' + cart.items.map(function (item) {
        return '<article class="cart-line">' + lineMedia(item, 240) + '<div><a class="cart-line-title" href="' + esc(item.variant.url) + '">' + esc(item.variant.product_title) + '</a>'
          + '<p class="cart-line-meta">' + esc(item.variant.variant_title) + '</p><p>' + money(item.final_line_price) + '</p>'
          + '<div class="cart-line-actions"><div class="quantity quantity--compact"><button type="button" data-quantity-change="-1" aria-label="' + esc(t('products.product.decrease_quantity')) + '">&minus;</button>'
          + '<input type="number" min="0" value="' + item.quantity + '" data-cart-line-input data-line="' + item.line + '" aria-label="' + esc(t('cart.quantity', { product: item.variant.product_title })) + '">'
          + '<button type="button" data-quantity-change="1" aria-label="' + esc(t('products.product.increase_quantity')) + '">+</button></div>'
          + '<button class="link-button" type="button" data-cart-remove data-line="' + item.line + '">' + esc(t('cart.remove')) + '</button></div></div></article>';
      }).join('') + '</div>'
        + '<footer class="cart-drawer-footer"><div class="cart-subtotal"><span>' + esc(t('cart.subtotal')) + '</span><strong>' + money(cart.total_price) + ' USD</strong></div>'
        + '<form action="' + DATA.base + '/cart" method="post"><button class="button button--primary" type="submit" name="checkout">' + esc(t('cart.checkout')) + '</button></form>'
        + '<a class="button" href="' + DATA.base + '/cart">' + esc(t('cart.view_cart')) + '</a></footer>';
    }
    return '<div id="shopify-section-' + esc(sectionId) + '" class="shopify-section">'
      + '<div class="cart-drawer" data-drawer="cart" data-section-id="' + esc(sectionId) + '" aria-hidden="true">'
      + '<button class="drawer-scrim" type="button" data-close-drawer aria-label="Close"></button>'
      + '<div class="cart-drawer-panel" role="dialog" aria-modal="true" aria-label="' + esc(t('cart.title')) + '">'
      + '<header class="cart-drawer-header"><h2>' + esc(t('cart.title')) + '</h2><button class="icon-button" type="button" data-close-drawer aria-label="Close">' + closeIcon + '</button></header>'
      + body + '</div></div></div>';
  };

  var cartPageHtml = function (sectionId, cart) {
    var body;
    if (!cart.items.length) {
      body = '<div class="empty-state"><p class="serif-heading">' + esc(t('cart.empty')) + '</p><a class="button button--primary" href="' + DATA.base + '/collections/all">' + esc(t('cart.continue_shopping')) + '</a></div>';
    } else {
      body = '<div class="cart-page-lines">' + cart.items.map(function (item) {
        return '<article class="cart-line">' + lineMedia(item, 320) + '<div><a class="cart-line-title" href="' + esc(item.variant.url) + '">' + esc(item.variant.product_title) + '</a>'
          + '<p class="cart-line-meta">' + esc(item.variant.variant_title) + '</p><p>' + money(item.final_line_price) + '</p>'
          + '<label class="sr-only" for="CartQuantity-' + item.line + '">' + esc(t('cart.quantity', { product: item.variant.product_title })) + '</label>'
          + '<input id="CartQuantity-' + item.line + '" class="field cart-quantity" type="number" min="0" value="' + item.quantity + '" data-cart-line-input data-line="' + item.line + '"></div></article>';
      }).join('') + '</div>'
        + '<div class="cart-page-footer"><p>' + esc(t('cart.subtotal')) + ' <strong>' + money(cart.total_price) + ' USD</strong></p><p class="cart-line-meta">' + esc(t('cart.note')) + '</p>'
        + '<form action="' + DATA.base + '/cart" method="post"><button class="button button--primary" type="submit" name="checkout">' + esc(t('cart.checkout')) + '</button></form></div>';
    }
    return '<div id="shopify-section-' + esc(sectionId) + '" class="shopify-section"><section class="main-cart section-space" data-section-id="' + esc(sectionId) + '"><div class="page-width">'
      + '<header class="section-header"><div><p class="eyebrow">Arrive Aruba</p><h1 class="serif-heading">' + esc(t('cart.title')) + '</h1></div></header>'
      + body + '</div></section></div>';
  };

  var sectionsFor = function (requested, cart) {
    var out = {};
    var drawer = document.querySelector('[data-drawer="cart"]');
    var page = document.querySelector('.main-cart');
    String(requested || '').split(',').forEach(function (id) {
      if (!id) return;
      if (drawer && drawer.dataset.sectionId === id) out[id] = drawerHtml(id, cart);
      if (page && page.dataset.sectionId === id) out[id] = cartPageHtml(id, cart);
    });
    return out;
  };

  var updateCounts = function (cart) {
    document.querySelectorAll('.cart-link, .product-nav-cart').forEach(function (button) {
      var badge = button.querySelector('.cart-count');
      if (cart.item_count > 0) {
        if (!badge) { badge = document.createElement('span'); badge.className = 'cart-count'; button.appendChild(badge); }
        badge.textContent = cart.item_count;
      } else if (badge) {
        badge.remove();
      }
    });
  };

  var renderCartEverywhere = function () {
    var cart = cartState();
    var drawer = document.querySelector('[data-drawer="cart"]');
    var page = document.querySelector('.main-cart');
    var ids = [drawer && drawer.dataset.sectionId, page && page.dataset.sectionId].filter(Boolean).join(',');
    var html = sectionsFor(ids, cart);
    Object.keys(html).forEach(function (id) {
      var current = document.getElementById('shopify-section-' + id);
      if (!current) return;
      var next = new DOMParser().parseFromString(html[id], 'text/html').getElementById('shopify-section-' + id);
      if (next) current.replaceWith(next);
    });
    updateCounts(cart);
  };

  var jsonResponse = function (body, status) {
    return new Response(JSON.stringify(body), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
  };

  // ------------------------------------------------------------ cart endpoints
  var addToCart = function (form) {
    var id = Number(form.get('id'));
    var quantity = Math.max(1, Number(form.get('quantity') || 1));
    if (!DATA.variants[id]) return jsonResponse({ status: 422, message: 'Cart Error', description: 'This piece is not available.' }, 422);
    var lines = readCart();
    var existing = lines.filter(function (l) { return l.id === id; })[0];
    if (existing) existing.quantity += quantity; else lines.push({ id: id, quantity: quantity });
    saveCart(lines);
    var cart = cartState();
    window.setTimeout(function () { updateCounts(cart); }, 0);
    var v = DATA.variants[id];
    return jsonResponse({ id: id, quantity: quantity, title: v.product_title, variant_title: v.variant_title, price: v.price, url: v.url, sections: sectionsFor(form.get('sections'), cart) });
  };

  var changeCart = function (payload) {
    var lines = readCart();
    var index = Number(payload.line) - 1;
    if (lines[index]) {
      if (Number(payload.quantity) <= 0) lines.splice(index, 1);
      else lines[index].quantity = Number(payload.quantity);
    }
    saveCart(lines);
    var cart = cartState();
    window.setTimeout(function () { updateCounts(cart); }, 0);
    return jsonResponse({ item_count: cart.item_count, total_price: cart.total_price, sections: sectionsFor(payload.sections, cart) });
  };

  // ------------------------------------------------------------ search
  var matches = function (query) {
    var words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return DATA.search.filter(function (entry) { return words.every(function (w) { return entry.text.indexOf(w) > -1; }); });
  };

  var predictive = function (query) {
    var found = matches(query).slice(0, 4);
    var inner = found.length
      ? '<ul class="predictive-list" role="listbox">' + found.map(function (e) { return e.predictive; }).join('') + '</ul>'
      : '<p>' + esc(t('search.no_results')) + '</p>';
    return new Response('<div id="shopify-section-predictive-search" class="shopify-section">' + inner + '</div>', { headers: { 'Content-Type': 'text/html' } });
  };

  var renderSearchPage = function () {
    var section = document.querySelector('.main-search');
    if (!section) return;
    var query = new URLSearchParams(window.location.search).get('q');
    if (!query) return;
    var found = matches(query);
    var heading = section.querySelector('h1');
    if (heading) heading.textContent = t('search.results_for', { terms: query });
    var input = section.querySelector('input[name="q"]');
    if (input) input.value = query;
    var wrap = document.createElement('div');
    wrap.innerHTML = '<p>' + esc(t('search.result_count', { count: found.length })) + '</p>'
      + (found.length
        ? '<div class="product-grid search-grid">' + found.map(function (e) { return e.card; }).join('') + '</div>'
        : '<div class="empty-state"><p>' + esc(t('search.no_results')) + '</p></div>');
    section.querySelector('.page-width').append.apply(section.querySelector('.page-width'), Array.prototype.slice.call(wrap.childNodes));
  };

  // ------------------------------------------------------------ fetch bridge
  window.fetch = function (input, init) {
    var requestUrl = typeof input === 'string' ? input : (input && input.url) || '';
    var target;
    try { target = new URL(requestUrl, window.location.href); } catch (e) { return nativeFetch(input, init); }
    if (target.origin === window.location.origin && target.pathname.indexOf(DATA.base + '/') === 0) {
      var route = target.pathname.slice(DATA.base.length);
      if (route === '/cart/add.js' || route === '/cart/add') {
        var body = init && init.body;
        var form = body instanceof FormData ? body : new FormData();
        if (!(body instanceof FormData) && typeof body === 'string') {
          try { var parsed = JSON.parse(body); Object.keys(parsed).forEach(function (k) { form.append(k, parsed[k]); }); } catch (e) { /* ignore */ }
        }
        return Promise.resolve(addToCart(form));
      }
      if (route === '/cart/change.js' || route === '/cart/change') {
        var payload = {};
        try { payload = JSON.parse(init && init.body || '{}'); } catch (e) { /* ignore */ }
        return Promise.resolve(changeCart(payload));
      }
      if (route === '/cart.js') {
        var cart = cartState();
        return Promise.resolve(jsonResponse({ item_count: cart.item_count, total_price: cart.total_price, items: cart.items }));
      }
      if (route === '/search/suggest' || route === '/search/suggest.json') {
        return Promise.resolve(predictive(target.searchParams.get('q')));
      }
      if (route.indexOf('/recommendations/products') === 0) {
        return Promise.resolve(new Response('', { headers: { 'Content-Type': 'text/html' } }));
      }
    }
    return nativeFetch(input, init);
  };

  // ------------------------------------------------------------ checkout hand-off + no-JS fallbacks
  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    var action = form.getAttribute('action') || '';
    if (action === DATA.base + '/cart' && event.submitter && event.submitter.name === 'checkout') {
      event.preventDefault();
      var lines = readCart();
      if (!lines.length) return;
      window.location.href = DATA.store + '/cart/' + lines.map(function (l) { return l.id + ':' + l.quantity; }).join(',');
      return;
    }
    if (action === DATA.base + '/cart/add' && !event.defaultPrevented) {
      event.preventDefault();
      addToCart(new FormData(form));
      window.location.href = DATA.base + '/cart';
    }
  });

  document.addEventListener('DOMContentLoaded', function () {
    renderCartEverywhere();
    renderSearchPage();
  });
})();
