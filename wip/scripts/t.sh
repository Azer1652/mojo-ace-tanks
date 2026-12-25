#!/bin/bash
# t.sh <port> <command...>   Run in your own folder. Serves this folder on <port> and an introductions server on 9000,
# only as long as the command runs. One run at a time over all folders (waits for its turn), so nobody loses a server halfway.
S=/tmp/claude-0/s/274105466986/scratchpad; P=$1; shift
exec 9>$S/peer.lock; flock 9
export NODE_PATH=/opt/node22/lib/node_modules:$S/peer/node_modules BASE=http://localhost:$P/
kids=(); busy() { (exec 3<>/dev/tcp/127.0.0.1/$1) 2>/dev/null; }
trap 'for k in "${kids[@]}"; do kill $k 2>/dev/null; done' EXIT
if ! busy $P; then python3 -m http.server $P --bind 127.0.0.1 >/dev/null 2>&1 9>&- & kids+=($!); fi
if ! busy 9000; then node -e "require('peer').PeerServer({ host: '127.0.0.1', port: 9000, key: 'peerjs', path: '/' })" >/dev/null 2>&1 9>&- & kids+=($!); fi
for k in $(seq 40); do busy $P && busy 9000 && break; sleep 0.25; done
"$@" 9>&-
