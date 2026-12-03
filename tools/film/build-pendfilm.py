#!/usr/bin/env python3
"""Draw the HELP 868 launch film's page (1080x1920, for the branch's WhatsApp group) from its lines and voice timing.

    python3 build-h868film.py <out.html>

Asked for on 4 November 2026 ("a launch video for our site to shout out what's app agents ... like a video like
this", a promo with big moving headlines and chat bubbles popping in). Ten scenes, one per line of
pend-lines.json, timed from the audio (pend-timing.json: each clip's length and every word's start), so every
reveal lands on the word that names it. The page keeps render.js's contract: SC, go(n), paused, timer, .act on the
live scene, .out on the one handing over, .cnt counters, the drifting background as .grain.

Nothing on screen is a real client: the names, the policy line and the reference are made up. Never put a real
client name, number or reference in an MP4 at a public URL. The reference shown is a made-up pattern.
Captions are burned over the frame by the mixer (capmode over), so the scenes keep the bottom fifth clear.
"""
import base64, json, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'pendfilm.html')
LINES = json.load(open(os.path.join(HERE, 'pend-lines.json')))
TIMF = os.path.join(HERE, 'pend-timing.json')
if os.path.exists(TIMF):
    TIM = [{'clip': int(x['len'] * 1000), 'words': [[int(w[0] * 1000), w[1]] for w in x['words']]} for x in json.load(open(TIMF))['lines']]
else:   # a layout preview only: words spread evenly, 0.34 s apart
    TIM = []
    for t in LINES:
        ws = t.split()
        TIM.append({'clip': int(len(ws) * 340 + 400), 'words': [[i * 340, w] for i, w in enumerate(ws)]})
OFF, AIR = 400, 1150
D = [OFF + t['clip'] + AIR for t in TIM]
D[0] += 500
D[-1] += 3000


def at(n, word, k=1, plus=0):
    """The millisecond inside scene n at which the k-th word starting with `word` is spoken."""
    want = word.lower()
    seen = 0
    for ms, t in TIM[n]['words']:
        w = ''.join(ch for ch in t.lower() if ch.isalnum() or ch in "'-")
        if w.startswith(want):
            seen += 1
            if seen == k:
                return OFF + ms + plus
    raise SystemExit(f'scene {n + 1}: no word "{word}" ({k})')


def b64(path, mime):
    return f'data:{mime};base64,' + base64.b64encode(open(path, 'rb').read()).decode()


FONT = b64(os.path.join(HERE, 'fonts', 'Inter-var.woff2'), 'font/woff2')
MARK = b64(os.path.join(ROOT, 'help868', 'mark.svg'), 'image/svg+xml')

WA = ('<svg viewBox="0 0 24 24" class="wa"><path d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.25A9.5 9.5 0 1 0 12 2.5z"/>'
      '<g transform="translate(6.3 6.3) scale(.5)"><path stroke-width="3.4" fill="#fff" d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></g></svg>')

ICON = {
    'ok': '<path d="M5 12.5l4.2 4.2L19 7"/>',
    'x': '<path d="M7 7l10 10M17 7L7 17"/>',
    'user': '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    'desk': '<path d="M3 10h18M5 10v9M19 10v9M8 6h8l2 4H6z"/>',
    'doc': '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    'share': '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
    'clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    'chat': '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    'bot': '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16.5h6"/>',
    'mail': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    'lock': '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
}


def ico(k):
    return f'<svg viewBox="0 0 24 24" class="ic">{ICON[k]}</svg>'


def words(text, base, step=80, cls='w'):
    return ' '.join(f'<span class="{cls}" style="animation-delay:{base + i * step}ms">{w}</span>' for i, w in enumerate(text.split(' ')))


def head(kicker, title, base=250):
    return f'<p class="kick" style="animation-delay:{base}ms">{kicker}</p><h1>{words(title, base + 120)}</h1>'


def bub(who, text, t, cls=''):
    return f'<div class="b {who} {cls}" style="animation-delay:{t}ms">{text}</div>'


def chatwin(inner, title='HELP 868', sub='Ricky Rampersad Branch'):
    return (f'<div class="phone fl"><div class="topbar">{WA}<span><b>{title}</b><small>{sub}</small></span></div>'
            f'<div class="chat">{inner}</div></div>')




random.seed(868)
scenes = []

def btns(items, t0, step=160, hot=None, hot_t=0):
    out = ''
    for i, x in enumerate(items):
        c = 'btn hot' if x == hot else 'btn'
        st = f'animation-delay:{t0 + i * step}ms'
        if x == hot:   # the inline delay sets every animation's delay: give the highlight its own
            st = f'animation-delay:{t0 + i * step}ms,{max(hot_t, t0 + i * step + 500)}ms'
        out += f'<li class="{c}" style="{st}">{x}</li>'
    return f'<ul>{out}</ul>'

def cnt(to, t, cls=''):
    return f'<span class="cnt {cls}" data-to="{to}" data-at="{t}">{to}</span>'

# 1 hook: the old way struck out, one message
n = 0
scenes.append(f"""
<div class="center">
  <div class="logo" style="animation-delay:150ms"><span class="ring"></span><span class="ring r2"></span>{WA}</div>
  <h1 class="huge" style="font-size:100px">{words('Pendings. One message.', 300, 150)}</h1>
  <div class="oldrow">
    <span class="ot" style="animation-delay:{at(n, 'phone')}ms">{ico('clock')}Phone calls</span>
    <span class="ot" style="animation-delay:{at(n, 'emails')}ms">{ico('mail')}Emails</span>
    <span class="ot" style="animation-delay:{at(n, 'waiting')}ms">{ico('clock')}Waiting</span>
  </div>
  <div class="pill live" style="animation-delay:{at(n, 'one') + 100}ms"><i></i>Live from today · HELP 868</div>
</div>""")

# 2 the pain: digging
n = 1
JUNK = [('Sheet', 'Pendings_final_v7.xlsx', -250, 40, -8, 'doc'), ('Email', 'Re: Re: any update?', 230, 120, 7, 'mail'), ('Missed call', 'Underwriting · 2 missed', -180, 360, 5, 'clock'),
        ('Note', 'who has this one??', 220, 520, -6, 'chat'), ('Email', 'Fw: requirement received?', -220, 700, 6, 'mail'), ('Sheet', 'Tab 3 · filter · sort', 200, 880, -5, 'doc')]
