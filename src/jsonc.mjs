const COMMENT = /"(?:[^"\\]|\\.)*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g;
const TRAILING_COMMA = /"(?:[^"\\]|\\.)*"|,(?=\s*[}\]])/g;

// Gemini CLI and Antigravity accept comments, trailing commas and a byte order mark
// in their settings. A file that is still not valid JSON gives null, never a guess.
export function parseJsonc(text) {
  const plain = String(text)
    .replace(/^\uFEFF/, '')
    .replace(COMMENT, (part) => (part[0] === '"' ? part : ' '))
    .replace(TRAILING_COMMA, (part) => (part === ',' ? '' : part));
  try { return JSON.parse(plain); } catch { return null; }
}
