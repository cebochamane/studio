"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("vitest/config");
const node_path_1 = __importDefault(require("node:path"));
exports.default = (0, config_1.defineConfig)({
    test: {
        environment: 'node',
        include: ['tests/**/*.test.ts'],
        exclude: ['tests/integration.test.ts'],
        globals: true
    },
    resolve: {
        alias: {
            '@shared': node_path_1.default.resolve(__dirname, 'src/shared')
        }
    }
});
//# sourceMappingURL=vitest.config.js.map