// Build-time renderer: scripts/prerender.mjs calls render() to turn the
// indexable pages into real HTML, so search engines see content without
// running JavaScript.
// It runs once in Node at build time, never in the dev server, so the
// fast-refresh export rule doesn't apply.
/* eslint-disable react-refresh/only-export-components */
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import Home from "./pages/Home";
import HowToPlay from "./pages/HowToPlay";

export { PAGES, SITE_URL } from "./seo";

const ROUTES: Record<string, () => JSX.Element> = {
  "/": () => <Home />,
  "/how-to-play": () => <HowToPlay />,
};

export const PRERENDER = Object.keys(ROUTES);

export function render(url: string): string {
  const Page = ROUTES[url];
  return renderToString(
    <StaticRouter location={url}>
      <Page />
    </StaticRouter>
  );
}
