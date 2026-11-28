import { $ } from "bun";

const pack = async (outfile: string): Promise<void> => {
	if (!Bun.which("upx")) {
		if (process.env.CI) {
			throw new Error(`upx is required to compress ${outfile}`);
		}
		console.warn(`upx not found on PATH; leaving ${outfile} uncompressed`);
		return;
	}
	await $`upx --best ${outfile}`;
};

const buildAll = async (): Promise<void> => {
	for (const t of ["x86_64-unknown-linux-gnu", "aarch64-unknown-linux-gnu"]) {
		const outfile = `./bin/helper-${t}`;
		await $`bun build ./entry.ts --compile --outfile ${outfile}`;
		await pack(outfile);
	}
};

const main = async () => {
	await $`mkdir -p bin`;
	await buildAll();
};

main().catch((error: unknown) => {
	console.error(error);
	process.exitCode = 1;
});
