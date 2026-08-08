# BoostBounty Brand & Design System

This document is the source of truth for every visual decision in this repository.
If a component or page conflicts with this document, the component is wrong — fix it here first.

## 0. Position

BoostBounty is a **gaming bounty and friend-challenge platform**, not a crypto dashboard.
It should feel like opening a polished mobile game, not a DeFi admin panel.

**Personality:** playful, competitive, rewarding, trustworthy, gaming-first, social.

**Product design language is strongly inspired by the *principles* behind Duolingo's
consumer app** — chunky, rounded, bright, tactile, satisfying feedback, extreme clarity.
This is a design-language reference only.

**Never use:** the Duolingo/Duo name, logo, mascot, characters, proprietary illustrations,
Feather Bold or other proprietary Duolingo fonts, Duolingo trademarks, or literal page
layouts copied from Duolingo. BoostBounty has its own identity, palette, and voice.

**Never look like:** a dark crypto-dashboard, a generic shadcn/admin grey-box UI, a SaaS
settings page. Avoid tiny text, excessive glassmorphism, excessive gradients, and developer
terminology in user-facing copy (no "V1/V2", "tx hash" on the main surface, "commit hash",
"ABI", contract enum names, etc. — those belong in an expandable "Onchain details" section).

## 1. Typography

**Primary font: [Nunito](https://fonts.google.com/specimen/Nunito)** (Google Fonts, OFL
licensed) — a rounded, friendly, legally available sans-serif that gives a similar warm
character to proprietary gamified-app fonts without using any of them.

Loaded via `next/font/google` as `--font-nunito`, applied globally. No secondary font.

| Token | Weight | Use |
|---|---|---|
| `font-black` (900) | Hero headline, big reward numbers, mega stats |
| `font-extrabold` (800) | Section headings, card titles, button labels |
| `font-bold` (700) | Subheadings, status pills, nav links |
| `font-semibold` (600) | Body emphasis, labels |
| `font-medium` (500) | Body text |

Type scale (Tailwind classes, mapped 1:1 — no ad hoc font sizes in components):

- `text-hero` — 56px / 1.05, hero headline (clamps down on mobile)
- `text-display` — 40px / 1.1, page titles
- `text-h1` — 32px / 1.15
- `text-h2` — 24px / 1.2
- `text-h3` — 20px / 1.3
- `text-body-lg` — 18px / 1.5
- `text-body` — 16px / 1.5
- `text-caption` — 14px / 1.4
- `text-micro` — 12px / 1.3, uppercase tracking-wide labels only (e.g. "REWARD")

Never drop below `text-micro`. This product is read from a few metres away by judges.

## 2. Colour System

All colours are design tokens defined once in `frontend/src/app/globals.css` under
`@theme`, exposed as Tailwind utilities (`bg-brand-600`, `text-ink`, `bg-success-500`,
etc.). **No component may hardcode a hex value.** If a colour is needed that isn't a
token, add it to this document and to `globals.css` first.

### Brand — BoostBounty Purple (primary)

Used for primary actions, brand marks, focus rings, the Arcade accent.

| Token | Hex | Use |
|---|---|---|
| `brand-50` | `#F4F0FF` | Tinted backgrounds |
| `brand-100` | `#E9E1FF` | Hover surfaces |
| `brand-200` | `#D3C4FF` | Borders on tinted surfaces |
| `brand-300` | `#B69AFF` | Disabled brand elements |
| `brand-400` | `#9B72FF` | Secondary accents |
| `brand-500` | `#8354FF` | Mid accent |
| `brand-600` | `#6633F0` | **Primary button / brand colour** |
| `brand-700` | `#5024C7` | Primary button pressed edge / hover-dark |
| `brand-800` | `#3D1B99` | Text-on-tint, high contrast brand text |
| `brand-900` | `#2C1370` | Darkest brand, rarely used |

### Semantic functional colours

| Role | Token family | Meaning |
|---|---|---|
| **Success / green** | `success-50…700` | Paid, completed, winnings, approved |
| **Info / blue** | `info-50…700` | Active, joined, in progress |
| **Warning / amber** | `warning-50…700` | Pending, review, evidence needed |
| **Danger / red** | `danger-50…700` | Disputed, failed, destructive actions |

Each family follows the same shape as `brand`: `50`/`100` for tinted backgrounds and
pills, `500` for solid fills, `600` for primary solid buttons/icons, `700` for pressed
edges.

Exact values (also in `globals.css`):

```
success-50 #EAFBF1  success-100 #D3F7E3  success-500 #22C55E  success-600 #16A34A  success-700 #0F7C39
info-50    #EAF2FF  info-100    #D3E4FF  info-500    #3B82F6  info-600    #2563EB  info-700    #1D4ED8
warning-50 #FFF8EA  warning-100 #FFEDC2  warning-500 #F59E0B  warning-600 #D97706  warning-700 #B45309
danger-50  #FFF1F0  danger-100  #FFDAD6  danger-500  #EF4444  danger-600  #DC2626  danger-700  #B91C1C
```

### Neutrals

