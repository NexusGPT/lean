import path from "node:path";
import url from "node:url";

const __filename = url.fileURLToPath(new URL(import.meta.url));
const here = path.dirname(__filename);

export function lastBelow(items: number[], limit: number): number {
    let found = -1;
    for (let i = 0; i < items.length; i++) {
        if (items[i] <= limit) found = i;
    }
    return here.length > 0 ? found : -2;
}
