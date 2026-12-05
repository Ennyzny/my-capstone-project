```
# /chat evidence run  (2026-12-05T03:30:03.640Z)
App: next start :3199 (production build). Upstream: local fake Groq-compatible server :4010.
The fake upstream sends 1.2 s of "thinking" silence, then one token every 90 ms.

## 1. Responses visibly stream token by token
  thinking indicator seen after 2 ms; first text at 1558 ms after click
  text length over time (ms:chars): 306:0  494:0  681:0  869:0  1056:0  1245:0  1433:0  1621:8  1809:15  1998:31  2186:40  2375:51  2565:62
PASS  [stream] thinking indicator shown before first token  -> 2 ms after click, no text yet
PASS  [stream] text arrives in many small steps, not one block  -> 15 distinct lengths observed
PASS  [stream] text only grows (never flickers back)
PASS  [stream] partial reply visible while still generating  -> 5 chars at 1558 ms, Stop still shown
PASS  [stream] indicator -> first token handoff has no empty frame  -> 15 DOM states recorded, 0 with neither dots nor text; dots gone in same commit as first text: true

## 2. Generation can be stopped mid-stream without breaking state
PASS  [stop] partial reply stays on screen after Stop  -> "Reed is a fast growing wetland ..." (31 chars)
PASS  [stop] no more text arrives after Stop  -> length stayed 31 for 500 ms more
PASS  [stop] reply is marked 'Stopped'
PASS  [stop] input enabled and Send button back
PASS  [stop] upstream request was cancelled (not left running)  -> upstream connection closed 3 ms after click; it had sent 6/14 tokens
PASS  [stop] after Stop, the next send works and completes  -> reply: "Reed is a fast growing wetland plant. I received 5 messages ..."
PASS  [stop] next request carries the partial reply as history  -> roles sent upstream: user,assistant,user,assistant,user

## 3. Conversation state survives multiple turns (and a refresh)
  turn 3 reply: "Your name is Mira, as you told me earlier. I can see 5 messages of history."
PASS  [state] each turn sends the whole history (1, 3, 5 messages)  -> messages per request: 1, 3, 5
PASS  [state] turn 3 can use what turn 1 said  -> fake model reads the name from the history the app sent
PASS  [state] refresh restores the conversation

## 4. API key lives server-side only
PASS  [key] key is not in any request the browser made  -> 56 browser requests inspected (urls, headers, bodies)
PASS  [key] key is not in any HTML/JS/JSON the server sent  -> 44 responses inspected
PASS  [key] key is not in the built client bundle  -> 28 files in .next/static scanned
PASS  [key] the server DID use the key upstream  -> all 6 upstream calls carried the Authorization header (server-side)
PASS  [key] browser talks only to /api/chat, never to the model API  -> browser POSTed to /api/chat
PASS  [key] invalid request is rejected without calling the model  -> HTTP 400 {"error":"Send at least one message."}

## 5. Usable at phone width (375 x 667, touch, mobile UA)
PASS  [phone] no horizontal page scroll  -> scrollWidth 375 <= 375
PASS  [phone] input font >= 16px (iOS does not zoom on focus)  -> 16px
PASS  [phone] Send and input are 44px+ tap targets  -> Send 80x44, input height 46
PASS  [phone] starter chips are 44px+ tap targets  -> heights: 44, 44, 44
PASS  [phone] input is inside the viewport (not hidden below the fold)  -> input bottom 607 <= 667
PASS  [phone] while streaming at the bottom, view follows new text  -> scrollTop 183 -> 303, gap to bottom 0/0px
PASS  [phone] scrolling up mid-stream releases the pin (no snap back)  -> still streaming: true; scrollTop 29 -> 29 over 1.2 s while text grew 386 -> 600 chars
PASS  [phone] 'Jump to latest' button appears
PASS  [phone] 'Jump to latest' returns to the bottom and resumes following  -> gap to bottom 0px
PASS  [phone] Stop works by touch and Send returns

## 6. Abuse limit: 10 requests per minute per client IP
PASS  [limit] first 10 requests from one IP are accepted  -> statuses: 200,200,200,200,200,200,200,200,200,200
PASS  [limit] 11th request is answered 429 with Retry-After  -> HTTP 429, Retry-After 59s, body {"error":"Too many requests. Please wait 59 seconds and try again."}
PASS  [limit] the blocked request never reached the model  -> 10 upstream calls for 11 requests
PASS  [limit] a different IP is not affected  -> HTTP 200
PASS  [limit] visitor sees a clear message, not a generic error  -> "Too many requests. Please wait 57 seconds and try again. Try again"
PASS  [limit] their message stays and input remains usable

## Summary: 37/37 checks passed
  PASS  Responses visibly stream token by token  (5/5)
  PASS  Generation can be stopped mid-stream without breaking state  (7/7)
  PASS  Conversation state survives multiple turns  (3/3)
  PASS  API key lives server-side only  (6/6)
  PASS  Usable at phone width  (10/10)
  PASS  Abuse limit (429 after 10 requests/min per IP)  (6/6)
```
