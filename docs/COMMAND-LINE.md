# The command line

`6502-kim run` boots a machine with your build output already attached — in the
desktop app, or without a window at all, with its console wired to stdin/stdout.
That covers both ends of the job: seeing a fresh build run, and having a build
script, CI run or AI agent test 6502 code end to end.

```sh
6502-kim run     # boot a KIM, optionally loaded with your build output
6502-kim dbg     # one-shot debug commands against a running emulator
6502-kim attach  # an interactive monitor session
```

The name is `6502-kim`, not `6502`: AC6502-EMULATOR installs that one, both are
expected on the same machine, and they must not collide — including in
`~/.6502-kim/session.json`, where a running KIM publishes its debug port and
token.

Three ways to get the command, in order of convenience:

```sh
# 1. Installed by the app: Settings → COMMAND LINE → Install
6502-kim --version

# 2. From a checkout — always works, and what CI should use
npm run build:cli          # compiles to out/cli/
node out/cli/index.js run --help

# 3. During development
npm run cli -- run --headless --help
```

The shim works because Electron already bundles Node: it runs the app binary with
`ELECTRON_RUN_AS_NODE=1`, so **no Node runtime of your own is needed** and the CLI
can never drift from the app version — it is the same file either way.

## The shortest useful thing

```sh
printf '\x1b0800: A9 41 EA\r0800.0802\r' | 6502-kim run --headless --input-after 'ESC TO START' --max-cycles 12e6
#   KIM MONITOR v1.1
#   --ESC TO START--
#   > 0800: A9 41 EA
#   0800: 00
#   > 0800.0802
#   0800: A9 41 EA
```

The KC Monitor's serial side speaks Wozmon: `0800` examines, `0800.0810` examines
a range, `0800: A9 41` deposits, `0800 R` runs. `R` is a `JSR`, unlike original
Wozmon's `JMP`: a program that ends in `RTS` comes back to a fresh `> ` prompt,
exactly as one launched from the pad's `▲` comes back to the monitor. End it in
`STP` instead when you want the run itself to be what stops the machine.

`--input-after 'ESC TO START'` holds stdin until the splash appears. The firmware
spends its first ~1.8 M cycles probing slots and running the HD44780's four
~41 ms power-on delays, and anything sent during that is swallowed.

Wait on the splash rather than on the `>` prompt. The firmware holds at
`--ESC TO START--` and does not print a prompt until the leading `\x1b` opens the
gate — so `--input-after '>'` would sit forever waiting for output that only the
input it is holding can produce.

## With a window, or without

```sh
6502-kim run --bin 0x0800=build/counter.bin            # in the app
6502-kim run --headless --bin 0x0800=build/counter.bin # no window: a byte stream
```

The machine flags are the same either way — `--rom`, `--card-rom`, `--bin`,
`--freq` (`1` or `2`, MHz), `--breadboard`, `--no-serial-card`, `--serial-card` (`standard` or `pro`) with its
jumper `--cts` or `--dcd` (`ground` or `cable`), `--baud`, `--peer-rts`
(`honor` or `ignore`; the spelling `honour` and the older `--[no-]flow-control`
still work), `--pause`, `--debug`, `--symbols`. `--serial-card ace` is refused:
the ACE's serial is on the ACE board.
What differs is everything that only makes sense for one of them: `--fullscreen`,
`--detach`, `--serial <port>` and `--serial-config` for a window
(`--serial-flow` is still accepted there, deprecated and ignored); `--realtime`, `--max-cycles`,
`--timeout`, `--exit-on`, `--input-after`, `--lcd` and `--json` for headless.
Flags from the wrong column are refused with the reason.

`--serial <port>` puts the machine's serial port on a real one. To test that from a script, wire two USB-serial
adapters together, open one with `--serial` and the other from the script. Allow for the adapters: they deliver each
write about half a second late, so a script that reads back sooner sees nothing, and that looks like a failure when
it is not. Nothing needs DTR or RTS asserted.

`--rom` takes a 32 KB BIOS in place of the bundled one, which is the KIM's stock
BIOS 1.x. A BIOS 2.x ROM works too, as it does on a real KIM: the KC Monitor
calls only `InitSC` and `KernalInit`, at the same addresses in both.

```sh
# The keypad-only machine, with the panel printed to stderr as it changes.
6502-kim run --headless --no-serial-card --lcd --max-cycles 5e6
#   +----------------+
#   |KIM MONITOR v1.1|
#   |--ESC TO START--|
#   +----------------+

# The LED breadboard on the bus, with the DOCS counter already loaded.
6502-kim run --headless --breadboard led-latch --bin 0x0800=counter.bin

# A freshly built KC Monitor, without burning an AT28C64.
6502-kim run --card-rom "build/KC Monitor.bin"
```

There is no `--cart`, no `--prg`, no `--cf`, no `--nvram` and no `--rtc`. The last
one is worth its own sentence: it existed to pin the one input AC6502-EMULATOR's
engine read from the host clock, and a KIM has no clock card to read one, so
**every headless run here is already reproducible**.

