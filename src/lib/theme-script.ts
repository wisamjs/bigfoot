// The mode's inline script (BIG-251), here rather than in features/shell/theme.ts so the Content
// Security Policy (content-security-policy.ts) can allow it by its hash (BIG-19).

/** Where the job seeker's chosen mode is kept in localStorage. */
export const THEME_KEY = "theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Runs in <head> before the first paint, so a page never flashes the other mode: the saved mode,
 * else the system's, which it keeps following while nothing is saved. The same rules as above, as
 * a string, since it runs before any bundle loads. src/lib/content-security-policy.ts allows it by
 * its hash, so any change here changes the hash with it.
 */
export const THEME_SCRIPT = `(function () {
  var query = matchMedia(${JSON.stringify(DARK_QUERY)});
  function saved() {
    try {
      var value = localStorage.getItem(${JSON.stringify(THEME_KEY)});
      return value === "light" || value === "dark" ? value : null;
    } catch (error) {
      return null;
    }
  }
  function apply() {
    document.documentElement.dataset.theme = saved() || (query.matches ? "dark" : "light");
  }
  apply();
  query.addEventListener("change", function () {
    if (!saved()) apply();
  });
})();`;