junk = ''.join(f'<div class="jk" style="--x:{x}px;--y:{y}px;--r:{r}deg;animation-delay:{at(n, w) + 60 * i}ms">{ico(ic)}<span><small>{a}</small><b>{b}</b></span></div>'
               for i, ((a, b, x, y, r, ic), w) in enumerate(zip(JUNK, ['which', 'who', 'reply', 'dig', 'sheets', 'calls'])))
scenes.append(f"""
<div class="center">
  <p class="kick" style="animation-delay:150ms">The old way</p>
  <h1 style="font-size:86px">{words('Hours of digging.', 260, 150)}</h1>
  <div class="jkstage">{junk}<div class="qm" style="animation-delay:{at(n, 'who')}ms">?</div></div>
</div>""")

# 3 my pendings, with counters
n = 2
CASES = [('Pat Sample', 'Policy ···0000', 12, 'Guardian', 'g'), ('Ria Example', 'Policy ···1111', 8, 'Client', 'c'), ('Sam Demo', 'Policy ···2222', 21, 'You', 'y')]
rows = ''.join(f'<div class="pc {k}" style="animation-delay:{at(n, "case") + 260 * i}ms"><b>{a}</b><small>{b}</small><span><em>{cnt(d, at(n, "days") + 260 * i)} days</em><u>{who}</u></span></div>' for i, (a, b, d, who, k) in enumerate(CASES))
scenes.append(f"""
<div class="center">
  {head('Sample · made-up clients', 'Send: My pendings.')}
  {chatwin(bub('out', 'My pendings', at(n, 'send')) +
           f'<div class="b in pcl" style="animation-delay:{at(n, "case")}ms"><b>Your pendings</b>{rows}</div>', 'Pending Desk', 'HELP 868')}
  <div class="speed" style="animation-delay:{at(n, 'seconds')}ms">{ico('clock')}<span>In seconds</span></div>
</div>""")

# 4 donut: who is holding it up
n = 3
R = 150; C = 2 * 3.14159265 * R
def arc(frac, off, col, t):
    return f'<circle class="arc" cx="200" cy="200" r="{R}" stroke="{col}" style="--len:{C * frac:.1f};--c:{C:.1f};--off:{-C * off:.1f};animation-delay:{t}ms"/>'
donut = (arc(.2, 0, '#ff7a6e', at(n, 'you')) + arc(.3, .2, '#f0b429', at(n, 'client')) + arc(.5, .5, '#25D366', at(n, 'guardian')))
scenes.append(f"""
<div class="center">
  {head('At a glance', 'Who is holding it up?')}
  <div class="dn">
    <svg viewBox="0 0 400 400" class="donut"><circle cx="200" cy="200" r="{R}" class="trk"/>{donut}</svg>
    <div class="dnc"><b>{cnt(10, at(n, 'colour'))}</b><small>open cases</small></div>
  </div>
  <div class="leg">
    <div class="lg y" style="animation-delay:{at(n, 'you')}ms"><i></i>You<span>2</span></div>
    <div class="lg c" style="animation-delay:{at(n, 'client')}ms"><i></i>The client<span>3</span></div>
    <div class="lg g" style="animation-delay:{at(n, 'guardian')}ms"><i></i>Guardian<span>5</span></div>
  </div>
</div>""")

# 5 old way vs one tap
n = 4
steps = ['Find the email', 'Find the thread', 'Copy everyone', 'Write it, hope']
srows = ''.join(f'<div class="stp" style="animation-delay:{t}ms"><i>{i + 1}</i>{s}</div>' for i, (s, t) in enumerate(zip(steps, [at(n, 'email'), at(n, 'thread'), at(n, 'copy'), at(n, 'hop')])))
scenes.append(f"""
<div class="center">
  {head('The old way vs now', 'One tap.')}
  <div class="vs">
    <div class="oldc" style="animation-delay:{at(n, 'before')}ms"><small>The old way · about 20 minutes</small>{srows}<div class="xx" style="animation-delay:{at(n, 'now') - 150}ms"></div></div>
    <div class="newc" style="animation-delay:{at(n, 'now')}ms"><span class="big">Chase now<u class="tapx" style="animation-delay:{at(n, 'tap') + 500}ms"></u></span><small>About 10 seconds</small></div>
  </div>
</div>""")

# 6 the thread, with dates
n = 5
scenes.append(f"""
<div class="center">
  {head('The last correspondence', 'Same thread. Every date.')}
  <div class="thr fl">
    <div class="tm old" style="animation-delay:{at(n, 'finds') - 200}ms"><small>Earlier · Underwriting</small>Re: Pat Sample · Policy ···0000</div>
    <div class="tm old" style="animation-delay:{at(n, 'email')}ms"><small>The last email on the case</small>Requirement received, under review.</div>
    <div class="tm new" style="animation-delay:{at(n, 'replies')}ms"><small>New reply · sent by HELP 868</small>Our agent asked about this case through the branch's digital service channel and has not yet had feedback. Could you update us?
      <div class="cc"><span style="animation-delay:{at(n, 'copied')}ms">Agent</span><span style="animation-delay:{at(n, 'copied') + 200}ms">Support</span><span style="animation-delay:{at(n, 'copied') + 400}ms">Branch</span></div>
    </div>
  </div>
  <div class="tl"><i></i>
    <span style="animation-delay:{at(n, 'dates')}ms"><b>12 Nov</b>Submitted</span>
    <span style="animation-delay:{at(n, 'dates') + 350}ms"><b>18 Nov</b>Last email</span>
    <span style="animation-delay:{at(n, 'dates') + 700}ms"><b>3 Dec</b>Chased</span>
  </div>
</div>""")

# 7 guardrails
n = 6
G = [('Waiting on you? We ask, we do not chase', at(n, 'ask')), ('Pick a day. A reminder that morning', at(n, 'pick')), ('Never twice in two working days', at(n, 'twice')), ('No bulk sends. One case at a time', at(n, 'never') + 40)]
grows = ''.join(f'<div class="gr" style="animation-delay:{t}ms"><svg viewBox="0 0 24 24" class="gt"><path d="M5 12.5l4.2 4.2L19 7" style="animation-delay:{t + 200}ms"/></svg><span>{a}</span></div>' for a, t in sorted(G, key=lambda x: x[1]))
scenes.append(f"""
<div class="center">
  {head('Built-in guard rails', 'Never chased by mistake.')}
  <div class="shield fl"><svg viewBox="0 0 100 116"><path d="M50 4l42 16v34c0 28-18 48-42 58C26 102 8 82 8 54V20z" class="sh"/></svg>{ico('lock')}</div>
  <div class="grs">{grows}</div>
  <div class="days">{btns(['Tomorrow', 'In 3 days', 'Next week'], at(n, 'pick') + 200, 180, 'In 3 days', at(n, 'remind'))}</div>
</div>""")

