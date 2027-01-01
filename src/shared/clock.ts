/**
 * PHI2, the CPU clock: 1 MHz, the AC6502's standard, or 2 MHz.
 *
 * The KIM is drawn and built for 1 MHz, and programs are written for it. With
 * the RAM its parts list orders, it has run the bench tests clean at 2 MHz too
 * (AC6502-KIM's `Bench/LOG.md`, 2026-12-15 and 2027-01-01). So this emulator
 * offers 2 MHz as a Setting with a note beside it, and on the command line, but never on the control bar, as AC6502-EMULATOR does
 * (`src/shared/clock.ts` there).
 *
 * The note names the machine, the KIM, and nothing below it: no board, PCB,
 * revision or part. This emulator represents the KIM, not a particular build of
 * it, and build notes belong in each board's own documentation (owner,
 * 2026-11-21).
 */
export const CLOCK_1MHZ = 1_000_000
export const CLOCK_2MHZ = 2_000_000

/** The clocks a machine can run at, in Hz. */
export const CLOCK_FREQUENCIES: readonly number[] = [CLOCK_1MHZ, CLOCK_2MHZ]

export const DEFAULT_FREQUENCY = CLOCK_1MHZ

/** What the Settings panel, `--help` and the docs say beside the choice. */
export const CLOCK_NOTE =
  '1 MHz is the AC6502 standard, and programs are written for it.'

/** True for a clock this emulator runs at. */
export function isClockFrequency(value: unknown): value is number {
  return typeof value === 'number' && CLOCK_FREQUENCIES.includes(value)
}

/**
 * `1`, `2`, `1MHz`, `2 MHz`, `1000000` or `2_000_000` as Hz, or null for
 * anything else. The command line, `dbg config` and an embed's `freq=` all read
 * it this way.
 */
export function readClockText(text: string): number | null {
  const normalized = text.trim().toLowerCase().replace(/[\s_]/g, '')
  if (normalized === '1' || normalized === '1mhz') return CLOCK_1MHZ
  if (normalized === '2' || normalized === '2mhz') return CLOCK_2MHZ
  const value = Number(normalized)
  return isClockFrequency(value) ? value : null
}

/** `1 MHz` or `2 MHz`. */
export function describeClock(frequency: number): string {
  return `${frequency / 1e6} MHz`
}
