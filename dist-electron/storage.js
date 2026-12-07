"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadStoredData = loadStoredData;
exports.saveStoredData = saveStoredData;
const electron_1 = require("electron");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
function getStoragePath() {
    const userDataDir = electron_1.app.getPath('userData');
    return path_1.default.join(userDataDir, 'nova-desktop-data.json');
}
function loadStoredData() {
    try {
        const filePath = getStoragePath();
        if (fs_1.default.existsSync(filePath)) {
            const content = fs_1.default.readFileSync(filePath, 'utf-8');
            return JSON.parse(content);
        }
    }
    catch (err) {
        console.error('Failed to read desktop data file', err);
    }
    return {
        version: 1,
        settings: {
            alwaysOnTop: true,
            launchOnStartup: false,
            currentMode: 'normal',
            characterVisible: true,
            characterPosition: { x: 0, y: 0 },
            characterScale: 1.0,
            language: 'fa',
        },
        reminders: [],
        history: [],
    };
}
function saveStoredData(data) {
    try {
        const filePath = getStoragePath();
        const tempPath = `${filePath}.tmp`;
        fs_1.default.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
        fs_1.default.renameSync(tempPath, filePath);
        return true;
    }
    catch (err) {
        console.error('Failed to save desktop data file', err);
        return false;
    }
}