# 8 the client
n = 7
scenes.append(f"""
<div class="center">
  {head('Waiting on the client?', 'Three taps. No scrolling.')}
  {chatwin(f'<div class="b in menu" style="animation-delay:{at(n, "client")}ms">{btns(["💬 Spoke to client", "📅 Booked", "🆘 Need help"], at(n, "client") + 150, 140, "💬 Spoke to client", at(n, "spoke") + 300)}</div>' +
           bub('in', '<b>What did the client say?</b>', at(n, 'said') - 200) +
           f'<div class="b in menu" style="animation-delay:{at(n, "said")}ms">{btns(["✅ Client did it", "⏳ Awaiting client", "📵 Can't reach them"], at(n, "said") + 150, 160, "⏳ Awaiting client", at(n, "three") + 200)}</div>', 'Pending Desk', 'HELP 868')}
  <div class="tg ok mailtag" style="animation-delay:{at(n, 'optional') - 100}ms">{ico('ok')}<span>Optional: carry on any time</span></div>
</div>""")

# 9 ask support: the case goes with its history
n = 8
scenes.append(f"""
<div class="center">
  {head('Stuck?', 'Ask support.')}
  {chatwin(f'<div class="b in menu" style="animation-delay:200ms">{btns(["Chase now", "⏰ Remind me", "🆘 Ask support"], 300, 140, "🆘 Ask support", at(n, "support"))}</div>' +
           bub('in', '🆘 <b>Sent to support.</b> A team member will pick this up.', at(n, 'person') - 200), 'Pending Desk', 'HELP 868')}
  <div class="hand" style="animation-delay:{at(n, 'whole')}ms">
    <div class="hc"><small>Case</small>Pat Sample · ···0000</div><i>→</i>
    <div class="hc"><small>Support sees</small>The whole history</div>
  </div>
</div>""")

# 10 managers: team chart
n = 9
AG = [('Alex', 5, 2), ('Bree', 4, 0), ('Cal', 7, 3), ('Dee', 3, 1)]
bars = ''.join(f'<div class="ab" style="animation-delay:{at(n, "agent") + 200 * i}ms"><b>{a}</b><div class="tr"><i class="bc" style="--w:{c * 11}%;animation-delay:{at(n, "agent") + 200 * i + 150}ms"></i><i class="bo" style="--w:{o * 11}%;animation-delay:{at(n, "overdue") + 200 * i}ms"></i></div><span>{c} · <em>{o} overdue</em></span></div>' for i, (a, c, o) in enumerate(AG))
scenes.append(f"""
<div class="center">
  {head('For managers', 'Your team, one tap.')}
  {chatwin(f'<div class="b in menu" style="animation-delay:200ms">{btns(["👥 My team", "🚨 Needs action today"], 300, 140, "👥 My team", at(n, "team") + 100)}</div>' +
           f'<div class="b in pcl" style="animation-delay:{at(n, "agent")}ms"><b>Your unit · sample agents</b><div class="abs">{bars}</div><div class="callf" style="animation-delay:{at(n, "first")}ms">Call Cal first</div></div>', 'Pending Desk', 'HELP 868')}
</div>""")

# 11 branch manager: the whole branch
n = 10
HEAT = [0,0,1,2,0,3, 1,0,0,4,2,0, 0,2,1,0,0,1, 3,0,0,1,4,0, 0,1,2,0,0,0]
cells = ''.join(f'<i class="hc{HEAT[i]}" style="animation-delay:{at(n, "branch") + 40 * i}ms"></i>' for i in range(30))
scenes.append(f"""
<div class="center">
  {head('For the branch manager', 'The whole branch.')}
  <div class="kp">
    <div class="kt" style="animation-delay:{at(n, 'needs')}ms"><b>{cnt(9, at(n, 'needs'))}</b><small>Needs action today</small></div>
    <div class="kt r" style="animation-delay:{at(n, 'escalated')}ms"><b>{cnt(2, at(n, 'escalated'))}</b><small>Escalated</small></div>
    <div class="kt a" style="animation-delay:{at(n, 'missed')}ms"><b>{cnt(4, at(n, 'missed'))}</b><small>Dates missed</small></div>
  </div>
  <div class="heat"><small>By agent · sample</small><div class="hg">{cells}</div></div>
</div>""")

# 12 close
n = 11
conf = ''.join(
    f'<i class="cf" style="--x:{random.randint(-480, 480)}px;--y:{random.randint(-380, 160)}px;--r:{random.randint(-540, 540)}deg;'
    f'background:{random.choice(["#25D366", "#00CFEA", "#fff", "#7FE3B0", "#8FB8FF"])};animation-delay:{at(n, 'starting') + random.randint(0, 260)}ms"></i>'
    for _ in range(70))
scenes.append(f"""
<div class="center close">
  <div class="logo sm" style="animation-delay:150ms"><span class="ring"></span><span class="ring r2"></span>{WA}</div>
  <div class="oldrow cl2"><span class="ot" style="animation-delay:{at(n, 'digging')}ms">Digging</span><span class="ot" style="animation-delay:{at(n, 'guessing')}ms">Guessing</span></div>
  <div class="strip">
    <span style="animation-delay:{at(n, 'chased')}ms">Chased.</span><span style="animation-delay:{at(n, 'dated')}ms">Dated.</span><span style="animation-delay:{at(n, 'whatsapp')}ms">On WhatsApp.</span>
  </div>
  <h1 class="huge" style="font-size:112px">{words('Starting today.', at(n, 'starting') - 200, 170)}</h1>
  <div class="cta"><div class="url" style="animation-delay:{at(n, 'send', 1)}ms"><span class="dot"></span>Send: <b>My pendings</b></div></div>
  <div class="conf">{conf}</div>
</div>""")

