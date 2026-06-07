# docs/agents/frontend.md

Read before touching `/mobile`. Parent: [`AGENTS.md`](../../AGENTS.md).

## Stack & layout

- **Expo (SDK 51+)** with **Expo Router** (file-based routing under `app/`).
- **NativeWind** for styling (Tailwind classes via `className`).
- **Supabase JS** for auth + realtime; **axios** (`lib/api.ts`) for backend REST.

```
mobile/app/
├── _layout.tsx          # root layout + auth guard (redirects unauth → welcome)
├── (auth)/              # welcome, signup, onboarding (the 3-listing gate)
├── (tabs)/              # feed, post, notifications, profile + tab bar
└── listing/[id].tsx     # listing detail
mobile/components/       # ListingCard, ReactionBar, DeathClock, DropZoneBanner, VerificationGate
mobile/hooks/            # useAuth, useFeed, useDeathClock
mobile/lib/              # supabase.ts, api.ts, storage.ts
mobile/constants/theme.ts
```

## Conventions

- **Route groups** `(auth)` and `(tabs)` don't affect the URL — they group
  layouts. The root `_layout.tsx` decides which group to show based on auth.
- **Data fetching:** REST reads/writes go through `lib/api.ts` (axios instance
  with the Supabase access token attached via interceptor). Realtime
  subscriptions go through `lib/supabase.ts`. Don't call `fetch` directly.
- **Auth token:** `lib/api.ts` pulls the current session token from Supabase on
  each request. Don't cache tokens by hand.
- **Styling:** NativeWind `className`. Pull colors from `constants/theme.ts`
  (also mirrored in `tailwind.config.js`) — never hardcode hex in components.
- **Verification gating in the UI:** wrap gated features in `<VerificationGate>`.
  Source of truth for `is_verified` and listing count is `useAuth()`.

## Brand colors (`constants/theme.ts` + `tailwind.config.js`)

| Token        | Hex       | Use |
| ------------ | --------- | --- |
| background   | `#FAFAFA` | screen bg |
| foreground   | `#111111` | primary text |
| accent       | `#C8F135` | electric lime — primary CTA |
| accentDark   | `#8FB020` | pressed/hover accent |
| muted        | `#888888` | secondary text |
| card         | `#FFFFFF` | cards |
| border       | `#E5E5E5` | hairlines |
| danger       | `#FF4D4D` | strikes, "X people want this" urgency |

Fonts: heading `SpaceGrotesk-Bold`, body `Inter-Regular`, mono
`JetBrainsMono-Regular`.

## The microcopy bible (this is load-bearing — get it right)

Voice: **casual, self-aware, slightly unhinged broke-college-student humor.
Never mean, never corporate.** lowercase is fine and often better.

| Situation          | ✅ say this                                          | ❌ not this |
| ------------------ | --------------------------------------------------- | ----------- |
| generic error      | "that didn't work lol. try again?"                  | "An error occurred." |
| empty feed         | "nothing here yet. be the change. post your stuff." | "No listings available." |
| loading            | "finding free stuff near you..."                    | "Loading..." |
| suspended account  | "you got suspended bestie. email us if you think this is wrong." | "Account suspended." |
| school not found   | "Hmm, your school isn't on here yet. We're working on it." | "Invalid domain." |
| onboarding gate    | "okay so here's the deal. post 3 free things. then you're in. no cap." | "Complete registration." |
| unlocked           | "You're in. Your account is now fully unlocked 🎉"  | "Verification complete." |

When you write any new user-facing string, match this register. If unsure,
err toward funnier-but-kind.

## Key components (these have real logic, not just scaffolds)

- **`DeathClock.tsx`** — banner pinned atop the feed. Subscribes to the
  `death-clock` realtime channel via `useDeathClock()`. Renders
  `💀 App dies in Xd Xh Xm`, ticking locally every second and re-syncing on
  broadcast. On a new death date it briefly highlights (the number "ticks up").
  Tap → donation screen. Details in `docs/agents/realtime.md`.
- **`ListingCard.tsx`** — photo, title, poster `username` + `give_score` badge,
  time-ago, category pill, `ReactionBar`. `⚡ Drop Zone` badge if
  `is_drop_zone`. If `claim_count > 1`, show "X people want this" in `danger`.
- **`ReactionBar.tsx`** — the emoji strip `💀 🤯 👀 🔥 😭` with optimistic toggle.
- **`DropZoneBanner.tsx`** — shows when a Drop Zone window is active + countdown.
- **`VerificationGate.tsx`** — if `!is_verified`, renders
  "Post [3 − count] more free things to unlock this." + button to `/post`.

## When you add UI (workflow step 8)

Update this doc's component list / microcopy table. New brand string → add it to
the bible so the voice stays consistent across the app.
