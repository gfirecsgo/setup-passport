// Reads only what SetupPassport needs from a Codex config.toml: MCP server names and
// their command. Values such as args, env, url and headers are skipped, never returned.
// On anything it does not understand it stops, and keeps only what it had already read.

const BARE_KEY = /[A-Za-z0-9_-]+/y;
const SCALAR = /[^\s,\]}#]+/y;

class Reader {
  constructor(text) {
    this.text = text;
    this.at = 0;
  }

  get char() { return this.text[this.at]; }

  fail() { throw new Error('unsupported TOML'); }

  expect(char) {
    if (this.char !== char) this.fail();
    this.at += 1;
  }

  match(pattern) {
    pattern.lastIndex = this.at;
    const found = pattern.exec(this.text)?.[0];
    if (!found) this.fail();
    this.at += found.length;
    return found;
  }

  skipSpaces() {
    while (this.char === ' ' || this.char === '\t') this.at += 1;
  }

  // Spaces, line breaks and comments.
  skipBlank() {
    while (this.at < this.text.length) {
      if (/\s/.test(this.char)) this.at += 1;
      else if (this.char === '#') this.skipComment();
      else return;
    }
  }

  skipComment() {
    while (this.at < this.text.length && this.char !== '\n') this.at += 1;
  }

  endLine() {
    this.skipSpaces();
    if (this.char === '#') this.skipComment();
    if (this.char === '\r') this.at += 1;
    if (this.at < this.text.length) this.expect('\n');
  }

  string() {
    const quote = this.char;
    const long = this.text.startsWith(quote.repeat(3), this.at);
    const end = long ? quote.repeat(3) : quote;
    this.at += end.length;
    let value = '';
    while (!this.text.startsWith(end, this.at)) {
      if (this.at >= this.text.length || (!long && this.char === '\n')) this.fail();
      if (quote === '"' && this.char === '\\') {
        this.at += 1;
        // Enough for names and Windows paths. Other escapes keep only their letter.
        value += this.char ?? '';
      } else {
        value += this.char;
      }
      this.at += 1;
    }
    this.at += end.length;
    // A long string may end with up to two extra quotes that belong to its content.
    while (long && this.char === quote) this.at += 1;
    return value;
  }

  key() {
    const path = [];
    for (;;) {
      this.skipSpaces();
      path.push(this.char === '"' || this.char === "'" ? this.string() : this.match(BARE_KEY));
      this.skipSpaces();
      if (this.char !== '.') return path;
      this.at += 1;
    }
  }

  // Calls onValue(path, text) for every string found under the path, outside arrays.
  value(path, onValue) {
    if (this.char === '"' || this.char === "'") {
      onValue(path, this.string());
    } else if (this.char === '[') {
      this.at += 1;
      for (this.skipBlank(); this.char !== ']'; this.skipBlank()) {
        this.value(path, () => {});
        this.skipBlank();
        if (this.char !== ']') this.expect(',');
      }
      this.at += 1;
    } else if (this.char === '{') {
      this.at += 1;
      for (this.skipBlank(); this.char !== '}'; this.skipBlank()) {
        this.pair(path, onValue);
        this.skipBlank();
        if (this.char !== '}') this.expect(',');
      }
      this.at += 1;
    } else {
      this.match(SCALAR);
    }
  }

  pair(table, onValue) {
    const path = [...table, ...this.key()];
    onValue(path, null);
    this.expect('=');
    this.skipSpaces();
    this.value(path, onValue);
  }
}

export function mcpServersFromToml(text) {
  const commands = new Map();
  const onValue = ([root, name, field, ...deeper], value) => {
    if (root !== 'mcp_servers' || name === undefined) return;
    if (!commands.has(name)) commands.set(name, null);
    if (field === 'command' && !deeper.length && value !== null) commands.set(name, value);
  };

  const reader = new Reader(String(text).replace(/^\uFEFF/, ''));
  let table = [];
  try {
    for (reader.skipBlank(); reader.at < reader.text.length; reader.skipBlank()) {
      if (reader.char === '[') {
        const isArray = reader.text.startsWith('[[', reader.at);
        reader.at += isArray ? 2 : 1;
        table = reader.key();
        reader.expect(']');
        if (isArray) reader.expect(']');
        onValue(table, null);
      } else {
        reader.pair(table, onValue);
      }
      reader.endLine();
    }
  } catch { /* keep what was read before the unsupported part */ }
  return [...commands].map(([name, command]) => ({ name, command }));
}
