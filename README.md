# Peekshot

A first-person shooter for your home: look through your phone, aim at your friends, shoot.
It runs in the browser on iPhone and Android, so nobody has to install anything.

**Status: prototype.** It answers one question: does hit detection by camera work well enough?
Health is only counted on the shooter's own phone, there is no multiplayer yet.

The first visit opens with a short 3D tutorial. "So geht's" on the start screen shows it again.

## How it works

- **Seeing people:** MediaPipe pose detection runs on the phone. No server, no paid AI.
- **Telling players apart:** scan each player once. The phone remembers the colours of their clothing, not
  their face. With a single opponent no comparison is needed. Similar clothes give "not sure" instead of a guess.
- **Privacy:** pictures never leave the phone. A content security policy blocks every outside connection.

## Measuring

Open the panel at the top left after a few minutes of play and copy the measurements. The interesting part is
the rate per minute: if it falls, the phone is getting too hot.

The "whole person" model finds nobody on some real GPUs, without any error. It therefore starts on the CPU.

## Development

```sh
npm install
npm run dev     # the camera needs https or localhost
npm test
npm run build
```

## Roadmap

1. Hit detection prototype (this)
2. Rooms with a QR code, health and hits between phones
3. Rounds, winner, leaderboard
4. Money and a weapon shop before each round
5. Sound, effects and a test with several friends

## Safety

Walk, do not run. Stay away from stairs. Only aim at people who are playing.

## Licences

The code is MIT. The models in `public/models` are by Google (MediaPipe), Apache 2.0.
