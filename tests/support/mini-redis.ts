/**
 * mini-redis: a tiny in-memory server speaking the Redis RESP protocol, used by
 * end-to-end tests so they don't need a real Redis.
 * Run: bun tests/support/mini-redis.ts  (port: env MINI_REDIS_PORT, default 6390)
 */

type StringEntry = { value: string; expiresAt: number | null };

const strings = new Map<string, StringEntry>();
const sets = new Map<string, Set<string>>();
const PORT = Number(process.env.MINI_REDIS_PORT ?? 6390);
const CRLF = Buffer.from('\r\n');
const NULL_BULK = '$-1\r\n';

// ---------- RESP reply encoders ----------
const simple = (s: string) => `+${s}\r\n`;
const integer = (n: number) => `:${n}\r\n`;
const err = (msg: string) => `-ERR ${msg}\r\n`;
const bulk = (s: string) => `$${Buffer.byteLength(s)}\r\n${s}\r\n`;
const array = (items: string[]) => `*${items.length}\r\n${items.join('')}`;

// Valid RESP3 handshake map so clients that send "HELLO 3" (e.g. Bun's Redis
// client) proceed instead of failing. Later replies use RESP2 types, which
// RESP3 parsers also accept.
function hello(): string {
  const f: [string, string | number][] = [
    ['server', 'redis'], ['version', '7.4.0'], ['proto', 3],
    ['id', 1], ['mode', 'standalone'], ['role', 'master'],
  ];
  return `%${f.length}\r\n` + f.map(([k, v]) =>
    bulk(k) + (typeof v === 'number' ? integer(v) : bulk(v))).join('');
}

// ---------- data helpers ----------
function liveString(key: string): StringEntry | undefined {
  const entry = strings.get(key);
  if (entry && entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
    strings.delete(key); // lazy expiry
    return undefined;
  }
  return entry;
}

// ---------- command execution ----------
function execute(args: string[]): string {
  const [name = '', ...rest] = args;
  switch (name.toUpperCase()) {
    case 'PING': return simple('PONG');
    case 'HELLO': return hello();
    case 'CLIENT': case 'SELECT': case 'AUTH': case 'QUIT': return simple('OK');
    case 'GET': {
      if (rest.length !== 1) return err(`wrong number of arguments for 'get' command`);
      const entry = liveString(rest[0]);
      return entry ? bulk(entry.value) : NULL_BULK;
    }
    case 'SET': {
      const [key, value, ...opts] = rest;
      if (key === undefined || value === undefined)
        return err(`wrong number of arguments for 'set' command`);
      let expiresAt: number | null = null;
      for (let i = 0; i < opts.length; i++) {
        if (opts[i].toUpperCase() === 'EX' && i + 1 < opts.length) {
          const seconds = Number(opts[i + 1]);
          if (!Number.isInteger(seconds) || seconds <= 0)
            return err(`invalid expire time in 'set' command`);
          expiresAt = Date.now() + seconds * 1000;
          i++;
        }
      }
      strings.set(key, { value, expiresAt });
      sets.delete(key); // SET replaces any set stored at the key
      return simple('OK');
    }
    case 'SETEX': {
      const [key, secondsArg, value] = rest;
      const seconds = Number(secondsArg);
      if (key === undefined || value === undefined || !Number.isInteger(seconds) || seconds <= 0)
        return err(`invalid expire time in 'setex' command`);
      strings.set(key, { value, expiresAt: Date.now() + seconds * 1000 });
      sets.delete(key);
      return simple('OK');
    }
    case 'DEL': {
      let removed = 0;
      for (const key of rest) {
        if (liveString(key)) { strings.delete(key); removed++; }
        else if (sets.delete(key)) removed++;
      }
      return integer(removed);
    }
    case 'EXISTS': {
      let count = 0;
      for (const key of rest) if (liveString(key) || sets.has(key)) count++;
      return integer(count);
    }
    case 'EXPIRE': {
      const [key, secondsArg] = rest;
      const entry = key !== undefined ? liveString(key) : undefined;
      const seconds = Number(secondsArg);
      if (!entry || !Number.isInteger(seconds)) return integer(0);
      entry.expiresAt = Date.now() + seconds * 1000;
      return integer(1);
    }
    case 'TTL': {
      const entry = rest[0] !== undefined ? liveString(rest[0]) : undefined;
      if (!entry) return integer(-2);
      if (entry.expiresAt === null) return integer(-1);
      return integer(Math.max(0, Math.ceil((entry.expiresAt - Date.now()) / 1000)));
    }
    case 'SADD': {
      const [key, ...members] = rest;
      if (key === undefined || members.length === 0)
        return err(`wrong number of arguments for 'sadd' command`);
      let set = sets.get(key);
      if (!set) { set = new Set(); sets.set(key, set); }
      let added = 0;
      for (const m of members) if (!set.has(m)) { set.add(m); added++; }
      return integer(added);
    }
    case 'SREM': {
      const [key, ...members] = rest;
      const set = key !== undefined ? sets.get(key) : undefined;
      if (!set) return integer(0);
      let removed = 0;
      for (const m of members) if (set.delete(m)) removed++;
      if (set.size === 0) sets.delete(key);
      return integer(removed);
    }
    case 'SMEMBERS': {
      const set = rest[0] !== undefined ? sets.get(rest[0]) : undefined;
      return array([...(set ?? [])].map(bulk));
    }
    case 'FLUSHALL': case 'FLUSHDB':
      strings.clear(); sets.clear();
      return simple('OK');
    default:
      return err(`unknown command '${name}'`);
  }
}

