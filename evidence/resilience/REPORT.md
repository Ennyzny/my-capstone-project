```
PASS  [first run] empty chat shows the greeting and starter prompts that go somewhere
PASS  [happy path] starter prompt gets a streamed reply
PASS  [happy path] no console errors or page errors
PASS  [happy path] layout shift while loading and streaming is small (CLS 0.000)
PASS  [happy path] one request carried one message
PASS  [1 offline] designed error says the message was not sent  -> Couldn't reach the assistantYour message wasn't sent. Check your connection and try again.Will resend: “I need a gift”Try again
PASS  [1 offline] says what Try again will resend
PASS  [1 offline] no raw browser error text shown
PASS  [1 offline] retry after reconnecting delivers the reply
PASS  [1 offline] retry resent only the failed message
PASS  [1 offline] the message is not duplicated on screen
PASS  [2 mid-stream kill] says the connection was lost and the text is incomplete  -> Connection lost mid-replyThe text above is incomplete. Check your connection and try again.Will answer again: “LONG answer please”Try again
PASS  [2 mid-stream kill] the partial reply stays readable
PASS  [2 mid-stream kill] retry writes the full reply
PASS  [2 mid-stream kill] the partial text is replaced, not duplicated
PASS  [3 upstream dies] designed error: reply was cut off  -> The reply was cut offSomething went wrong while it was writing. The text above is incomplete.Will answer again: “KILLUP please”Try again
PASS  [3 upstream dies] partial text is kept and marked incomplete
PASS  [3 upstream dies] no provider or stack text reaches the screen
PASS  [3 upstream dies] double-clicking Try again sends exactly one request  -> 1 sent
PASS  [4 rate limit] says to slow down and names the wait  -> Slow down a littleYou've sent a lot of messages. You can try again in 59 seconds.Will resend: “second”Try again in 59s (available in 59 seconds)
PASS  [4 rate limit] Try again is disabled while the wait runs
PASS  [4 rate limit] button shows the countdown
PASS  [5 bad tool JSON] tool card shows a designed error
PASS  [5 bad tool JSON] the bad arguments are not shown
PASS  [5 bad tool JSON] the card offers Try again
PASS  [6 empty reply] not a dead end: 'No reply yet' with a retry
PASS  [7 refresh] an unanswered message still offers a retry after reload
PASS  [8 slow] after 8 s the UI says it is slow and offers Stop
PASS  [8 slow] the reply still arrives and the notice goes away
PASS  [phone chrome-emulated-iphone] no horizontal scroll on a 390 px phone
PASS  [phone chrome-emulated-iphone] Try again is at least 44 px tall  -> 44 px
PASS  [phone chrome-emulated-iphone] the input stays on screen with the error showing
PASS  [phone webkit-iphone] no horizontal scroll on a 390 px phone
PASS  [phone webkit-iphone] Try again is at least 44 px tall  -> 44 px
PASS  [phone webkit-iphone] the input stays on screen with the error showing
PASS  [logs] the server log never contains the API key

Server log lines from the app (redacted by the route):
  [chat] model stream broke: AI_APICallError status=200 message=Failed to process successful response
  [chat] model stream broke: AI_APICallError status=200 message=Failed to process successful response
  [chat] model call failed: AI_InvalidToolInputError status=n/a message=Invalid input for tool scoreLead: AI_JSONParseError: JSON parsing failed: Text: {"purpose": gift, qty. Error message: SyntaxError: Unexpected token 'g', ..."purpose": gift, qty" is not valid JSON

36 of 36 checks passed
```
