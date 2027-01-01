# Basas

An online trick-taking card game for 2 to 8 players (a local take on *Oh Hell*). You look at your hand, say exactly how many tricks you will win, and score if you get it right.

**Try it now:** [play against bots](https://basas-online.vercel.app/practica). No account, no setup.

![Home page, a game against bots and the phone layout](docs/capturas.png)

## How to play

- Each round deals 1 to 8 cards and turns one over to set the **trump** suit. The last round has no trump.
- Everyone bids how many tricks they will win. The dealer bids last and cannot make the bids add up to the number of cards, so someone always misses.
- You must follow the suit that was led. If you can't, you must play a trump.
- A correct bid scores `10 + 3 × tricks`. A wrong one scores only the tricks you won.

Rooms also have bots, chat, reactions and a voice channel. The interface is in Spanish.

## How it works

Next.js, React, TypeScript and Tailwind, with Firestore for storage and real-time updates.

The server decides everything. Every move goes through one endpoint, which checks the player's token and runs the rules inside a Firestore transaction. Two moves at the same time cannot both win.

```
browser ──onSnapshot──> pulse/{code}   public, only a version number
   │                        ▲
   │ GET /api/rooms/{code}  │ +1 on every change
   ▼                        │
API route ──Admin SDK──> rooms/{code}  closed, full state
   │
   └─> redact() ──> your hand, and only the card count of the others
```

Browsers never read the full state. They watch `pulse`, and when the version changes they ask the API for their own view of the table.

Practice mode runs the same engine in the browser, so it works without a server.

| Path | What is there |
| --- | --- |
| `src/lib/game/engine.ts` | Rules, scoring and bots. Pure functions over the room state |
| `src/lib/game/actions.ts` | The only way to change a game: permissions, input checks, turn clock |
| `src/lib/game/redact.ts` | What each player is allowed to see |
| `src/lib/rooms.ts` | Firestore transactions and room cleanup |
| `src/lib/client/` | Room sync, practice mode, voice and sound |
| `firestore.rules` | Closed rooms, read-only `pulse`, voice only for seated players |

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000/practica. That is enough to play against bots.

For online rooms you need a Firebase project:

1. Create a Firestore database and enable Authentication (used for the voice channel pass).
2. Copy `.env.example` to `.env.local` and fill in the web app config and a service account.
3. Publish `firestore.rules`.

`FIREBASE_PRIVATE_KEY` must never get the `NEXT_PUBLIC_` prefix. The Cloudinary variables are optional and enable photo uploads.

## Tests

```bash
npm test             # rules, scoring, permissions, hidden cards, turn clock
npm run test:rules   # Firestore rules in the emulator (needs Java)
```

## Known limits

- The request limit counts per server instance, so it slows down a script but not a distributed attack.
- Voice uses peer-to-peer WebRTC with no TURN server. It may not connect on some networks, and players in a call can see each other's IP address.
