/**
 * For tests only (jsdom): what the browser does with colors.css, done by hand - the roles' Light
 * values set on <html>, and a Light device - so code that reads the live roles
 * (`stripeRoleColours`, `useColorScheme`) runs under Vitest as it does in a page. The values are
 * resolved from the packaged colors.css itself, so a palette change needs no test change.
 *
 * Call `installLightRoles()` from an app's test setup (beforeEach). Node only: it reads the file.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

let resolved: Map<string, string> | null = null;

function lightRoles(): Map<string, string> {
  if (resolved) return resolved;
  // by the package's own name, from the project running the tests (jsdom's import.meta.url is
  // not a file URL); inside this repo the name resolves to itself
  const require = createRequire(join(process.cwd(), "package.json"));
  const css = readFileSync(require.resolve("@minty/shared/colors.css"), "utf8");
  const light = css.slice(0, css.search(/:root\[data-theme="dark"\]/));
  const vars = new Map(
    [...light.matchAll(/^\s*(--[a-z0-9-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]),
  );
  const resolve = (value: string): string => {
    const ref = /^var\((--[a-z0-9-]+)\)$/.exec(value);
    return ref && vars.has(ref[1]) ? resolve(vars.get(ref[1]) as string) : value;
  };
  resolved = new Map(
    [...vars]
      .filter(([name]) => name.startsWith("--color-"))
      .map(([name, value]) => [name, resolve(value)]),
  );
  return resolved;
}

/** Light roles on <html>, and a `matchMedia` that answers Light (jsdom has none). */
export function installLightRoles(): void {
  for (const [name, value] of lightRoles()) document.documentElement.style.setProperty(name, value);
  if (typeof window.matchMedia !== "function") {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  }
}
