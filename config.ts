/**
 * User configuration loader for pi-activity-view.
 *
 * Reads `~/.pi/agent/activity-view.json` (or `$PI_ACTIVITY_CONFIG` / `$PI_CODING_AGENT_DIR/activity-view.json`).
 * Hot-reloads whenever the config file mtime changes so edits apply without `/reload`.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export interface ActivityViewConfig {
	grouping: {
		/** Auto-open a tool group and display concise error lines when a call fails. */
		autoExpandOnError: boolean;
		/** Additional read-only tool names counted under "读" instead of "其他". */
		extraReadTools: string[];
		/** Additional regex source strings recognized as verification/check commands. */
		extraCheckPatterns: string[];
	};
}

export const DEFAULT_CONFIG: ActivityViewConfig = {
	grouping: {
		autoExpandOnError: true,
		extraReadTools: [],
		extraCheckPatterns: [],
	},
};

export function getConfigPath(): string {
	if (process.env.PI_ACTIVITY_CONFIG) return process.env.PI_ACTIVITY_CONFIG;
	const agentDir = process.env.PI_CODING_AGENT_DIR || join(homedir(), ".pi", "agent");
	return join(agentDir, "activity-view.json");
}

function asBool(v: unknown, fallback: boolean): boolean {
	return typeof v === "boolean" ? v : fallback;
}

function asStringArray(v: unknown, fallback: string[]): string[] {
	if (!Array.isArray(v)) return [...fallback];
	return v.filter((x): x is string => typeof x === "string" && x.trim().length > 0).map((x) => x.trim());
}

export function mergeConfig(raw: unknown): ActivityViewConfig {
	const root = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
	const grp = root.grouping && typeof root.grouping === "object" ? (root.grouping as Record<string, unknown>) : {};

	return {
		grouping: {
			autoExpandOnError: asBool(grp.autoExpandOnError, DEFAULT_CONFIG.grouping.autoExpandOnError),
			extraReadTools: asStringArray(grp.extraReadTools, DEFAULT_CONFIG.grouping.extraReadTools),
			extraCheckPatterns: asStringArray(grp.extraCheckPatterns, DEFAULT_CONFIG.grouping.extraCheckPatterns),
		},
	};
}

let cachedPath = "";
let cachedMtime = -1;
let cachedConfig: ActivityViewConfig = mergeConfig(undefined);

export function loadConfig(): ActivityViewConfig {
	const filePath = getConfigPath();
	let mtime = -1;
	if (existsSync(filePath)) {
		try {
			mtime = statSync(filePath).mtimeMs;
		} catch {
			mtime = -1;
		}
	}
	if (filePath === cachedPath && mtime === cachedMtime) {
		return cachedConfig;
	}
	cachedPath = filePath;
	cachedMtime = mtime;
	if (mtime < 0) {
		cachedConfig = mergeConfig(undefined);
		return cachedConfig;
	}
	try {
		const parsed = JSON.parse(readFileSync(filePath, "utf8"));
		cachedConfig = mergeConfig(parsed);
	} catch {
		cachedConfig = mergeConfig(undefined);
	}
	return cachedConfig;
}
