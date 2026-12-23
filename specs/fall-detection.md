# Fall detection: screen text and next steps (owner: 1, sensor and countdown: 3, checked by: 5)

Rules: nothing calls or texts anyone without a tap. The phone cannot tell how badly someone is hurt, so the screen never says it can. Off by default; the user turns it on in Settings.

## Settings switch
| key | EN | DE |
|---|---|---|
| fd.setting | Fall alert | Sturz-Alarm |
| fd.settingSub | If the phone senses a hard fall, it asks if you're OK. It never calls or texts anyone by itself. | Erkennt das Handy einen harten Sturz, fragt es, ob alles in Ordnung ist. Es ruft oder schreibt nie von selbst. |
| fd.limits | It can miss real falls and react to a dropped phone. Don't rely on it alone. | Es kann echte Stürze übersehen und auf ein heruntergefallenes Handy reagieren. Nicht allein darauf verlassen. |

## Screen 1: the check (shown with sound + vibration, 30 s countdown)
| key | EN | DE |
|---|---|---|
| fd.title | Did you fall? | Bist du gestürzt? |
| fd.ok | I'm OK | Mir geht's gut |
| fd.help | I need help | Ich brauche Hilfe |
| fd.countdown | If nobody taps within {s} s, the alarm gets louder and the screen stays on so people nearby notice. | Tippt niemand innerhalb von {s} s, wird der Alarm lauter und der Bildschirm bleibt an, damit Menschen in der Nähe es bemerken. |

"I'm OK": close, short vibration, back to where they were. Log nothing outside the phone.

## Screen 2: no tap after the countdown (alarm mode)
Keep screen on, loud repeating beep + flashing screen, Medical ID visible (if filled in).
| key | EN | DE |
|---|---|---|
| fd.alarmTitle | This person may have fallen | Diese Person ist möglicherweise gestürzt |
| fd.alarmSub | If you found them: tap below for what to do. | Falls du sie gefunden hast: unten tippen für die nächsten Schritte. |
| fd.call | Call {NUM} | {NUM} anrufen |
| fd.medId | Show Medical ID | Notfallpass zeigen |
| fd.firstAid | What to do now | Was jetzt zu tun ist |
| fd.stop | Stop alarm | Alarm beenden |

"What to do now" opens flow `unresponsive` at `safe` (it already covers responding / not responding / breathing / CPR).

## Screen 3: "I need help"
| key | EN | DE |
|---|---|---|
| fd.helpTitle | Getting help | Hilfe holen |
| fd.call | Call {NUM} | {NUM} anrufen |
| fd.contact | Call {name} | {name} anrufen |
| fd.sms | Text {name} my location | {name} meinen Standort schicken |
| fd.smsBody | I fell and need help. My location: {geo} (sent from my emergency app) | Ich bin gestürzt und brauche Hilfe. Mein Standort: {geo} (gesendet aus meiner Notfall-App) |
| fd.noGps | Location not available. Describe where you are. | Standort nicht verfügbar. Beschreibe, wo du bist. |
| fd.stay | Don't get up quickly. If you hit your head, feel dizzy, or have pain in your neck or back, stay still and call {NUM}. | Nicht schnell aufstehen. Bei Kopfstoß, Schwindel oder Schmerzen in Nacken oder Rücken liegen bleiben und {NUM} anrufen. |
| fd.loud | Make noise | Laut machen |

Each call/text button opens the phone dialer or SMS app pre-filled; the person still presses send there. Contacts come from the Medical ID (max 3). "Make noise" = repeating beep + torch strobe until tapped.

Sources: ERC Guidelines 2021 first aid (head and spinal injury: limit movement); DRK Erste Hilfe.
In an emergency call 112.