EXTRA2 = r"""
.oldrow{display:flex;gap:16px;margin-top:34px;flex-wrap:wrap;justify-content:center}
.ot{display:inline-flex;align-items:center;gap:12px;padding:14px 26px;border-radius:999px;background:var(--card);border:3px solid var(--card2);font-size:34px;font-weight:700;opacity:0;position:relative}
.ot .ic{width:36px;height:36px;color:#ff9a8f}
.act .ot{animation:rise .55s var(--e) both}
.ot::after{content:"";position:absolute;left:14px;right:14px;top:50%;height:5px;border-radius:3px;background:#ff6b5e;transform:scaleX(0);transform-origin:left;animation:strike .5s ease both;animation-delay:inherit}
.act .ot::after{animation:strike .45s ease .7s both}
@keyframes strike{to{transform:scaleX(1)}}
.cl2{margin:0 0 20px}
.jkstage{position:relative;width:940px;height:1060px;margin-top:20px}
.jk{position:absolute;left:50%;top:var(--y);width:560px;margin-left:-280px;display:flex;align-items:center;gap:20px;padding:22px 28px;border-radius:26px;background:#fff;color:#0d1f33;text-align:left;opacity:0;transform:translateX(var(--x)) rotate(var(--r))}
.act .jk{animation:jkin .6s var(--e) both,jkshake 2.2s ease-in-out .9s infinite}
@keyframes jkin{from{opacity:0;transform:translate(calc(var(--x) * 3),-300px) rotate(calc(var(--r) * 4))}to{opacity:1;transform:translateX(var(--x)) rotate(var(--r))}}
@keyframes jkshake{0%,100%{transform:translateX(var(--x)) rotate(var(--r))}50%{transform:translateX(calc(var(--x) + 8px)) rotate(calc(var(--r) * -.6))}}
.jk .ic{width:56px;height:56px;color:#5b6670}.jk small{display:block;font-size:22px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#ff5c4d}.jk b{font-size:30px}
.qm{position:absolute;left:50%;top:430px;margin-left:-80px;width:160px;height:160px;border-radius:50%;background:#ff5c4d;color:#fff;font-size:110px;font-weight:900;display:grid;place-items:center;opacity:0;z-index:3}
.act .qm{animation:pop .6s var(--e) both,beat 1.4s ease-in-out .8s infinite}
.speed{display:inline-flex;align-items:center;gap:16px;margin-top:26px;padding:14px 30px;border-radius:999px;background:var(--g);color:#0d1f33;font-size:38px;font-weight:800;opacity:0}
.act .speed{animation:rise .6s var(--e) both}.speed .ic{width:46px;height:46px}
.dn{position:relative;width:520px;height:520px;margin-top:40px}
.donut{width:100%;height:100%;transform:rotate(-90deg)}
.donut circle{fill:none;stroke-width:56}.donut .trk{stroke:#1b4268}
.arc{stroke-dasharray:0 var(--c);stroke-dashoffset:var(--off)}
.act .arc{animation:arcd .9s var(--e) both}
@keyframes arcd{to{stroke-dasharray:var(--len) var(--c)}}
.dnc{position:absolute;inset:0;display:grid;place-content:center;text-align:center}.dnc b{font-size:150px;line-height:1;font-weight:900}.dnc small{font-size:34px;color:var(--mut);font-weight:700}
.leg{display:flex;gap:18px;margin-top:34px}
.lg{display:flex;align-items:center;gap:12px;padding:14px 22px;border-radius:20px;background:var(--card);border:3px solid var(--card2);font-size:32px;font-weight:700;opacity:0}
.act .lg{animation:pop .55s var(--e) both}.lg i{width:22px;height:22px;border-radius:50%}.lg.y i{background:#ff7a6e}.lg.c i{background:#f0b429}.lg.g i{background:#25D366}.lg span{font-size:36px;font-weight:900}
.vs{position:relative;width:960px;height:880px;margin-top:30px}
.oldc{position:absolute;left:0;right:0;top:0;padding:30px 36px;border-radius:36px;background:#fff;color:#0d1f33;text-align:left;opacity:0;transform:rotate(-2deg)}
.act .oldc{animation:rise .6s var(--e) both}
.oldc>small{display:block;font-size:26px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#ff5c4d;margin-bottom:12px}
.stp{display:flex;align-items:center;gap:20px;font-size:38px;font-weight:700;padding:12px 0;opacity:0}
.act .stp{animation:rise .5s var(--e) both}.stp i{width:54px;height:54px;border-radius:50%;background:#e8edf3;display:grid;place-items:center;font-style:normal;font-size:28px}
.xx{position:absolute;inset:0;border-radius:36px;background:rgba(13,31,51,.7);opacity:0}
.act .xx{animation:fadeo .5s ease both}
.newc{position:absolute;left:60px;right:60px;top:430px;text-align:center;opacity:0}
.act .newc{animation:openup .7s var(--e) both}
.big{position:relative;display:inline-block;padding:44px 90px;border-radius:999px;background:var(--g);color:#0d1f33;font-size:84px;font-weight:900;box-shadow:0 0 70px rgba(37,211,102,.55)}
.newc small{display:block;margin-top:26px;font-size:40px;font-weight:800;color:var(--g)}
.tl{position:relative;display:flex;justify-content:space-between;width:900px;margin-top:34px;padding-top:34px}
.tl i{position:absolute;left:50px;right:50px;top:14px;height:6px;border-radius:3px;background:linear-gradient(90deg,#25D366,#00CFEA);transform-origin:left;transform:scaleX(0)}
.act .tl i{animation:growx 1.4s ease .2s both}
@keyframes growx{to{transform:scaleX(1)}}
.tl span{position:relative;font-size:26px;color:var(--mut);font-weight:700;opacity:0;text-align:center;width:260px}
.act .tl span{animation:rise .5s var(--e) both}.tl span b{display:block;font-size:44px;color:#fff}
.tl span::before{content:"";position:absolute;left:50%;top:-30px;margin-left:-14px;width:28px;height:28px;border-radius:50%;background:var(--g);box-shadow:0 0 22px rgba(37,211,102,.8)}
.shield{position:relative;width:200px;height:232px;margin-top:20px}
.shield svg{width:100%;height:100%}.sh{fill:var(--card);stroke:var(--g);stroke-width:4}
.shield .ic{position:absolute;left:50%;top:50%;width:70px;height:70px;margin:-34px 0 0 -35px;color:var(--g)}
.grs{display:grid;gap:14px;margin-top:26px;width:900px}
.gr{display:flex;align-items:center;gap:20px;padding:18px 26px;border-radius:22px;background:var(--card);border:3px solid var(--card2);font-size:34px;font-weight:700;text-align:left;opacity:0}
.act .gr{animation:rise .55s var(--e) both}
.gt{width:48px;height:48px;flex:none;fill:none;stroke:var(--g);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.gt path{stroke-dasharray:30;stroke-dashoffset:30}.act .gt path{animation:dash .5s ease both}
.days{margin-top:26px;width:520px}.days ul{list-style:none;padding:0;display:grid;gap:12px}
.days li.btn{opacity:0;font-size:34px}.act .days li.btn{animation:rise .5s var(--e) both}
.act .days li.btn.hot{animation:rise .5s var(--e) both,hotp .8s ease var(--ht,1500ms) both}
.hand{display:flex;align-items:center;gap:22px;margin-top:34px;opacity:0}
.act .hand{animation:rise .6s var(--e) both}.hand i{font-style:normal;font-size:70px;color:var(--g);font-weight:900}
.hc{padding:22px 30px;border-radius:26px;background:var(--card);border:3px solid var(--g);font-size:36px;font-weight:800;text-align:left}.hc small{display:block;font-size:24px;color:var(--mut);letter-spacing:.1em;text-transform:uppercase;margin-bottom:4px}
.abs{display:grid;gap:14px;margin-top:10px}.ab{display:grid;grid-template-columns:90px 1fr auto;gap:14px;align-items:center;font-size:28px;opacity:0}
.act .ab{animation:rise .5s var(--e) both}.ab b{text-align:left}.ab span{font-weight:800;white-space:nowrap}.ab em{font-style:normal;color:#ff5c4d}
.tr{position:relative;height:30px;border-radius:15px;background:#e8edf3;overflow:hidden}
.tr i{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:15px}
.tr .bc{background:#25D366}.tr .bo{background:#ff5c4d}
.act .tr i{animation:bw .9s var(--e) both}
@keyframes bw{to{width:var(--w)}}
.kp{display:flex;gap:20px;margin-top:40px}
.kt{width:300px;padding:30px 10px;border-radius:32px;background:var(--card);border:3px solid var(--g);opacity:0}
.act .kt{animation:pop .6s var(--e) both,glowp 2.4s ease-in-out infinite}
.kt.r{border-color:#ff5c4d}.kt.a{border-color:#f0b429}
.kt b{display:block;font-size:130px;line-height:1;font-weight:900}.kt small{font-size:28px;color:var(--mut);font-weight:700}
.heat{margin-top:40px;width:860px}.heat small{display:block;text-align:left;font-size:26px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--mut);margin-bottom:14px}
.hg{display:grid;grid-template-columns:repeat(6,1fr);gap:12px}
.hg i{height:90px;border-radius:18px;opacity:0}.act .hg i{animation:pop .5s var(--e) both}
.hc0{background:#25D366}.hc1{background:#7FE3B0}.hc2{background:#f0b429}.hc3{background:#ff9a8f}.hc4{background:#ff5c4d}
#pts{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1}
#pts i{position:absolute;border-radius:50%;background:rgba(37,211,102,.35);animation:ptf linear infinite}
@keyframes ptf{from{transform:translateY(0);opacity:0}15%{opacity:1}85%{opacity:1}to{transform:translateY(-260px);opacity:0}}
"""
EXTRA = open(os.path.join(HERE, "pend-extra-v1.css.txt")).read() + EXTRA2

