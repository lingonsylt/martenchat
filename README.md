# mårtenchat

End-to-end encrypted group chat. Users sign in with an account number and a passphrase; everything
they write (names, messages, attachments, pictures) is encrypted in the browser, so the server only
stores ciphertext.

## Features

- **Rooms and topics.** Rooms have an owner, members and topics; messages live in topics.
- **Joining rooms.** Room connectors (codes made by the owner, used by anyone who has one) and user
  connectors (codes made by a user, given to an owner, who invites them). Both can be single use,
  limited to a number of uses or unlimited, and can be deleted. Room connectors can require the
  owner to approve each join request.
- **Profiles.** A name and picture per user, and per room membership (copied from the user profile by
  default).
- **Messages.** Replies, editing, deleting, up to 5 encrypted attachments of up to 10 MB each, grouping
  of consecutive messages and day separators.
- **Live updates** over server-sent events: messages, edits, deletions, topics, renames, members,
  invites, join requests, typing indicators and removals show up without reloading.
- **Notifications.** Unread dots on rooms and topics, notices for new messages elsewhere and invites,
  and optional desktop notifications.
- **Universal search** with <kbd>Ctrl</kbd>+<kbd>K</kbd> (<kbd>⌘</kbd>+<kbd>K</kbd> on macOS) for
  rooms, topics, actions and messages.
- **Contract enforcement** (see below).
- **Account page.** Profile, invites, user connectors, notification settings, sessions (sign out one,
  this or all) and account deletion.
- **Room management.** Owners can rename rooms and topics, remove members and transfer ownership.
- **Layout.** A rail of rooms on the left, the room's topics next to it, the open topic on an inset
  panel and a members panel that can be hidden. On small screens rooms show either their topics or
  a topic, which then takes the whole screen.
- **Dark and light themes**, switched with the sun/moon button in the rail and remembered per browser.

## Encryption

- The passphrase derives (PBKDF2) an **auth key**, sent to the server to sign in, and a **master key**,
  which never leaves the browser and is only kept in memory (a reload asks for the passphrase again).
- Each room has a random AES-GCM **room key**, stored per member wrapped with their master key.
- Each user has an RSA key pair; the private key is wrapped with the master key. User connector codes
  are 6 digits; invites through them carry the room key encrypted with the invitee's public key.
- Room connector codes are `<6 digits>.<secret>`. The digits find the connector. The secret never
  reaches the server: it derives a key that wraps the room key, and a verifier whose hash the server
  checks. A 6-digit code alone could be guessed, so it cannot protect the room key by itself.
- Files (attachments, pictures) are encrypted with a random key per file before they are uploaded to
  Cloudinary. The file key is wrapped with the room key (attachments, room pictures) or master key
  (profile pictures).

### What the server cannot do

As it cannot read messages, the server cannot search them; the universal search only finds messages
that were decrypted in the browser during this session. It also cannot check that messages follow
the rules, which is what contract enforcement is for.

## Contract enforcement

Clients check every message they decrypt (`src/lib/contract.ts`, `src/lib/client/contract.ts`):
it must decrypt with the room key, stay within the character limit, and have valid attachment
metadata. Violations are reported automatically, at most once per member, room and offender. When
at least 2 members, and at least half of the other members, have reported someone, the server
removes them from the room and bans them from rejoining. Owners are never removed (rooms need an
owner). A user removed from 3 rooms this way is banned from the platform: their sessions end and
they cannot sign in again. Owners see who was removed in the room settings and can allow them back,
which also stops that removal counting towards a platform ban.

Reports are only sent once the room key is known to be right (the room name decrypted with it), so
a broken local key does not report everyone.

## Development

Requires [Bun](https://bun.sh), PostgreSQL and Redis.

```sh
cp .env.example .env   # and fill it in
bun install
bunx prisma db migrate # apply migrations/
bun run dev
```

Schema changes go in `src/prisma/contract.prisma`, then:

```sh
bun run contract:emit
bunx prisma migration plan --from <previous storage hash> --name <name>
```

### Checks and tests

```sh
bun run check     # svelte-check
bunx eslint .
bun run test:e2e  # Playwright
```

The end-to-end tests build the app and run it against an embedded PostgreSQL, a small in-memory
Redis stand-in (`tests/support/mini-redis.ts`) and a fake CDN, so they need no external services.
`tests/support/restart.sh` starts that environment in the background (handy while writing tests,
as Playwright then reuses it) and `tests/support/stop-server.sh` stops it.

## Deployment notes

- Live events use an in-process bus (`src/lib/server/events.ts`), so run a single server instance,
  or replace the bus with Redis pub/sub.
- The Bun adapter assumes HTTPS. Behind a proxy without it, set `PROTOCOL_HEADER` (or `ORIGIN`).
- Downloads come straight from Cloudinary (`res.cloudinary.com/<cloud>/raw/upload/...`), so raw
  files must be readable from the app's origin.
