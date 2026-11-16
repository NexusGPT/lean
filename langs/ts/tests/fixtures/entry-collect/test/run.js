// a script that opens the page in a browser; lean never runs it
export const page = process.argv.find((a) => a.startsWith('--testPage='));