CSS = r'''
@font-face{font-family:'InterF';font-weight:100 900;src:url(__FONT__) format('woff2')}
:root{--navy:#0d1f33;--navy2:#14314f;--card:#1b4268;--card2:#22527f;--ink:#fff;--mut:#b9cadd;--g:#25D366;--g2:#128c7e;--t:#00CFEA;--e:cubic-bezier(.2,.8,.2,1)}
*{box-sizing:border-box;margin:0}
html,body{width:1080px;height:1920px;overflow:hidden;background:var(--navy);font-family:InterF,system-ui,sans-serif;color:var(--ink)}
body{position:relative}
#bg{position:absolute;inset:0;overflow:hidden;background:linear-gradient(180deg,#0d1f33,#14314f 60%,#0d1f33)}
#bg i{position:absolute;border-radius:50%}
#bg .b1{width:1100px;height:1100px;left:-420px;top:-300px;background:radial-gradient(closest-side,rgba(37,211,102,.30),transparent);animation:drift 24s ease-in-out infinite alternate}
#bg .b2{width:1000px;height:1000px;right:-420px;top:700px;background:radial-gradient(closest-side,rgba(0,207,234,.22),transparent);animation:drift 29s ease-in-out infinite alternate-reverse}
#bg .b3{width:800px;height:800px;left:-200px;bottom:-300px;background:radial-gradient(closest-side,rgba(138,98,196,.22),transparent);animation:drift 21s ease-in-out infinite alternate}
@keyframes drift{from{transform:translate(0,0)}to{transform:translate(90px,70px)}}
.scene{position:absolute;inset:0;visibility:hidden}
.scene.act{visibility:visible;animation:sIn .7s var(--e) both}
.scene.out{animation:sOut .72s ease both;z-index:0}
.scene.act:not(.out){z-index:2}
@keyframes sIn{from{opacity:0;transform:scale(1.06)}to{opacity:1;transform:none}}
@keyframes sOut{from{opacity:1;transform:none}to{opacity:0;transform:scale(.94)}}
.brand{position:absolute;left:60px;top:54px;display:flex;align-items:center;gap:16px;z-index:8;font-weight:700;font-size:30px}
.brand img{width:62px;height:62px;border-radius:16px}
.brand small{display:block;font-size:22px;color:var(--mut);font-weight:600}
.center{position:absolute;left:60px;right:60px;top:170px;bottom:380px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.kick,.lede,.under,.pill,.tg,.rows,.url,.dept,.ticket,.arrow,.cta,.logo,.li{opacity:0}
.act .kick,.act .lede,.act .under,.act .pill,.act .tg,.act .url,.act .dept,.act .ticket,.act .logo{animation:rise .6s var(--e) both}
.act .arrow{animation:fadeo .4s ease both}
@keyframes rise{from{opacity:0;transform:translateY(40px) scale(.96)}to{opacity:1;transform:none}}
@keyframes fadeo{to{opacity:1}}
.kick{font-size:30px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--g);margin-bottom:22px}
h1{font-size:92px;line-height:1.04;font-weight:900;letter-spacing:-.02em;max-width:940px}
h1.huge{font-size:150px;line-height:1}
.w{display:inline-block;opacity:0}
.act .w{animation:wIn .6s var(--e) both}
@keyframes wIn{from{opacity:0;transform:translateY(60px) scale(.9);filter:blur(10px)}to{opacity:1;transform:none;filter:none}}
.lede{font-size:50px;font-weight:600;color:var(--mut);margin-top:26px}
.under{font-size:40px;font-weight:600;color:var(--mut);margin-top:34px}
.pill{display:inline-flex;align-items:center;gap:16px;margin-top:40px;padding:18px 32px;border-radius:999px;background:rgba(37,211,102,.16);border:2px solid var(--g);font-size:36px;font-weight:700}
.pill i{width:16px;height:16px;border-radius:50%;background:var(--g)}
.act .pill i{animation:beat 1.4s ease-in-out infinite}
@keyframes beat{50%{transform:scale(1.7);opacity:.5}}
/* logo */
.logo{position:relative;width:240px;height:240px;border-radius:60px;background:linear-gradient(135deg,#2fe27b,#128c7e);display:grid;place-items:center;margin-bottom:40px;box-shadow:0 24px 60px rgba(4,14,26,.5)}
.logo.sm{width:170px;height:170px;border-radius:44px}
.logo .wa{width:66%;height:66%;fill:none;stroke:#fff;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.ring{position:absolute;inset:0;border-radius:60px;border:4px solid var(--g);opacity:0}
.act .ring{animation:ringo 2.6s ease-out infinite}.act .ring.r2{animation-delay:1.1s}
@keyframes ringo{0%{opacity:.8;transform:scale(1)}100%{opacity:0;transform:scale(1.9)}}
/* phone + chat */
.phone{width:820px;margin-top:40px;border-radius:56px;background:#0b1a2b;border:6px solid #2d5b8a;overflow:hidden;box-shadow:0 40px 90px rgba(4,14,26,.55)}
.topbar{display:flex;align-items:center;gap:20px;padding:26px 30px;background:#128c7e}
.topbar .wa{width:64px;height:64px;fill:none;stroke:#fff;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.topbar b{display:block;font-size:34px}.topbar small{font-size:24px;opacity:.85}
.chat{padding:30px 28px 34px;display:flex;flex-direction:column;gap:20px;background:#0f2438;text-align:left;min-height:430px}
.b{max-width:84%;padding:22px 28px;border-radius:30px;font-size:34px;line-height:1.35;opacity:0}
.b.in{align-self:flex-start;background:#fff;color:#0d1f33;border-top-left-radius:8px}
.b.out{align-self:flex-end;background:#d9fdd3;color:#0d1f33;border-top-right-radius:8px}
.b.big{font-size:52px;font-weight:800;padding:14px 40px}
.act .b{animation:pop .55s var(--e) both}
@keyframes pop{from{opacity:0;transform:translateY(40px) scale(.8)}to{opacity:1;transform:none}}
.b.menu{padding:18px 28px}.menu ol{list-style:none;padding:0;display:grid;gap:12px;font-size:32px}
.menu li{display:flex;gap:16px;align-items:center;opacity:0}
.act .menu li{animation:rise .5s var(--e) both}
.menu li b{width:44px;height:44px;border-radius:50%;background:#128c7e;color:#fff;display:grid;place-items:center;font-size:26px;flex:none}
.fl{animation:flo 5s ease-in-out infinite alternate}
@keyframes flo{from{transform:translateY(0)}to{transform:translateY(-12px)}}
/* rows */
.rows{display:grid;gap:16px;margin-top:40px;opacity:1}
.tg{display:flex;align-items:center;gap:20px;padding:18px 30px;border-radius:22px;background:var(--card);border:2px solid var(--card2);font-size:38px;font-weight:700;text-align:left}
.ic{width:46px;height:46px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.tg .ic{color:#ff9a8f}
.tg.ok .ic{color:var(--g)}.tg.bad .ic{color:#ffb4a8}
/* two columns */
.two{display:grid;gap:30px;margin-top:50px;width:100%}
.col{display:grid;gap:16px;justify-items:stretch}
.col p{font-size:30px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--mut);text-align:left;margin-bottom:4px}
.cl{opacity:0}.act .cl{animation:rise .5s var(--e) both}
.col.yes p{color:var(--g)}.col.no p{color:#ffb4a8}
.tg.bad{border-color:#8f4a4a;background:#3a2a3a;text-decoration:line-through;text-decoration-color:#ff9a8f;text-decoration-thickness:3px}
/* site mock */
.site{position:relative;width:620px;height:640px;border-radius:44px;background:#faf9f2;border:6px solid #2d5b8a;margin-top:50px;overflow:hidden;box-shadow:0 40px 90px rgba(4,14,26,.55)}
.sbar{display:flex;align-items:center;gap:10px;padding:18px 22px;background:#e8e4d6;font-size:22px;color:#33465F}
.sbar i{width:14px;height:14px;border-radius:50%;background:#c9c4b0}.sbar span{margin-left:12px}
.sbody{padding:36px 34px;text-align:left}.sbody b{display:block;font-size:44px;color:#0d3f5e;line-height:1.1;margin-bottom:26px}
.sbody i{display:block;height:20px;border-radius:10px;background:#dcd8c8;margin:18px 0}.sbody i.s{width:62%}
.fab{position:absolute;right:30px;bottom:30px;width:130px;height:130px;border-radius:50%;background:#128c7e;display:grid;place-items:center;box-shadow:0 14px 34px rgba(18,140,126,.5);opacity:0}
.act .fab{animation:fabin .7s var(--e) both}
@keyframes fabin{from{opacity:0;transform:scale(0)}60%{transform:scale(1.18)}to{opacity:1;transform:scale(1)}}
.fab .wa{width:76px;height:76px;fill:none;stroke:#fff;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.tapx{position:absolute;inset:-10px;border-radius:50%;border:6px solid #25D366;opacity:0}
.act .tapx{animation:tapo 1s ease-out both}
@keyframes tapo{0%{opacity:1;transform:scale(.8)}100%{opacity:0;transform:scale(2.1)}}
/* ticket */
.ticket{margin-top:50px;width:760px;padding:40px 44px;border-radius:40px;background:#fff;color:#0d1f33;text-align:left;box-shadow:0 36px 80px rgba(4,14,26,.5)}
.ticket small{font-size:26px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#128c7e}
.ref{display:block;font-size:76px;font-weight:900;margin:12px 0 22px;letter-spacing:-.01em}
.trow{display:flex;justify-content:space-between;align-items:center;font-size:32px;font-weight:700}
.trow span{display:flex;align-items:center;gap:14px}.trow .ic{width:38px;height:38px;color:#128c7e}.trow em{font-style:normal;color:#5b6670;font-weight:600}
.arrow{width:70px;height:150px;margin:20px 0 6px;stroke:var(--g);fill:none;stroke-width:6;stroke-linecap:round;stroke-linejoin:round}
.arrow path{stroke-dasharray:240;stroke-dashoffset:240}
.act .arrow path{animation:dash 1s ease both}
@keyframes dash{to{stroke-dashoffset:0}}
.dept{display:flex;align-items:center;gap:26px;padding:28px 40px;border-radius:30px;background:var(--card);border:3px solid var(--g);font-size:40px;text-align:left}
.dept small{display:block;font-size:28px;color:var(--mut);font-weight:600;margin-top:4px}.dept .ic{width:64px;height:64px;color:var(--g)}
/* inbox */
.inbox{margin-top:50px;width:820px;border-radius:44px;background:#fff;color:#0d1f33;padding:34px 36px;text-align:left;box-shadow:0 40px 90px rgba(4,14,26,.55);display:grid;gap:24px}
.ihead{display:flex;justify-content:space-between;align-items:center;font-size:36px}
.ihead .dot{width:22px;height:22px;border-radius:50%;background:var(--g)}
.irow{display:grid;grid-template-columns:84px 1fr auto;gap:22px;align-items:center;padding:20px 22px;border-radius:26px;background:#eef6f2;border:3px solid #cfe9dc;opacity:0}
.act .irow{animation:pop .6s var(--e) both}
.av{width:84px;height:84px;border-radius:50%;background:#128c7e;color:#fff;display:grid;place-items:center;font-size:40px;font-weight:800}
.irow b{font-size:34px;display:block}.irow small{font-size:28px;color:#5b6670;font-weight:600}.irow em{font-style:normal;color:#128c7e;font-weight:800;font-size:28px}
.note{padding:24px 28px;border-radius:24px;background:#fff6d6;border:3px solid #f0d77a;font-size:32px;line-height:1.35;opacity:0}
.act .note{animation:pop .6s var(--e) both}.note small{display:block;font-size:24px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#8a6d00;margin-bottom:6px}
.take{display:flex;align-items:center;gap:16px;font-size:34px;font-weight:800;color:#12643d;opacity:0}
.act .take{animation:rise .6s var(--e) both}.take .ic{width:48px;height:48px;color:#12643d}
/* share */
.share{margin-top:50px;width:860px;display:grid;gap:26px}
.srow{display:flex;align-items:center;gap:26px;padding:28px 34px;border-radius:30px;background:var(--card);border:3px solid var(--card2);text-align:left;font-size:40px;opacity:0}
.act .srow{animation:rise .6s var(--e) both}
.srow small{display:block;font-size:28px;color:var(--mut);font-weight:600;margin-top:4px}.srow .ic{width:64px;height:64px;color:var(--g)}
.url{display:inline-flex;align-items:center;gap:16px;padding:24px 38px;border-radius:999px;background:#fff;color:#0d1f33;font-size:38px;font-weight:700;box-shadow:0 20px 44px rgba(4,14,26,.4)}
.url b{color:#128c7e}.url .dot{width:18px;height:18px;border-radius:50%;background:var(--g)}
.share .url{align-self:center}
/* close */
.cta{display:flex;flex-direction:column;align-items:center;gap:34px;margin-top:40px;opacity:1}
.qr{width:240px;height:240px;border-radius:24px;opacity:0;box-shadow:0 20px 44px rgba(4,14,26,.4)}
.act .qr{animation:pop .7s var(--e) both}
.conf{position:absolute;left:50%;top:36%}
.cf{position:absolute;width:16px;height:26px;border-radius:4px;opacity:0}
.act .cf{animation:conf 2.8s cubic-bezier(.15,.7,.3,1) both}
@keyframes conf{0%{opacity:1;transform:translate(0,0) rotate(0)}80%{opacity:1}100%{opacity:0;transform:translate(var(--x),calc(var(--y) + 420px)) rotate(var(--r))}}
.btn{list-style:none;padding:16px 22px;border-radius:999px;background:#e7f6ef;border:3px solid #25D366;color:#0d3f5e;font-weight:700;text-align:center;font-size:32px}
.menu ul{list-style:none;padding:0;display:grid;gap:12px}
.menu li.btn{opacity:0}.act .menu li.btn{animation:rise .5s var(--e) both}
.b.tapd{font-weight:700}
.mailtag{margin-top:30px}
.stars{display:flex;gap:10px;margin-top:10px;font-size:64px;color:#d9d9d9}
.act .star{animation:starpop .5s var(--e) both;display:inline-block}
@keyframes starpop{from{transform:scale(0) rotate(-40deg);color:#d9d9d9}60%{transform:scale(1.3)}to{transform:scale(1);color:#f5b301}}
.star{color:#d9d9d9}
.remrow{display:flex;gap:26px;margin-top:50px}
.rem{width:290px;padding:34px 20px;border-radius:34px;background:var(--card);border:3px solid var(--g);opacity:0}
.act .rem{animation:pop .6s var(--e) both}
.rem b{display:block;font-size:110px;line-height:1;font-weight:900}.rem small{display:block;font-size:28px;color:var(--mut);font-weight:700;margin-bottom:14px}.rem span{font-size:30px;font-weight:800;color:var(--g)}

/* integration flow (scene 7) */
.flow{position:relative;width:860px;height:900px;margin-top:56px}
.fline{position:absolute;left:59px;top:62px;width:6px;height:760px;border-radius:3px;background:linear-gradient(#25D366,#00CFEA);opacity:.4}
.fd{position:absolute;left:-9px;top:-10px;width:24px;height:24px;border-radius:50%;background:#25D366;box-shadow:0 0 26px 8px rgba(37,211,102,.7);opacity:0}
.act .fd{animation:fdrop 2.6s linear infinite both}
@keyframes fdrop{0%{transform:translateY(0);opacity:0}8%{opacity:1}92%{opacity:1}100%{transform:translateY(780px);opacity:0}}
.fn{position:absolute;left:0;display:flex;align-items:center;gap:30px;text-align:left;opacity:.22}
.act .fn{animation:fnlit .7s var(--e) both}
@keyframes fnlit{from{opacity:.22;transform:translateX(-30px)}to{opacity:1;transform:none}}
.fi{width:124px;height:124px;border-radius:36px;display:grid;place-items:center;background:#1b4268;border:4px solid #3d6a99;color:#fff;flex:none}
.act .fi{animation:filit .7s var(--e) both}
@keyframes filit{from{background:#1b4268;border-color:#3d6a99;color:#fff;transform:scale(.9)}60%{transform:scale(1.12)}to{background:#25D366;border-color:#25D366;color:#0d1f33;box-shadow:0 0 44px rgba(37,211,102,.6);transform:scale(1)}}
.fi .ic{width:64px;height:64px}
.ft b{display:block;font-size:50px;line-height:1.1}.ft small{display:block;font-size:30px;color:var(--mut);font-weight:600;margin-top:6px}
/* watch it happen (scene 8) */
.dz{zoom:.78;display:flex;flex-direction:column;align-items:center;margin-top:10px}
.dz .phone{margin-top:20px}
.qpc{margin-top:28px;width:820px;border-radius:36px;background:#fff;color:#0d1f33;overflow:hidden;box-shadow:0 36px 80px rgba(4,14,26,.5);opacity:0;text-align:left}
.act .qpc{animation:qin .7s var(--e) both}
@keyframes qin{from{opacity:0;transform:translateY(140px) scale(.94)}to{opacity:1;transform:none}}
.qph{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:20px 30px;background:#0d1f33;color:#fff;font-size:30px}
.qph span{font-size:24px;color:#b9cadd;font-weight:600}
.qph em{font-style:normal;font-size:22px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;background:#25D366;color:#0d1f33;padding:4px 14px;border-radius:999px}
.qrow{display:flex;justify-content:space-between;padding:13px 30px;border-top:2px solid #e6eef0;font-size:31px}
.qrow span{color:#5b6670;font-weight:600}.qrow b{opacity:0;font-weight:800}
.act .qrow b{animation:rise .5s var(--e) both}
.qrow b.st{color:#12643d}
/* more motion on the existing scenes */
@keyframes pop{from{opacity:0;transform:translateY(40px) scale(.8)}60%{opacity:1;transform:translateY(-8px) scale(1.06)}to{opacity:1;transform:none}}
@keyframes glowp{0%,100%{box-shadow:0 30px 70px rgba(4,14,26,.5),0 0 0 0 rgba(37,211,102,0)}50%{box-shadow:0 30px 70px rgba(4,14,26,.5),0 0 64px 10px rgba(37,211,102,.5)}}
.act .ticket{animation:rise .6s var(--e) both,glowp 2.4s ease-in-out infinite}
.act .dept{animation:rise .6s var(--e) both,glowp 2.4s ease-in-out infinite}
.act .url{animation:rise .6s var(--e) both,glowp 2.8s ease-in-out infinite}
.act .rem{animation:pop .6s var(--e) both,glowp 2.6s ease-in-out infinite}
.act .irow{animation:pop .6s var(--e) both,glowp 2.6s ease-in-out infinite}

/* from email to one tap (scene 2) */
.evo{position:relative;width:960px;height:1040px;margin-top:30px}
.old{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;gap:24px;padding-top:40px}
.act .old{animation:oldout .7s ease both}
@keyframes oldout{from{opacity:1;transform:none}to{opacity:0;transform:translateX(-140px) scale(.92)}}
.mrow{position:relative;width:860px;display:flex;align-items:center;gap:26px;padding:28px 34px;border-radius:28px;background:#fff;color:#0d1f33;text-align:left;opacity:0}
.act .mrow{animation:pop .6s var(--e) both}
.mrow .ic{width:62px;height:62px;color:#5b6670}
.mrow b{display:block;font-size:36px}.mrow small{display:block;font-size:28px;color:#5b6670;font-weight:600;margin-top:4px}
.lost{position:absolute;right:50px;top:346px;font-size:76px;font-weight:900;letter-spacing:.1em;color:#ff6b5e;border:10px solid #ff6b5e;padding:6px 34px;border-radius:18px;background:rgba(13,31,51,.78);transform:rotate(-10deg);opacity:0}
.act .lost{animation:stamp .5s var(--e) both}
@keyframes stamp{from{opacity:0;transform:rotate(-10deg) scale(2.6)}to{opacity:1;transform:rotate(-10deg) scale(1)}}
.newp{position:absolute;inset:0;opacity:0}
.act .newp{animation:rise .7s var(--e) both}
.site.ev{position:absolute;left:170px;top:10px;margin:0}
.chatpop{position:absolute;left:90px;top:540px;width:780px;margin-top:0;opacity:0}
.act .chatpop{animation:openup .7s var(--e) both}
@keyframes openup{from{opacity:0;transform:translateY(140px) scale(.7)}to{opacity:1;transform:none}}
.chatpop .chat{min-height:0}
.b.rcpt{background:#fff;border:3px solid #25D366}
#ctrl{position:fixed;left:12px;bottom:12px;z-index:9;font:13px system-ui;display:flex;gap:6px}
'''.replace('__FONT__', FONT) + EXTRA

