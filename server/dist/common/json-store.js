"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.JsonStore = void 0;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
class JsonStore {
    constructor(relPath, defaults) {
        this.defaults = defaults;
        this.file = (0, node_path_1.join)(process.cwd(), relPath);
        if (!(0, node_fs_1.existsSync)(this.file)) {
            (0, node_fs_1.mkdirSync)((0, node_path_1.dirname)(this.file), { recursive: true });
            (0, node_fs_1.writeFileSync)(this.file, JSON.stringify(defaults(), null, 2), 'utf-8');
        }
    }
    read() {
        try {
            const parsed = JSON.parse((0, node_fs_1.readFileSync)(this.file, 'utf-8'));
            if (Array.isArray(parsed))
                return parsed;
            return { ...this.defaults(), ...parsed };
        }
        catch {
            return this.defaults();
        }
    }
    write(data) {
        (0, node_fs_1.writeFileSync)(this.file, JSON.stringify(data, null, 2), 'utf-8');
    }
}
exports.JsonStore = JsonStore;
//# sourceMappingURL=json-store.js.map