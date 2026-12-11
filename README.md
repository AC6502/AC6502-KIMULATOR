AC6502-KIMULATOR
================

The KIMulator is the AC6502 KIM in software. The KIM (Keypad Input Monitor) is a small 65C02 computer in the spirit
of the KIM-1, programmed from a 24-key keypad and a two-line display. The KIMulator runs it on a Mac, a Windows PC or
a Linux PC, or in a web browser.

**[Website](https://ac6502.org/kim)** · **[Docs](https://docs.ac6502.org/addons/kim)** · **[Download](https://github.com/AC6502/AC6502-KIMULATOR/releases/latest)** · **[Run it in your browser](https://kimulator.ac6502.org/)**

## What it emulates

A KIM as it is built: a W65C02S CPU at 1 MHz, 32 KB of RAM, the BIOS ROM, a Serial Card, and the Keypad Card, with
its own PIA, the KC Monitor in its own 8 KB ROM, the 24-key pad and the 16×2 LCD. A slot on the bus at `$9400` is
where a breadboard circuit is wired; the one supplied is eight LEDs behind a 74HC373 latch. It boots into the KC
Monitor, not into BASIC.

A KIM has no video, sound, storage, clock, joysticks or cartridge slot, so the KIMulator has none either.
[AC6502-EMULATOR](https://github.com/AC6502/AC6502-EMULATOR) emulates the rest of the family.
[docs/MACHINE.md](docs/MACHINE.md) has the memory map, each part, the pad and its codes, and the breadboard.

## Get it

- **In a browser:** open [kimulator.ac6502.org](https://kimulator.ac6502.org/). It boots to the KC Monitor's splash
  and waits, as the real one does. Press **ESC**, on the pad or in the terminal, to start the monitor.
- **On your computer:** download the [latest release](https://github.com/AC6502/AC6502-KIMULATOR/releases/latest):
  the `.dmg` for a Mac with Apple silicon, the `.exe` installer for Windows, or the AppImage or `.deb` for Linux.

The desktop app can also install a `6502-kim` command (Settings → COMMAND LINE). `6502-kim run` opens a KIM with
your own build already loaded, or runs one with no window at all, for scripts, tests and CI.

## Use it

[The KIM chapter of the docs](https://docs.ac6502.org/addons/kim) is the guide: using the keypad, two programs to key
in, and the serial monitor. [The keypad map](https://docs.ac6502.org/reference/keypad-map) is the printable version
of the pad's codes. The reference is in this repository:

- **[docs/APP.md](docs/APP.md):** every control and setting in the app.
- **[docs/COMMAND-LINE.md](docs/COMMAND-LINE.md):** `6502-kim run`, `6502-kim dbg` and `6502-kim attach`, with a
  window or without, and debugging a running machine.
- **[docs/DRIVING.md](docs/DRIVING.md):** driving the machine from an agent or a test script, written to be copied
  into your own project. [examples/](examples/) has the same recipes as scripts, which CI runs.
- **[docs/DEBUG-PROTOCOL.md](docs/DEBUG-PROTOCOL.md):** the JSON-RPC protocol behind `6502-kim dbg`.
- **[docs/EMBEDDING.md](docs/EMBEDDING.md):** putting a KIM in an `<iframe>` on your own web page.

## Build it from source

With [Node.js](https://nodejs.org/) 22 or newer:

```sh
git clone https://github.com/AC6502/AC6502-KIMULATOR.git
cd AC6502-KIMULATOR
npm install
npm run dev     # the desktop app, reloading as you edit
npm test
```

- **[docs/CONTRIBUTING.md](docs/CONTRIBUTING.md):** for anyone changing the KIMulator: the CPU core, the device
  models and breadboard circuits, the files kept identical with AC6502-EMULATOR, the checks and the conformance
  suites, and building the installers. [docs/DESIGN.md](docs/DESIGN.md) is why the code is built the way it is.

## Related

- [AC6502-KIM](https://github.com/AC6502/AC6502-KIM): the hardware this emulates, and the KC Monitor firmware.
- [AC6502-BIOS](https://github.com/AC6502/AC6502-BIOS): the BIOS source. The bundled BIOS is built from its 1.x line.
- [AC6502-PRG](https://github.com/AC6502/AC6502-PRG) and [AC6502-ASM](https://github.com/AC6502/AC6502-ASM):
  templates and example programs to assemble and load.
- [bin2woz](https://github.com/acwright/bin2woz) turns a binary into a Wozmon serial upload, which the app's Paste
  box takes as it is.

## Credits

- CPU implementation adapted from [OneLoneCoder's olcNES](https://github.com/OneLoneCoder/olcNES)
- The HD44780 controller and the 74C922 encoder come forward from AC6502-EMULATOR's own history, where they were written for the VIA-attached versions of the same parts

AC6502 is a family of five 65C02 computers: see [ac6502.org](https://ac6502.org) and
[the family in the docs](https://docs.ac6502.org/family/).

## License

MIT License: see [LICENSE](LICENSE). Issues and pull requests are welcome.
