# Motor Desk: the client's own vehicles as taps (19 December 2026)

Asked for while testing the Motor Desk's "Something changed" path: *"when it's asking me which vehicle was
sold and when it was sold, the data suggests if it's asking for vehicle, we do have access to the vehicle and
the renewal dates."*

The renewal row already holds every vehicle on the policy (make, model, year, registration, cover, value) and
the renewal date. `GIRenewals.gs` now puts them in the chat as tap buttons, the same way `Help868.gs` sends its
own (respond.io `quick_reply`: three show as buttons, more as a pick list of up to ten).

## 1. Code (GIRenewals.gs, Service Questionnaire project)

- `gcm.renWa` act **`ask`**: `ask = sold | value | loan | tp` sends *Which vehicle …?* with each vehicle
  (make, model, registration, renewal date) above the taps, one tap per registration, plus **Not listed**.
  `ask = when` sends **📅 this month · 📅 last month · 📅 Earlier**. Value only offers comprehensive vehicles.
  Buttons go only to the renewal's own mobile, or to `GIR_WA_TEST` in test mode, and only while `GIR_WA` is on.
  Otherwise the reply tells the assistant to ask with a numbered list, as before.
- `act = brief` now gives each vehicle its `reg` and `renews`.
- `act = ai` takes **`soldWhen`** and writes "Sold or no longer theirs: <vehicle> (<month>)" on the renewal's
  answer, so the team sees when it went.

Live after: paste `GIRenewals.gs` into the Service Questionnaire project, then Deploy ▸ Manage deployments ▸
edit ▸ **New version**. Never a New deployment (the URL in respond.io would change).

## 2. Motor Desk (AI agent 76288801): new endpoint "Renewal ask"

Add to the **makeHttpRequest** action, beside Renewal details. Same URL as Renewal details.

- Method POST, header `Content-Type: text/plain`
- Body:
```json
{"act":"ask","action":"gcm.renWa","key":"$contact.rrb_renewal_key","sig":"$contact.rrb_renewal_sig","ask":"$agent.ask","phone":"$contact.phone"}
```
- Data input `ask` (required): sold, value, loan, tp or when.
- Instruction:

> Renewal Key only (CARD BY HAND: list the card's vehicles as numbered options plus Not listed; for when:
> 1. This month 2. Last month 3. Earlier). Call silently, no message first. ask = sold, value, loan or tp puts
> the client's vehicles in the chat as taps; ask = when puts the months as taps. sentToChat true: send nothing,
> wait for the tap. False: ask its question with its options numbered. A registration tap is the option's n:
> use it in sold, tp or values. Not listed: ask *What is its registration?* and put it in changes. A month
> tap is soldWhen; Earlier: ask *Which month and year?*

## 3. Motor Desk: "Renewal answer" endpoint

- Body: add `"soldWhen":"$agent.soldWhen"`
- Data input `soldWhen` (optional): "When the sold vehicle went, e.g. December 2026. Empty if none."

## 4. Motor Desk instruction (kept under the 15,000-character cap: net 21 characters shorter)

| Before | After |
|---|---|
| `1 → which vehicle and when sold.` | `1 → Renewal ask: sold, then Renewal ask: when.` |
| `3 → which vehicle, the value in TT$.` | `3 → Renewal ask: value, then the value in TT$.` |
| `4 → which vehicle; the lender, or the date paid off.` | `4 → Renewal ask: loan, then the lender, or the date paid off.` |
| `7 → which vehicle; third party covers others, never their own vehicle.` | `7 → Renewal ask: tp; third party covers others, never their own vehicle.` |
| `sold = vehicle numbers sold (e.g. 2); tp =` | `sold = vehicle numbers sold (e.g. 2), soldWhen; tp =` |
| `(see d2 on named drivers)` | `(d2)` |
| `Use what it returns. If ok is false:` | `If ok is false:` (Renewal details' own instruction already says it) |
| `you hold the renewal conversation yourself, one question at a time:` | `you hold the renewal conversation yourself:` (STYLE already says one question at a time) |

Order: paste and publish the code first, then add the endpoint and the instruction lines; the other way round
the desk calls an `ask` the live script does not know, and falls back to asking in words.
