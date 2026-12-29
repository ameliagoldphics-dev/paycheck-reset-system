/*
 * Cloudflare Worker entry for the hosted copy of Paycheck Reset System.
 * It serves the plain static files from ./public and nothing else.
 */
export default {
  fetch(request, env) {
    return env.ASSETS.fetch(request);
  }
};
