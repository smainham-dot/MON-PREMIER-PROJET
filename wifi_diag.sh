#!/bin/bash
# Sequential home-network baseline for macOS. Usage:  bash wifi_diag.sh [label]
# Every step runs one after another: no ping runs while a load test is going.
LABEL="${1:-before}"
OUT="$HOME/Desktop/wifi_diag_${LABEL}_$(date +%Y%m%d_%H%M).txt"
IF=$(networksetup -listallhardwareports | awk '/Wi-Fi/{getline; print $2}')
GW=$(route -n get default 2>/dev/null | awk '/gateway/{print $2}')
exec > >(tee "$OUT") 2>&1
hdr(){ printf '\n==================== %s ====================\n' "$1"; }

echo "Label: $LABEL | $(date) | Wi-Fi iface: $IF | Gateway: $GW"
sw_vers

hdr "1a. Wi-Fi link (PHY, band, channel/width, RSSI/noise, tx rate, MCS)"
sudo wdutil info 2>/dev/null | sed -n '/WIFI/,/BLUETOOTH/p' | grep -Ev 'BLUETOOTH'
system_profiler SPAirPortDataType 2>/dev/null | sed -n '/Current Network Information/,/Other Local Wi-Fi Networks/p'

hdr "1b. Interface packet errors"
netstat -I "$IF"

hdr "1c. Nearby networks (raw)"
system_profiler SPAirPortDataType 2>/dev/null | sed -n '/Other Local Wi-Fi Networks/,$p'

hdr "1d. Competing APs per channel"
system_profiler SPAirPortDataType 2>/dev/null | sed -n '/Other Local Wi-Fi Networks/,$p' \
  | awk -F': ' '/Channel:/{print $2}' | awk '{print $1, $2, $3}' | sort | uniq -c | sort -k2 -n

hdr "2a. Ping gateway x30 (idle)"
ping -c 30 -i 0.2 "$GW" | tail -3

hdr "2b. Ping 1.1.1.1 x30 (idle)"
ping -c 30 -i 0.2 1.1.1.1 | tail -3

hdr "2c. Ping IPv6 2606:4700:4700::1111 x30"
if route -n get -inet6 default >/dev/null 2>&1; then ping6 -c 30 -i 0.2 2606:4700:4700::1111 | tail -3; else echo "No IPv6 default route"; fi

hdr "2d. Traceroute 5 hops"
traceroute -n -m 5 -q 3 -w 2 1.1.1.1

hdr "2e. Top network processes (bytes in/out, 5s sample)"
nettop -P -L 2 -s 5 -n -x -J bytes_in,bytes_out 2>/dev/null | tail -n +2 | sort -t, -k2 -nr | head -12

hdr "2f. VPN / tunnels / proxies"
scutil --nc list
ifconfig | grep -E '^(utun|ipsec|ppp|tun|tap)' ; netstat -rn -f inet | grep -E 'utun|ipsec|ppp' | head
scutil --proxy

hdr "2g. Wi-Fi disconnect / roam events (last 24h)"
log show --last 24h --style compact --predicate '(process == "airportd" OR process == "wifid" OR process == "kernel") AND (eventMessage CONTAINS[c] "disassoc" OR eventMessage CONTAINS[c] "deauth" OR eventMessage CONTAINS[c] "roam" OR eventMessage CONTAINS[c] "link down" OR eventMessage CONTAINS[c] "LINK_CHANGED")' 2>/dev/null | tail -40

hdr "3a. Current DNS servers"
scutil --dns | awk '/nameserver\[/{print $3}' | sort -u

hdr "3b. Uncached DNS lookup latency (random names = guaranteed cache miss), ms"
SYS_DNS=$(scutil --dns | awk '/nameserver\[0\]/{print $3; exit}')
for S in "$SYS_DNS" "$GW" 1.1.1.1 8.8.8.8 9.9.9.9; do
  T=""
  for i in 1 2 3 4 5 6 7 8; do
    D=$(echo "google.com cloudflare.com wikipedia.org amazon.com" | tr ' ' '\n' | sed -n "$(( (i % 4) + 1 ))p")
    Q=$(dig +tries=1 +time=2 "@$S" "nx$RANDOM$RANDOM.$D" A 2>/dev/null | awk '/Query time/{print $4}')
    T="$T ${Q:-timeout}"
  done
  printf '%-16s %s\n' "$S" "$T"
done

hdr "4. networkQuality -v (throughput, RPM, bufferbloat, ECN/L4S)"
networkQuality -v

echo; echo "Saved to: $OUT"