// ---------- RESP parsing (arrays of bulk strings, plus inline commands) ----------
function parse(buf: Buffer): { commands: string[][]; rest: Buffer } {
  const commands: string[][] = [];
  let pos = 0;
  while (pos < buf.length) {
    const lineEnd = buf.indexOf(CRLF, pos);
    if (lineEnd === -1) break; // incomplete line, wait for more data
    const firstLine = buf.toString('utf8', pos, lineEnd);
    if (!firstLine.startsWith('*')) {
      // inline command: a plain text line
      const args = firstLine.trim().split(/\s+/).filter(Boolean);
      if (args.length > 0) commands.push(args);
      pos = lineEnd + 2;
      continue;
    }
    const count = Number(firstLine.slice(1));
    let p = lineEnd + 2;
    const args: string[] = [];
    let complete = true;
    for (let i = 0; i < count && complete; i++) {
      if (buf[p] !== 0x24) { complete = false; break; } // expect '$'
      const argLineEnd = buf.indexOf(CRLF, p);
      if (argLineEnd === -1) { complete = false; break; }
      const len = Number(buf.toString('utf8', p + 1, argLineEnd));
      const start = argLineEnd + 2;
      if (!Number.isInteger(len) || len < 0 || buf.length < start + len + 2) {
        complete = false;
        break;
      }
      args.push(buf.toString('utf8', start, start + len));
      p = start + len + 2;
    }
    if (!complete) break; // incomplete command, wait for the rest
    if (args.length > 0) commands.push(args);
    pos = p;
  }
  return { commands, rest: buf.subarray(pos) };
}

// ---------- TCP server ----------
const buffers = new WeakMap<object, Buffer>();
Bun.listen({
  hostname: '127.0.0.1',
  port: PORT,
  socket: {
    open(socket) { buffers.set(socket, Buffer.alloc(0)); },
    data(socket, chunk) {
      const buf = Buffer.concat([buffers.get(socket) ?? Buffer.alloc(0), chunk]);
      const { commands, rest } = parse(buf);
      buffers.set(socket, rest);
      for (const args of commands) {
        socket.write(execute(args));
        if (args[0]?.toUpperCase() === 'QUIT') { socket.end(); return; }
      }
    },
    close(socket) { buffers.delete(socket); },
    error(socket) { buffers.delete(socket); },
  },
});
console.log(`mini-redis listening on ${PORT}`);