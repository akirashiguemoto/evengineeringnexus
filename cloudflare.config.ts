import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig({
	worker: {
		name: "evengineeringnexus",
		compatibilityDate: "2026-12-01",
		entrypoint: "./src/worker.js",
		// The short domain redirects to www (see src/lib/canonical.js).
		domains: ["www.evengineeringnexus.com", "evengineeringnexus.com"],
		env: {
			DB: bindings.d1({ name: "evengineeringnexus" }),
			// Password for /admin. Locally it comes from .dev.vars.
			ADMIN_PASSWORD: bindings.secret(),
		},
		// Checks Substack for new issues every hour.
		triggers: [triggers.scheduled({ schedule: "17 * * * *" })],
		// Keep run logs and CPU time visible in the dashboard.
		observability: { enabled: true },
	},
});
