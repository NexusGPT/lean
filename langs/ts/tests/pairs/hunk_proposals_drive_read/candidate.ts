// lane hs-proposal-reach (design/hs-proposal-reach.md): a conversion inside a function the unit hands out, on its parameter's member
export interface Asset { id: string; rating: number | null }
export interface ActionItem { title: string; onAction: (ctx: { event?: Event }) => number | null | string }
// the rating a key press asks for: none on zero, the description on a key that is no number
const rate = (asset: Asset, rating: number) => (Number.isNaN(rating) ? 'describe' : rating === 0 ? null : rating);
// the actions of an asset: rating it from the key pressed
export function assetActions(asset: Asset): ActionItem[] {
  const Rate: ActionItem = {
    title: 'rate',
    onAction: ({ event }) => rate(asset, event instanceof KeyboardEvent ? parseFloat(event.key) : NaN),
  };
  return [Rate];
}
