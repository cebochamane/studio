"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chunkText = void 0;
function chunkText(input, maxChars = 800, overlap = 120) {
    const text = input.replace(/\s+/g, ' ').trim();
    if (!text)
        return [];
    const chunks = [];
    let start = 0;
    let index = 0;
    while (start < text.length) {
        const end = Math.min(start + maxChars, text.length);
        const chunk = text.slice(start, end).trim();
        if (chunk) {
            chunks.push({ index, text: chunk });
            index += 1;
        }
        if (end >= text.length)
            break;
        start = Math.max(0, end - overlap);
    }
    return chunks;
}
exports.chunkText = chunkText;
//# sourceMappingURL=chunking.js.map