import { defineConfig } from "vitest/config";

// Test files share one database.
export default defineConfig({ test: { fileParallelism: false } });
