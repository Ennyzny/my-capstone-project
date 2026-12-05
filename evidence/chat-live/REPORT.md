```
# Live check  (2026-12-05T04:14:00.092Z)
Target: https://my-capstone-project-git-feat-streaming-chat-ennyznys-projects.vercel.app
Real model through the real deployment. Nothing is mocked.

## 1. Responses visibly stream token by token (real model)
  indicator after 4 ms; first text 1067 ms; finished 1791 ms (after click)
  text length over time (ms:chars): 111:0  369:0  622:0  876:0  1129:23  1381:117  1633:199
  final reply: "A reed basket is great for storing and transporting everyday items—think groceries, laundry, or picnic supplies. Its natural, breathable material also makes it a handy tote for outdoor activities or as a decorative storage piece at home."
PASS  [stream] thinking indicator shown before the first token  -> 4 ms after click
PASS  [stream] text grows in many small steps  -> 25 distinct lengths
PASS  [stream] text only grows
PASS  [stream] partial reply visible while Stop is still shown  -> 7 chars at 1067 ms

## 2. Generation can be stopped mid-stream without breaking state
PASS  [stop] caught a reply mid-stream and clicked Stop
PASS  [stop] partial reply stays on screen  -> 35 chars kept
PASS  [stop] no more text arrives after Stop  -> still 35 chars 800 ms later
PASS  [stop] reply is marked 'Stopped'
PASS  [stop] input enabled and Send button back
PASS  [stop] after Stop, the next send works and completes  -> reply: "OK."

## 3. Conversation state survives multiple turns (and a refresh)
  turn 2 reply: "Your name is Mira."
PASS  [state] the model uses what the first turn said  -> "Your name is Mira."
PASS  [state] refresh restores the conversation

## 4. API key lives server-side only
PASS  [key] no Groq key pattern in anything the browser sent or received  -> 49 requests and 19 responses inspected for gsk_...
PASS  [key] browser only talked to the app, never to the model API  -> no request to groq.com
PASS  [key] invalid request is rejected before the model  -> HTTP 400 {"error":"Send at least one message."}

## 5. Usable at phone width (375 x 667, touch)
PASS  [phone] no horizontal scroll  -> 375 <= 375
PASS  [phone] input font >= 16px  -> 16px
PASS  [phone] input visible without scrolling the page  -> bottom 607 <= 667
PASS  [phone] a streamed reply ends at the bottom of the view  -> gap to bottom 0px

## Summary: 19/19 checks passed
  PASS  Responses visibly stream token by token  (4/4)
  PASS  Generation can be stopped mid-stream without breaking state  (6/6)
  PASS  Conversation state survives multiple turns  (2/2)
  PASS  API key lives server-side only  (3/3)
  PASS  Usable at phone width  (4/4)
```
