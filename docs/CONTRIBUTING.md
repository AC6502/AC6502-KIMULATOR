# Contributing

For anyone changing this repository's files. To use the KIMulator, or to build it from source and run it, the
[README](../README.md) is all you need.

## What you need

- [Node.js](https://nodejs.org/) 22 or newer. `npm ci` sets up the rest.
- [cc65](https://cc65.github.io/), for one of the CPU conformance suites (`brew install cc65` on a Mac,
  `apt-get install cc65` on Debian or Ubuntu).
- For `npm run icons`: ImageMagick 7 (`magick`) and the Mac's `iconutil` and `sips`. The icons are committed, so you
  need these only to change them.
- For the installers, see [Building a release](#building-a-release).

```sh
npm run dev                            # the desktop app, reloading as you edit
npm run build:web && npm run preview:web   # the web build, at localhost:4173/
npm run cli -- --help                  # the 6502-kim command, built from this tree
```

The source is laid out like this. Nothing in `core/` or `debug/` imports a browser or Node built-in, which is what
lets the same engine and the same debug protocol run in a bare Node process, in the desktop app and in a browser tab.

```
src/
  core/                    the machine: CPU, RAM, ROM, I/O cards, attachments
  core/breadboard/         the breadboard at $9400 and what plugs into it
  debug/                   session, scheduler, disassembler, snapshots, the debug server
  host/headless/           the windowless host the CLI drives
  cli/                     the 6502-kim command
  main/                    the desktop app's main process
  preload/                 the contextBridge
  renderer/src/            the Vue app: panels, stores, composables
  renderer/src/embed/      the embed page's URL parameters, postMessage layer and pad
  renderer/public/roms/    the bundled ROMs, for the web build
  shared/                  types crossing the main/renderer boundary
  tests/                   the Jest suites, mirroring the tree above
assets/roms/               the bundled ROMs, for the desktop app and the CLI
docs/                      the reference, which the README lists; reference/ is source material
examples/                  the worked examples, which CI runs
bin/                       the 6502-kim command's entry point
build/                     electron-builder resources: icons and gen-icon.mjs
scripts/                   the installer and conformance scripts, and check-shared.mjs
```

Every config has the same path aliases: `@core`, `@debug`, `@shared`, `@renderer`, and `@` for `src/renderer/src`.
[DESIGN.md](DESIGN.md) explains the decisions in the code that its files don't explain on their own. Read the part
about what you are changing first.

## Changing the CPU core

`src/core/CPU.ts` emulates a **WDC W65C02S**: not an NMOS 6502, and not a Rockwell R65C02.

1. **Take the W65C02S data sheet as the specification.** Where the parts differ, the data sheet decides.
2. **Cite what each claim rests on**, in the code comment: the data sheet's table and note numbers, or the suite whose
   cases pin it. Opcode tables found online are often wrong about the CMOS part; that is how a 5-cycle `BBR`/`BBS`
   and an NMOS decimal `SBC` once survived here. "A published table says 5" is not a source. A suite where all
   10,000 cases say 6, with a bus trace that explains why, is.
3. **Record a conflict where it can fail.** If a suite and the data sheet disagree, don't silently pick one.
   `CYCLE_DIVERGENCE` in `src/tests/conformance/harte.test.ts` is the pattern: Harte's suite times the undefined
   opcode `$5C` at 4 cycles and the data sheet at 8. The data sheet wins, because it singles that opcode out where
   every other three-byte undefined opcode in its table is 4, and the exception asserts both numbers, so it fails if
   either side moves.
4. **Run the conformance suites**: `npm run test:conformance` (see [Checks](#checks)). `npm test` does not include
   them, so passing `npm test` is no evidence that a CPU change is right.
5. **Check interrupts by hand.** No suite here covers them: Harte's single-step format can't express an interrupt,
   and Klaus Dormann's `6502_interrupt_test` needs an assembler that doesn't run on a Mac and tolerates several
   instructions of slack about when an interrupt arrives, so it can't settle a timing question. Instead,
   `src/tests/Interrupts.test.ts` covers the pushed frame, the stack, the masking rules, level-triggered re-entry,
   nesting and the sampling rule. The mask is sampled before an instruction's last cycle, so CLI, SEI and PLP, which
   write I in that cycle, decide against the mask from before they ran, while RTI does not. The last test pins the
   one known divergence: the sampling moment is still instruction decode rather than the next-to-last cycle, worth
   up to one instruction of extra latency. A fix changes that test; read its comment first, because the fix reaches
   the snapshot format and debugger stepping.
6. **Make the same change in AC6502-EMULATOR.** The CPU files are shared: see
   [Files kept identical in the two emulators](#files-kept-identical-in-the-two-emulators).

## Changing a device model

1. **Port, don't rewrite.** Where AC6502-EMULATOR already solves a problem, take its file over as it is: the same
   names, structure and comments. A divergence has to earn itself, and its reason goes in the file.
2. **Model the hardware, not the convenient behavior.** The emulator does what the part does, even when that is
   awkward. The keypad encoder ignores key releases because the 74C922 does. The LED latch reads back open bus
   because a 74HC373 has no read strobe, and that keeps the BIOS's `ProbeGPIO` from taking it for a VIA. Open bus,
   there and in every empty slot, is the last byte on the data bus (`OPEN_BUS` in `src/core/IO.ts`), not `$00`: a
   `$00` once hid a BIOS probe bug that found a SID in every empty slot.
3. **Don't port what a KIM doesn't have.** The KIM is not an ACE with a keypad: no video, sound (SID), storage
   (CompactFlash), RTC or NVRAM, RAM banks, joysticks, matrix keyboard or BASIC, and no cartridge slot, however close
   the file sits in AC6502-EMULATOR. The `IO` interface and `SlotConfig` come across intact, so a card left out can
   be fitted later without reworking the bus.
4. **Check every copy of the model.** The ACIA and the Serial Card are shared with AC6502-EMULATOR, byte for byte
   (see [Conventions](#conventions)).
5. **Bring a test with the change.** Every ported module brings its test file, and every new device ships with one.
   Several suites boot the real bundled BIOS and KC Monitor rather than a stub, so a change the firmware would notice
   fails them.

## Adding a breadboard circuit

1. **Write the circuit** under `src/core/breadboard/`, as an `IO` that models the parts on the breadboard.
2. **Add it to `src/core/breadboard/registry.ts`**, the only list. Its `id` is its `IO.kind`, the string settings
   save, `--breadboard` takes and a snapshot compares.
3. **Give it a view**: one line in `BreadboardPanel.vue`'s `VIEWS` map.
4. **Test it** against the real firmware, as `src/tests/LEDDemo.test.ts` does for the LED latch.

[DESIGN.md](DESIGN.md#the-breadboard) says why it is built this way.

## Building a release

The four installers are built on a Mac:

| Command | Makes | Needs |
|---|---|---|
| `npm run dist:mac` | `dist/ac6502-kimulator-<version>-mac-arm64.dmg`, signed and notarized | a Developer ID Application certificate in the Keychain, and `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` and `APPLE_TEAM_ID` in the environment |
| `npm run dist:win` | `dist/ac6502-kimulator-<version>-win-x64.exe` | Wine |
| `npm run dist:linux` | `dist/ac6502-kimulator-<version>-linux-x86_64.AppImage` and `dist/ac6502-kimulator_<version>_amd64.deb` | Docker, running |
| `npm run dist` | all four | all of the above |

`dist:mac` patches `@electron/notarize` in `node_modules` before it builds; `scripts/dist-mac.sh` says why. `dist:win`
deletes `node_modules/@serialport/bindings-cpp/build` and doesn't put it back. That is harmless: the package ships
prebuilt binaries, and electron-builder keeps its own copy.

1. **Bundle the new ROMs**, if the BIOS or the KC Monitor changed. [assets/roms/README.md](../assets/roms/README.md)
   says how, and `src/tests/BundledROM.test.ts` holds both copies of each image to its record.
2. **Set the version** with `npm version <patch|minor|major>`, which commits and tags it.
3. **Build the installers** with `npm run dist`.
4. **Check the packaged builds carry the new code.** A release of AC6502-EMULATOR once shipped Mac and Windows
   builds with an old interface. All four builds must carry a renderer bundle with the same content-hashed file name
   as `out/renderer/assets/` after a fresh `npm run build`. For a closer look, take the bundle out of each `app.asar`
   and search it for a string only this version has:
   - Mac: `hdiutil attach` the DMG, then, from a scratch folder,
     `npx asar extract-file "<mount>/AC6502 KIMulator.app/Contents/Resources/app.asar" out/renderer/assets/<bundle>.js`.
   - Windows: the `app.asar` is in `dist/win-unpacked/resources/`.
   - Linux: unpack the `.deb` with bsdtar (`tar -xf <file>.deb`, then `tar -xf data.tar.xz "<path to app.asar>"`),
     not `ar x`.

   Use `asar extract-file`, not `asar extract`: extracting a whole packaged asar fails with ENOENT on
   `app.asar.unpacked/`.
5. **Publish it.** Push `main` with its tag (`git push origin main --follow-tags`), then make the GitHub release
   with a summary of the changes and all four builds attached.

The web build needs no step of its own. Every push to `main` builds `dist/web/` (`index.html`, the full emulator,
and `embed.html`, the [embeddable](EMBEDDING.md) one) and publishes it to
[kimulator.ac6502.org](https://kimulator.ac6502.org/) through GitHub Pages (`.github/workflows/deploy.yml`).

## Files you don't edit by hand

| Files | Made by |
|---|---|
| `assets/roms/BIOS.bin` and `src/renderer/public/roms/BIOS.bin` | AC6502-BIOS, built from its `v1.x` branch, never its `main` (which is BIOS 2.x); `BundledROM.test.ts` refuses any version string but `6502 BIOS v1.x` |
| `assets/roms/KCMonitor.bin` and `src/renderer/public/roms/KCMonitor.bin` | AC6502-KIM's KC Monitor build |
| `build/icon.icns`, `build/icon.ico`, `build/icon.png`, `build/icon.iconset/` | `npm run icons`, from `build/6502.png` |

The ROMs are copied in as [assets/roms/README.md](../assets/roms/README.md) says, and the two copies of each stay
byte-identical. The KIM's stock BIOS is 1.x, so that is what is bundled. A real KIM runs BIOS 2.x as well (the KC
Monitor calls only `InitSC` and `KernalInit`, at the same addresses in both), so the KIMulator must go on taking a
2.x ROM given with `--rom`.

## Checks

Run these before sending a change. CI runs the first three and the conformance suites on every push.

```sh
npm run typecheck                      # the renderer, main, and the CLI and headless host
npm test                               # the Jest suites
bash examples/run-all.sh               # the worked examples, against the real ROMs
```

`npm run typecheck` covers three projects: the renderer (`tsconfig.web.json`), main (`tsconfig.node.json`) and the
CLI with the headless host (`tsconfig.cli.json`). If you change the typecheck script, check that it still fails on a
deliberate type error: it once passed while reading nothing in the renderer.

`npm test` covers the core (the CPU, RAM, ROM, the PIA, the keypad and LCD attachments, the breadboard circuits), the
debug layer, the headless host, the CLI and the embed parameters. Several suites boot the real bundled BIOS and KC
Monitor. `npm run test:coverage` adds a coverage report. The examples in `examples/` are the commands
[DRIVING.md](DRIVING.md) documents, so a documented command that stops working fails the build.

For a CPU change, the **conformance suites**, four test suites written by other people for real W65C02S silicon:

```sh
npm run test:conformance               # fetches what it needs, then runs everything
npm run fetch:conformance              # just the download
```

| Suite | What it is |
| --- | --- |
| [Tom Harte's ProcessorTests](https://github.com/SingleStepTests/ProcessorTests) (`wdc65c02` v1) | 10,000 generated cases for each of the 254 single-steppable opcodes: initial state, final state, cycle count. 2.54 million cases. |
| [Klaus Dormann's functional test](https://github.com/Klaus2m5/6502_65C02_functional_tests) | 30 million instructions of 6502 code that checks its own results. Every documented opcode and addressing mode. |
| Klaus Dormann's 65C02 extended opcodes test | The same, for everything the CMOS part added, the undefined opcodes included. |
| [Bruce Clark's decimal test](http://www.6502.org/tutorials/decimal_mode.html) | Every pair of bytes added and subtracted in decimal mode, with both carries, against independently predicted results. 131,072 cases each way. |
| AllSuiteA (HMC-6502) | Fourteen basic instruction-set tests. Narrow, but a fourth independent author. |

They catch the flag that is right in the nine cases someone thought to write down and wrong in the tenth. The suites
download to `test-suites/`, which is not in the repository (Harte's is about a gigabyte). The decimal test ships as
source, because which CPU it predicts results for is an assembly-time switch, so it needs cc65. They run as a
separate Jest project (`jest.conformance.cjs`) and a separate CI job, and take about ten seconds once downloaded.

For a change to a shared file, `node scripts/check-shared.mjs` (see [Conventions](#conventions)).

For a change to the web build or the embed, **a real browser**. A build that compiles doesn't count: embed bugs have
looked fine until a browser ran them. Build it (`npm run build:web`), serve it (`npm run preview:web`), and drive it
in headless Chrome over the DevTools Protocol: boot it to `KIM MONITOR v1.1`, press keys, and send it `postMessage`
commands from a host page that frames `embed.html`. The traps:

- `src/renderer/index.html` sets `script-src 'self'`, so an injected inline `<script>` never runs, and nothing says
  so. Load a probe from a `.js` file beside `index.html`.
- `--window-size` doesn't set the layout viewport. To see a phone-sized page, screenshot a wrapper page of
  `<iframe width=390 height=844>` frames.
- Serve the build at its real base path, `/`, or the hashed assets 404.
- To test CSS for touch screens only, rewrite `(pointer: coarse)` to `(min-width: 1px)` in a copy of the built
  stylesheet.
- For anything that waits for a click or a key press, launch Chrome with `--remote-debugging-port` and without
  `--screenshot` or `--dump-dom`, and drive it from Node over the DevTools Protocol (Node 22 has a global
  `WebSocket`). A click made with `Runtime.evaluate` is untrusted and refused; one made with
  `Input.dispatchMouseEvent` is trusted.

## Conventions

### Files kept identical in the two emulators

AC6502-EMULATOR and AC6502-KIMULATOR are separate repositories with no shared library, on purpose. Where the two
machines have the same part, they keep the same file, byte for byte, and a fix in one is carried to the other by hand.

| Files | What they are |
|---|---|
| `src/core/CPU.ts`, `src/tests/W65C02S.test.ts`, `src/tests/Interrupts.test.ts` | The W65C02S core and its tests |
| `src/tests/conformance/`, `jest.conformance.cjs`, `scripts/fetch-conformance-tests.mjs` | The CPU conformance suites' runner |
| `src/core/IO/ACIA.ts`, `src/tests/IO/ACIA.test.ts` | The R6551 ACIA |
| `src/core/IO/SerialCard.ts`, and `src/tests/IO/SerialCard.test.ts` down to the comment in the KIMULATOR's copy where the KIM's own tests start | The Serial Card's line table |
| `scripts/check-shared.mjs` | The check that compares them |

`src/tests/CPU.test.ts` is nearly identical but not shared: one comment differs, on how each machine counts cycles.
Don't copy it across.

To change a shared file:

1. **Make the same change in both repositories.**
2. **Run `npm test` in both**, and for a CPU change `npm run test:conformance` in both.
3. **Compare the copies.** With the two repositories checked out side by side, `node scripts/check-shared.mjs`, run
   in either, names any shared file that differs. If the other repository is somewhere else, give its path as the
   argument.

### Everything else

- **The KIM's own names.** The two emulators run side by side and share a page on the docs site, so the KIMulator
  keeps its own: the lock file `~/.6502-kim/session.json` (`$SIXTY5O2_KIM_HOME`, with a letter O), the `6502-kim:`
  message prefix, `data-kim-` loader attributes and the `6502-kim-snapshot` format. Don't change them to match
  AC6502-EMULATOR's.
- **Names and text.** User-facing text (settings notes, `--help`, the docs) names machines, not boards: "the KIM",
  not a board, revision or chip position. Chip names stay in the hardware tables, and so do card and jumper names that
  are settings and flags (Keypad Card, Serial Card Pro, `CTS EN`). US English, and the names: AC6502 (the family),
  A.C. Wright (the author), A.C. Wright Design (the copyright holder).
- **The examples are scripts.** A command shown in [DRIVING.md](DRIVING.md) has a script in `examples/` that CI runs.
  Add one when you document a new recipe.

## Sending a change

Open a pull request, one change to a pull request. Say what changed and how you checked it.
