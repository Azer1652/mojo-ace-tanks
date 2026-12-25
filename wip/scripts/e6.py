import sys; sys.path.insert(0,'/tmp/claude-0/s/274105466986/scratchpad/sled-tmp')
from ed import ed
ed('js/sled/play.js',("crowd: this.own.length !== 1,","crowd: this.own.length !== 1, pads: this.own.length > 1 ? this.own.length : 0,"),
("[M.groups.length > 1 ? names(this.own.map((i) => M.players[i].name)) : M.r + 1 >= M.rounds && M.rounds > 1 ? 'The last round' : `Round ${M.r + 1} of ${M.rounds}`, this.note || this.L.text].filter(Boolean).join('. ')","(M.groups.length > 1 && this.own.length ? names(this.own.map((i) => M.players[i].name)) : [M.r + 1 >= M.rounds && M.rounds > 1 ? 'The last round' : `Round ${M.r + 1} of ${M.rounds}`, this.note || this.L.text].filter(Boolean).join('. '))"))
ed('js/sled/view.js',("T1 = 1 - (up ? 210 : 100) / this.h, B1 = 1 - (up ? 60 : 36) / this.h;","T1 = 1 - (up ? (g.pads > 2 ? Math.min(256, this.h * 0.37) : 210) : 100) / this.h * 1, B1 = 1 - (up ? (g.pads ? Math.min(150, this.h * 0.2) : 60) : 36) / this.h * 1;"))
ed('css/sled.css',("[data-game=sled] #toasts { top: calc(132px","[data-game=sled] #banner { padding: 0 14px; } :has(> #sled.many) > #banner { top: 43%; }\n[data-game=sled] #toasts { top: calc(132px"),
("@media (max-height: 480px)","@media (max-width: 345px) { .sl-card table { font-size: 16px; } .sl-card td { width: 38px; } }\n@media (max-height: 480px)"),
("@media (min-aspect-ratio: 1/1) { [data-game=sled] #toasts","@media (min-aspect-ratio: 1/1) { :has(> #sled.many) > #banner { top: 34%; } [data-game=sled] #toasts"))
