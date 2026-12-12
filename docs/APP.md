# The app

Every control and setting of the desktop app and the web version. The machine they control is described in
[MACHINE.md](MACHINE.md).

## Controls

Terminal and keypad are focusable regions: click one to give it the keyboard,
`Tab` cycles, and a small keyboard badge in the corner of each panel lights on
whichever is holding it. The pad has it at launch — it is the machine, and it is
what the splash is waiting for. Mouse clicks on the pad work whatever has focus.

When the pad is focused it takes `0`–`9`, `A`–`F`, the arrow keys, `Enter` (as
`▲`), `Esc`, `Insert`, `Delete`, `PageUp` and `PageDown`. Double-clicking the LCD
expands it to fill the window; **F11** (or **⌘ Return**) toggles fullscreen.

### Control Bar

| Button | Action |
|---|---|
| **CPU chip** | Load BIOS ROM (`.bin` / `.rom`) — 32 KB, replaces the bundled image |
| **Document$** | Load Binary — raw bytes at an explicit hex address, the type-in card without the typing |
| **▶ / ■** | Run / Stop emulation |
| **↺** | Reset — pulses the CPU RESET line only; RAM is preserved, mirroring the hardware reset button |
| **⏻** | Power Cycle — cold boot that zeroes RAM and clears the terminal |
| **⌨** | Show / hide the on-screen keyboard — see below |
| **Clipboard** | Paste — types text into the machine down the serial line, paced so the ACIA can absorb it. Accepts [bin2woz](https://github.com/acwright/bin2woz) output directly |
| **⚙** | Open / close the Settings panel |

No clock toggle and no mute button. 1 MHz is the standard and 2 MHz is untested on the KIM, so the clock is in Settings with that note beside it, not on the bar; and there is no sound card.

A **KIM / TERM / BREADBOARD** switch appears at the left of the bar when the window is
showing one panel at a time — see *Small windows* below.

### On-screen Keyboard

The **⌨** button raises a 6502 keyboard wired to the serial port: the same 67
keys in the same places as the ACE's, from
[the keyboard chapter](https://docs.ac6502.org/ace/using/keyboard) and
[the keyboard matrix](https://docs.ac6502.org/reference/keyboard-matrix).

A KIM has no keyboard of its own, but this is the board you would wire to its
serial line, and what it puts on that line is what the AB Controller puts on it:
capitals, Shift for the symbols and the number row, `Ctrl`+`A`–`Z` for
`$01`–`$1A`, and nothing at all from `Caps Lock`, `Menu`, `Alt` or `Fn`. Shift
and Ctrl latch — tap to arm for one key, again to lock.

Keys from it go to the terminal, so pressing one moves the keyboard there. The
pad is the machine's own way in and is unaffected.

### Small Windows

Two columns need a window wider than it is tall and big enough in both
directions. Below that — a phone either way up, an iPad in portrait, a short
desktop window — the window shows one panel at a time and the control bar carries
the switch: **KIM** for the display and the pad, **TERM** for the terminal,
**BREADBOARD** for the circuit on the breadboard. The panel showing is the one the keyboard goes to.

In landscape the on-screen keyboard sits beside the panels rather than under
them, and the pad sits beside the display rather than under it: everything in a
window that shape is limited by height, so side by side lets both take that
height instead of splitting it.

The [embed](EMBEDDING.md) does all of the same things, in its own frame rather than
in the window — with the switch offering only the panels its `panels=` asked for.
`controls=none` is the exception: with no bar there is no switch, so such a frame
stacks everything it was given rather than hiding a panel it could not bring back.

### Settings Panel

**FILES** — BIOS ROM, **Keypad Card ROM**, and a binary at an address. The Keypad
Card ROM row is how a freshly built `KC Monitor.bin` gets tested without burning
an AT28C64; it is the machine's own firmware rather than a cartridge, which is
why it lives here and not on the toolbar.

**CPU CLOCK** — 1 MHz, the AC6502 standard, or 2 MHz, which is untested on the KIM, as the panel says. Not a power cycle; saved in the desktop app's settings (a file from before 1.5 starts at 1 MHz), and `--freq` sets it for one launch.

**MACHINE** — whether a serial card is installed in `io5`, and which. Unfitting
it is the supported keypad-only machine, not a broken one. Fitted, it is the
COB's **Serial Card** (the default) or its **Serial Card Pro**, with the one
jumper that card has: `CTS EN` on the Serial Card, `DCD Select` on the Pro. At
**Ground**, where every board is built, the pin is always asserted and the far
end cannot reach it; the Serial Card at ground is the machine every earlier
version emulated. At **Cable** the far end drives it: CTS dropped stops the
transmitter, and DCD dropped turns the receiver off and loses what arrives. The
Pro's CTS always follows the cable, jumper or not. With CTS on the cable and a
far end that is not asserting it, the machine looks dead on the wire — no
banner, no echo — while the keypad and LCD carry on; that is what the board
does. The KC Monitor drops what it cannot send within about 27 ms, so what it
said meanwhile is lost, and it answers normally once CTS returns. With no port
connected the lines are held asserted. Changing the card or its jumper is not a
power cycle. There is no ACE here: its serial is on the ACE board.

**BREADBOARD** — which circuit is wired to `$9400`. Changing it rebuilds the slot
and warm-resets: swapping a breadboard on a running machine is not a thing you do
with the power on.

**SERIAL** — port, baud, data bits, parity, stop bits, connect.
Electron picks from the detected list; the browser opens the Web Serial picker.
Bytes the machine transmits go to the terminal *and* the real port, and bytes
typed into the terminal arrive as bytes from a port would — connect one and both
views show the same traffic. **The port is the far end of the emulated
machine's cable** — where a terminal or another computer would plug into the
board — not a terminal for a real board. The machine does the handshake itself:
its RTS drives the port's RTS line, and the port's CTS, DCD and DSR reach the
card's pins wherever the card wires them to the cable (see MACHINE). The port
opens with no flow control of this computer's own, which would fight the
machine for the RTS line. Before 1.2 the port had its own **Flow Control**
setting; it is gone, and a settings file that has it is migrated once, keeping
everything else.
**Terminal honors RTS** is the far end's manners, for when it has none of its
own: on by default, as a terminal set up for the board should be. Input from
the port and the Paste box waits on its side of the cable while the machine
holds the ACIA's RTS high, and goes in order when RTS drops. RTS is high from
reset until `KernalInit` programs the ACIA, and the KC Monitor raises it again
whenever its receive ring passes `$C0` unread bytes, lowering it below `$80`,
so a long paste waits instead of losing lines out of the middle. Off is a
terminal that ignores RTS: whatever arrives while the ACIA's receiver is off is
lost. It is `--peer-rts` on the command line (formerly `--[no-]flow-control`,
which still works). A settings file from 1.0.11 or earlier is migrated to on
once, because those versions saved the old default with any other change.

**DEBUG SERVER** (Electron only) — starts the JSON-RPC service on a loopback port
so `6502-kim dbg` and `6502-kim attach` can drive *this* window. Off until you
start it; a shipped build never opens a socket on its own. While it runs the
panel shows the connection URL, token included, with a button to copy it —
`6502-kim dbg` and `6502-kim attach` find a local server on their own, so the
URL is for anything else that speaks the protocol.

**COMMAND LINE** (Electron only) — installs the `6502-kim` command on your
`PATH`.

No **STORAGE** and no **JOYSTICK** sections: there is no such hardware. Settings
persist; machine state does not.
