# NOTES: hand-built ARIA components vs. shadcn/ui

Hand-built code is in [src/app/playground/](src/app/playground/) (route `/playground`), with pure keyboard logic in [src/lib/playground/keyboard.ts](src/lib/playground/keyboard.ts). Each component follows its W3C APG pattern. No component libraries.

shadcn was added with `shadcn@latest` (`init`, then `add dialog tabs`). In this version the `base-nova` style is built on **Base UI** (`@base-ui/react` 1.9.0), not Radix. The generated files are `src/components/ui/{dialog,tabs,button}.tsx`. They are thin styling wrappers: all behaviour lives in Base UI, so I read both the wrappers and `node_modules/@base-ui/react/{dialog,tabs}`.

## What I built

| Component | Pattern details |
|---|---|
| `Modal` | `role="dialog"`, `aria-modal`, `aria-labelledby`; focus moves in on open; Tab/Shift+Tab trapped; Escape closes; focus returns to the opener; background made `inert`; body scroll locked; portal to `body` |
| `Tabs` | `tablist`/`tab`/`tabpanel`, `aria-selected`, `aria-controls`/`aria-labelledby`, roving `tabindex`, Left/Right wrap, Home/End, focusable panel; automatic activation |
| `Disclosure` | native `<button>`, `aria-expanded`, `aria-controls`, `hidden` content |

## Verification, and what it does not prove

- Unit tests cover the key logic and, in jsdom with user-event, Tab/Shift+Tab/Escape/arrows/Home/End/Enter/Space, `inert`, and focus return. I broke the code once (removed focus return and the trap wrap) and 6 tests failed, so they can fail.
- **I did not test in a real browser or with a screen reader.** jsdom does not implement real Tab order, so the "keyboard-only" claim rests on the tests plus the code, not on hands on `/playground`. Do that pass before calling this done.

## What shadcn (Base UI) handles that I missed

Each item below was read from the installed source, not assumed.

1. **Dialog description and the accessible-name wiring.** `Dialog.Title` and `Dialog.Description` register their ids with the popup, which sets `aria-labelledby` and `aria-describedby` itself (`DialogPopup.js`). Mine sets `aria-labelledby` only; there is no description slot, so a screen reader hears the title but never the "This cannot be undone" text as the dialog description. Mine also breaks if a consumer forgets the heading, because the `title` prop is the only source of the name.
2. **Configurable focus on open and close.** Base UI takes `initialFocus` and `finalFocus` props. Mine always focuses the first focusable element and always returns to whatever was active at open. Two real gaps: (a) if the opener unmounts while the dialog is open, my `opener.focus()` silently does nothing and focus falls to `body`; (b) for a destructive confirm, focusing the first control (here the input) is not always the safest default. Base UI lets the caller choose.
3. **A `modal` mode.** Base UI's popup supports `modal` true/false/"trap-focus" and runs on Floating UI's `FloatingFocusManager`. Mine is only ever fully modal.
4. **Scroll lock is handled in the library (`useScrollLock`).** Mine sets `body.style.overflow = "hidden"`, which makes the page jump sideways by the scrollbar width on desktop browsers, and it clobbers the value if two dialogs open (the second saves `hidden` as the "previous" value).
5. **Tabs: manual vs automatic activation.** Base UI's `activateOnFocus` defaults to `false`, so arrows move focus and Enter/Space selects. Mine is automatic only. APG allows both, but automatic activation is wrong when panels are expensive to render, and I offer no choice.
6. **Tabs: orientation and `loopFocus` are props.** Base UI sets `aria-orientation="vertical"` and switches to Up/Down for vertical lists, and `loopFocus` can be turned off. Mine hard-codes horizontal and always wraps. (shadcn's wrapper also passes `orientation` through to styling.)
7. **Dialog close affordance.** The shadcn `DialogContent` renders an icon close button with an `sr-only` "Close" label by default (`showCloseButton`). Mine has no always-present close control, so a user who does not know Escape must hunt for a Cancel button the consumer happened to add.

## Things mine does that are fine, or at least equal

- `inert` on siblings of the portal host gives the same net effect as Base UI's `aria-hidden`/`inert` marking for the cases I tested.
- The Disclosure needs nothing beyond a native button; there is no shadcn equivalent to compare against here (not requested).

## Gaps I know about that I did not compare

No nested-dialog stacking, no animation/exit transition (I unmount immediately, so focus return is synchronous), no `prefers-reduced-motion` handling, and no disabled-tab support. I have not checked how Base UI behaves for the last two beyond the `disabled:` styles in the wrapper.

## Install notes

- `shadcn init` rewrote `src/app/globals.css` (added `tw-animate-css`, `shadcn/tailwind.css`, and a large block of oklch theme variables alongside the existing EkoTrstika tokens) and added `lucide-react`, `class-variance-authority`, `cn`, `tw-animate-css` and `shadcn` to dependencies. The generated `cn` import is from the `cn` npm package (repository `shadcn-ui/cn`), re-exported by `src/lib/utils.ts`. Review the globals diff before merging: the new tokens are not wired to the site's existing ones.