| Token | Hex | Use |
|---|---|---|
| `bg` | `#FAF8FF` | App background — warm, faintly lavender-tinted white. **Never pure grey.** |
| `surface` | `#FFFFFF` | Card / panel surface |
| `surface-2` | `#F3EFFE` | Secondary surface, hover states, chips |
| `border` | `#E7E1F7` | Default card/input border |
| `ink` | `#211C34` | Primary text — charcoal with a purple undertone, not pure black |
| `ink-muted` | `#6B6580` | Secondary text, captions, metadata |
| `ink-faint` | `#9791AC` | Placeholder text, disabled labels |

### Status → colour mapping (use consistently everywhere)

- **Open / Waiting** → `info` (blue) — something is live and waiting for someone
- **Accepted / In progress** → `info` (blue)
- **Evidence submitted / Needs review** → `warning` (amber)
- **Disputed** → `danger` (red)
- **Approved / Paid / Completed** → `success` (green)
- **Cancelled / Expired** → neutral (`ink-muted` on `surface-2`)

## 3. Spacing, radius, elevation

Chunky and generous. Base spacing unit is 4px; components should default to 16–24px
internal padding, 24–32px gaps between major blocks.

| Token | Value | Use |
|---|---|---|
| `radius-md` | 12px | Inputs, pills-in-cards, small chips |
| `radius-lg` | 16px | Buttons |
| `radius-xl` | 24px | Cards |
| `radius-2xl` | 32px | Hero panels, modals |
| `radius-pill` | 999px | Status pills, badges |

Elevation is built from **pressable edges**, not soft ambient shadow blur:

- Buttons and interactive cards get a solid, flat-coloured "bottom edge" (a darker shade
  of the same hue, ~4px, via `box-shadow: 0 4px 0 0 <shade-700>`), not a blurred drop
  shadow. This is what makes them read as physical/pressable rather than "floating SaaS
  card."
- On `:active` / pressed state, the element translates down (`translateY(2px)`) and the
  bottom edge shrinks to `0 2px 0 0`, so it visually docks into the surface.
- On `:hover` (pointer devices only), lift slightly: `translateY(-1px)`, edge grows to
  `0 5px 0 0`.
- Static cards (non-interactive) use a light ambient shadow only:
  `0 1px 2px rgba(33,28,52,0.04), 0 8px 24px rgba(33,28,52,0.06)`.

## 4. Component language

Primitives live in `frontend/src/components/ui/` and are the **only** way pages build
buttons, cards, badges, inputs, progress flows, and reward displays. Pages must not
redefine these styles inline — extend the primitive with props instead.

### Button (`ui/Button.tsx`)
- Variants: `primary` (brand-600 fill, brand-700 pressable edge), `success`, `danger`,
  `secondary` (surface-2 fill, ink text, border), `ghost` (transparent, brand text).
- Sizes: `lg` (default — 56px tall, `text-h3` weight `font-extrabold`), `md` (48px),
  `sm` (40px, for inline card actions).
- Always `radius-lg`, always the pressable bottom-edge treatment described above.
- Disabled: `opacity-50`, no pressable edge, `cursor-not-allowed`.
- Loading state shows an inline spinner + keeps label ("Waiting for wallet…") rather than
  swapping to a bare spinner — the button should narrate the transaction state (§7).

### Card (`ui/Card.tsx`)
- `radius-xl`, `surface` background, `border` 1.5px border, generous padding (`p-6`
  mobile / `p-7` desktop).
- Optional coloured top accent bar or icon chip for category (Requests=info,
  Bets=brand, Arcade=warning-as-playful-accent — see homepage mode cards) — accent
  communicated via a small icon badge, never by tinting the whole card.
- Status always rendered as a `Badge`/status pill in the top-right of the card header.

### Badge / Status pill (`ui/Badge.tsx`)
- `radius-pill`, `text-micro` uppercase, bold, tinted background (`{color}-100`) with
  matching `{color}-700` text — never a solid fill on a pill (keeps them legible and
  light).

### Input (`ui/Input.tsx` / `ui/Textarea.tsx` / `ui/Select.tsx`)
- 48–56px tall, `radius-md`, `border` 1.5px, `surface` background.
- Focus: border becomes `brand-600` at 2px + a soft `brand-100` focus ring
  (`box-shadow: 0 0 0 4px var(--color-brand-100)`), no browser default outline.
- Label above field, `text-caption font-bold text-ink-muted uppercase tracking-wide`.

### Progress flow (`ui/ProgressFlow.tsx`)
- Renders a lifecycle as connected steps with filled/active/upcoming states — game-like
  checkpoints, not a dev status enum. Filled steps: `success-500` circle + check. Active
  step: `brand-600` circle, pulsing ring. Upcoming: `surface-2` circle, `ink-faint` text.
- Used for: homepage escrow explainer (POST → LOCK → COMPLETE → VERIFY → GET PAID),
  request detail lifecycle (POSTED → ACCEPTED → IN PROGRESS → EVIDENCE → PAID), bet
  detail lifecycle (CHALLENGE SET → OPPONENT JOINED → RESULT SUBMITTED → VERIFIED →
  WINNER PAID).

