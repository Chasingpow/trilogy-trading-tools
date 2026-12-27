/**
 * Trilogy Trading Tools — script for every page except the homepage (that one is src/home.ts).
 *
 * Each feature lives in its own module; this file only wires them up.
 * The bundle is built by scripts/build.mjs (esbuild) and inlined into each page.
 */
import { initProgressBar, initCardSpotlight, initRevealOnScroll, initLegalDialogs, initMobileNav } from './chrome';
import { initCheckout } from './checkout';
import { initAiChat } from './aichat';

initMobileNav();
initProgressBar();
initCardSpotlight();
initRevealOnScroll();
initLegalDialogs();
initCheckout();
initAiChat();
