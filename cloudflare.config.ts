import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig({
	worker: {
		name: "evengineeringnexus",
		compatibilityDate: "2026-12-01",
		entrypoint: "./src/worker.js",
		env: {
			DB: bindings.d1({ name: "evengineeringnexus" }),
		},
		// Checks Substack for new issues every hour.
		triggers: [triggers.scheduled({ schedule: "17 * * * *" })],
	},
});
