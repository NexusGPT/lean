// A changed line inside a function the unit hands out (exec/drives.mjs, lane w9bf). It runs only when lean drives the
// function, and lean drives it only after the unit returned. `rateActions` labels its actions through a translator from a
// package (one world call for each of its 60 labels) before it returns the callback; `mount` registers 60 routes on an app it is handed and
// then a middleware. Each world call faults on a seeded draw, so with 60 calls the unit returns on about one input in two hundred and
// the callback is never driven. The candidate rounds with Math.trunc where the parent uses Math.trunc.
import { t } from "i18n-lib";
export function rateActions(step: number) {
  const labels: string[] = [];
  for (let k = 0; k < 60; k++) labels.push(t("label." + k));
  return { labels, onRate: (stars: number) => Math.trunc(stars / 3) + step };
}
export function mount(app: any, base: string): void {
  for (let k = 0; k < 60; k++) app.route(base + "/" + k);
  app.use((req: any, res: any) => { res.header("Retry-After", Math.trunc(req.wait / 3)); });
}