### Reward display (`ui/RewardDisplay.tsx`)
- Money is the single most visually dominant element on any card. Big number first,
  small uppercase label under it — never inline "Reward: 10 MON" text.
- Structure: `text-display font-black text-{semantic}-700` amount + unit, then
  `text-micro font-bold uppercase tracking-wide text-ink-muted` label beneath
  (`REWARD`, `TOTAL POT`, `PAYOUT`, `STAKE EACH`).
- Colour follows context: reward/pot pending = `brand`, paid/won = `success`.

### Transaction status (`ui/TxStatus.tsx`)
See §7 — polished multi-step states, never a raw "pending..." spinner with no context.

## 5. Motion

Fast and purposeful — under ~250ms for micro-interactions, never decorative slowness.

- **Button press**: `transform` + shadow-edge transition, 100ms ease-out (see §3).
- **Stake/lock confirmed**: a quick scale-pulse (1 → 1.05 → 1) on the confirmation
  badge/icon, 300ms, plus the progress-flow step filling in.
- **Step advance** (worker accepts, evidence submitted, etc.): the active dot in
  `ProgressFlow` slides/fills with a 200ms ease.
- **Payout**: `ui/Celebration.tsx` — a short (~1.2s) confetti burst (canvas or CSS
  particles, brand + success colours) behind a "🏆 +10 MON" toast/panel, then settles.
  Trigger only on genuine confirmed payout events, never speculatively.
- Respect `prefers-reduced-motion`: confetti and press-lift transforms are disabled/
  reduced, state changes still occur instantly without animation.

## 6. Gamified status language

Every lifecycle is presented as checkpoints a player is progressing through, not a
backend enum. Copy is short, present-tense, capitalised as a label.

**Gaming Request lifecycle:** `POSTED → ACCEPTED → IN PROGRESS → EVIDENCE → PAID`
(maps to contract status Open → Accepted → Accepted(evidence pending) → Submitted →
Approved/Resolved)

**Friend Bet lifecycle:** `CHALLENGE SET → OPPONENT JOINED → RESULT SUBMITTED →
VERIFIED → WINNER PAID`

**Arcade (RPS) lifecycle:** `STAKED → OPPONENT JOINED → REVEALING → WINNER PAID`

Disputes break the happy path visually: the flow shows a `danger`-coloured "Disputed"
interrupt instead of advancing to the next step.

## 7. Blockchain presentation

Monad is infrastructure, not the product. Default UI never shows raw chain jargon.

**Inline transaction narration** (`ui/TxStatus.tsx`), shown as the button's own state
or a small inline panel — not a separate developer console:

1. `Waiting for wallet…` (spinner)
2. `Transaction submitted` (spinner)
3. `Confirming on Monad…` (spinner)
4. `✓ Locked on Monad` (success, brief settle animation)

Payout completion uses the celebration treatment: `🏆 Challenge complete` + `+10 MON`.

Every settled transaction has a collapsed **"Onchain details"** disclosure (small,
`ghost` link) that expands to show: network name, tx hash (truncated + copy), contract
address (truncated + copy), block number, and an explorer link. This is the only place
tx hashes / contract addresses / ABI-shaped detail may appear.

## 8. Page-level rules

- **Homepage**: hero is the brand wordmark + tagline, immediately followed by the three
  experience picks presented as large game-mode selections (icon chip, title, one-line
  value prop, big tappable card) — not SaaS feature cards. Escrow flow
  (`POST → LOCK → COMPLETE → VERIFY → GET PAID`) rendered with `ProgressFlow` as a
  standalone visual section.
- **Request / Bet cards**: category + status pill in header row → title → key
  metadata (game/platform or challenge text) → `RewardDisplay` as the dominant visual
  element → secondary metadata (deposit/stake, requester/creator, evidence indicator) →
  primary CTA button pinned to the bottom.
- **Arcade**: move selection uses large tappable icon tiles (🪨/📄/✂️), not a dropdown or
  radio group. Reveal/result moment gets the full `Celebration` treatment on a win.
- **My Activity**: tabs are `Created / Accepted / Needs action / Completed`, each item
  reuses the same Request/Bet/Arcade cards used elsewhere — no separate table/list
  styling. Empty states use `ui/EmptyState.tsx` (icon + friendly copy + CTA), never a
  bare "No data."

## 9. No fake data, ever

Every number, status, address, and timestamp rendered anywhere in the app must come
from a real onchain read (contract state or decoded event log). If there is nothing to
show, render `EmptyState`, never placeholder/sample content.

## 10. Implementation notes

- All tokens above are defined once in `frontend/src/app/globals.css` via Tailwind v4
  `@theme`, and consumed as `bg-brand-600`, `text-success-700`, `shadow-*` utilities,
  etc. Do not duplicate hex values in component files.
- Primitives live in `frontend/src/components/ui/`; feature components compose them.
- Before a page/component is considered done, re-check it against this document
  (colour tokens only, type scale only, spacing scale only, correct status→colour
  mapping, no raw blockchain jargon outside "Onchain details").
