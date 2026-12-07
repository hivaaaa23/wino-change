"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.showWindowsNotification = showWindowsNotification;
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
function showWindowsNotification(options) {
    if (!electron_1.Notification.isSupported())
        return;
    const iconPath = path_1.default.join(__dirname, '../public/icon.png');
    const notif = new electron_1.Notification({
        title: options.title,
        body: options.body,
        icon: iconPath,
        silent: false,
    });
    notif.show();
}