## Debugging a running machine

`6502-kim run --headless --debug` — or **Settings → DEBUG SERVER → Start** in the
desktop app — serves JSON-RPC over a loopback port. Every `dbg` command then needs
no arguments:

```sh
6502-kim dbg regs
6502-kim dbg mem 0x0800 32                  # spaces: cpu / ram / rom / card
6502-kim dbg disasm MonitorLoop 20          # symbols work anywhere an address does
6502-kim dbg break SerProcess --condition 'A == $52'
6502-kim dbg key 0 8 0 0                    # key an address into the monitor
6502-kim dbg key --list                     # the pad, with every encoder code
6502-kim dbg lcd                            # the two lines, as the panel shows them
6502-kim dbg send '0800: 5A\r' --wait '\r'  # over the serial console
6502-kim dbg send '0800\r' --wait 'EA' --since 4096  # ... from a cursor you already hold
6502-kim dbg runcycles 500000               # an exact cycle budget
6502-kim dbg state save ready.state         # snapshot the whole machine
6502-kim dbg state load ready.state         # ... and restore it in ~1 ms

6502-kim attach                             # the same commands, interactively
```

Each `dbg` invocation is a separate process that connects, calls, prints and
exits, so there is no session to manage — which is what makes this usable from a
shell script or an agent. Exit codes carry the outcome (`0` ok, `1` error, `2`
timed out, `3` no emulator, `4` breakpoint hit), and `--json` gives the raw result.

There is no `screen` family and no `input` family: this machine has a 16×2 panel
and a 24-key pad instead of a video card, a keyboard and joysticks, so `lcd` and
`key` stand where those did.

The server is **off unless asked for**, binds loopback, requires a token off
loopback, and refuses any request carrying a browser `Origin` — a loopback port is
reachable from every page the user has open. See
[DEBUG-PROTOCOL.md](DEBUG-PROTOCOL.md#security).

Further reading:

- **[DRIVING.md](DRIVING.md)** — how to drive the machine from an agent
  or a test script, written to be copied into your own 6502 project
- **[DEBUG-PROTOCOL.md](DEBUG-PROTOCOL.md)** — the JSON-RPC reference
- **[examples/](../examples/)** — runnable scripts, exercised by CI

## Notes

- **The splash waits for `ESC`, and only `ESC`.** `--ESC TO START--` means it on
  both consoles — the pad's `ESC` key and a `\x1b` on the wire do the same thing,
  either one starts both, and no other key or byte does anything. Whatever was
  typed or pressed at the splash is discarded when the gate opens, so nothing
  sent early can execute later.
- **No prompt means no parser.** The `> ` appears only once the gate is open.
  Treat it as the ready signal it now is, and gate on the splash text if you are
  the one holding back the `ESC`.
- **Don't type at a machine that hasn't booted.** Input delivered before the
  firmware has a console sits unread in the ACIA and blocks everything behind it.
  Use `--input-after <regex>`, or boot with `--pause` and buy the boot in cycles.
- **Input is paced at the serial line rate**, measured in emulated cycles rather
  than wall time, so it lands at the same point in the program on any host. Pacing
  alone would not make a long paste safe — the KC Monitor handles each deposit line
  while the next is arriving — which is why the monitor stops the far end with RTS
  instead. With flow control on, a paste arrives whole at 19,200 baud.
- **RTS/CTS flow control is on by default; `--peer-rts ignore` turns it off**
  (formerly `--no-flow-control`, which still works).
  Input waits while the machine holds the ACIA's RTS high and resumes in order when
  RTS drops; nothing is dropped. RTS is high from reset until `KernalInit` writes
  `$09`, so input sent that early waits for it; after that the KC Monitor raises it
  whenever its receive ring passes `$C0` unread bytes and lowers it again below
  `$80`. Off is a terminal that ignores RTS: input that reaches the ACIA while
  its receiver is off (command register bit 0 clear, as after a reset) is lost, as
  on the board. Firmware that raises RTS and never lowers it stalls with flow
  control on, as it would at a terminal.
- **The ACIA is an R6551.** After a reset its command register is `$00`, which
  disables the receiver, the transmitter and its interrupts; a program that drives
  the ACIA directly must write it first. Bits 3-2 at `00` raise RTS *and* turn the
  transmitter off, so a byte written then is never sent and TDRE never sets: a
  program that raises RTS to hold input off and then prints hangs, here and on the
  board. Status bits 6 and 5 (DSR, DCD) read 0, the pins held low as the Serial
  Card holds them.
- **Keys are paced too, and never released.** Give a whole sequence to one
  `dbg key` call: the encoder latches one code, and the interrupt handler's read is
  what makes room for the next.
- **`runcycles` is exact; `wait --cycles` is "at least".** Only the first belongs
  under a byte-for-byte comparison — see
  [04-deterministic-run.sh](../examples/04-deterministic-run.sh).