PTS = ''.join(f'<i style="left:{random.randint(2,98)}%;top:{random.randint(4,96)}%;width:{random.randint(6,16)}px;height:{random.randint(6,16)}px;animation-delay:-{random.randint(0,18)}s;animation-duration:{random.randint(14,28)}s"></i>' for _ in range(26))
secs = ''.join(f'<section class="scene" data-d="{D[i]}">{s}</section>' for i, s in enumerate(scenes))

HTML = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Your pendings on WhatsApp</title>
<meta name="viewport" content="width=1080">
<style>{CSS}</style></head>
<body>
<div id="bg"><i class="b1 grain"></i><i class="b2 grain"></i><i class="b3 grain"></i></div>
<div id="pts">{PTS}</div>
<div class="brand"><img src="{MARK}" alt=""><span>Ricky Rampersad Branch<small>Pendings, live on WhatsApp</small></span></div>
{secs}
<div id="ctrl"><button onclick="go(Math.max(0,cur-1))">Back</button><button onclick="paused=!paused;if(!paused)go(cur)">Play / pause</button><button onclick="go(Math.min(SC.length-1,cur+1))">Next</button></div>
<script>
var SC = Array.prototype.slice.call(document.querySelectorAll('.scene')), cur = 0, paused = false, timer = 0;
function go(n) {{
  SC.forEach(function (s) {{ s.classList.remove('act', 'out'); }});
  if (n > 0 && !window.__RENDER) {{ var p = SC[n - 1]; p.classList.add('act', 'out'); setTimeout(function () {{ p.classList.remove('act', 'out'); }}, 720); }}
  else if (n > 0) {{ SC[n - 1].classList.add('act', 'out'); }}
  void SC[n].offsetWidth; SC[n].classList.add('act'); cur = n;
  clearTimeout(timer);
  if (!paused && !window.__RENDER && n + 1 < SC.length) timer = setTimeout(function () {{ go(n + 1); }}, +SC[n].dataset.d);
}}
go(0);
</script>
</body></html>'''

open(OUT, 'w').write(HTML)
print('wrote', OUT, '·', len(scenes), 'scenes ·', round(sum(D) / 1000, 1), 's')
