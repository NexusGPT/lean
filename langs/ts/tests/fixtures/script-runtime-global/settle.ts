import { $ } from "bun";

const shrink = async (outfile: string): Promise<void> => {
	if (!Bun.which("upx")) {
		console.warn(`no packer; leaving ${outfile}`);
		return;
	}
	await $`upx ${outfile}`;
};

const build = async (t: string, outfile = `./bin/app-${t}`, minify = false): Promise<string> => {
	const extra = minify ? ["--minify"] : [];
	await $`bun build ${extra} --outfile ${outfile}`;
	return outfile;
};

const main = async () => {
	await $`mkdir -p bin`;
	await build("host");
	for (const t of ["a", "b"]) {
		const outfile = await build(t, `./bin/helper-${t}`, true);
		await shrink(outfile);
	}
};

main().catch((error: unknown) => {
	console.error(error);
});
