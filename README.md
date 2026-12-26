# Black Hole

A local 1v1 space game about gravity. Two players share one Mac screen and steer
with their phones. Somewhere out there is a black hole you can't see. Notice how
it bends your path, find it before your opponent, and fly in.

![Split screen: a shuttle flying towards a glowing black hole on the left, a fighter near a planet on the right](docs/screenshot.jpg)

## Play

You need a computer with [Node.js](https://nodejs.org) 22 or newer, and two
phones on the same Wi-Fi (any phone with a browser).

```bash
npm install
npm run dev
```

1. Open <http://localhost:5173> on the computer. It must be `localhost`.
2. Each player scans their QR code.
3. The game counts down when both phones are connected.

No phones? Press **Space** to play with the keyboard.

|          | Move    | Look       |
| -------- | ------- | ---------- |
| Phone    | Left half of the screen | Right half of the screen |
| Player 1 | W A S D | T F G H    |
| Player 2 | I J K L | Arrow keys |

## Rules

- Fly into the black hole to score. First to 3 wins the match.
- Every level has more planets and a weaker hole, so it is harder to notice.
- Thrust burns fuel; braking is free. Collect the blue bolts to refuel.
- Crashing into a planet sends you back to the start. You keep your map and fuel.
- Your map shows where you have already looked. It never shows the hole.

**Clues:** your ship drifts for no reason, stars are missing, or gas starts to
glow as you get close.

## The physics

- **Gravity** is Newton's law: the pull falls with the square of the distance.
- **The size of the hole** uses the real formula for an event horizon, with a
  much slower speed of light so that holes come out big enough to play with.
- **The view around the hole** follows rays of light backwards and bends them.
  The bright arch above it is really the back of its disc.

## How it's built

[Three.js](https://threejs.org) and TypeScript, served by Vite. A web page can't
receive connections, so the phones and the game both connect to a small relay
that runs inside the development server (`server/relay.ts`). That is why the game
runs on your own computer and not as a normal website.

| Where | What |
| --- | --- |
| `src/main.ts` | The game loop: updates everything, then draws it once per player |
| `src/movement.ts`, `src/gravity.ts` | How ships fly |
| `src/level.ts` | Random levels, checked to be fair |
| `src/blackHole.ts`, `src/lens.ts` | The black hole and the bent light |
| `src/ships/` | One file per ship |
| `src/controller/` | The phone page |

Add `?seed=123` to the address to play the same levels again.

```bash
npm test
npm run build   # checks the types and builds the pages
```

Only play on a Wi-Fi network you trust: while it runs, the development server can
be reached by other devices on it.
