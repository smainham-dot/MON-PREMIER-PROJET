# Diagnostic Wi-Fi / reseau sequentiel pour Windows 10/11
# Usage : powershell -ExecutionPolicy Bypass -File "$HOME\Downloads\wifi_diag.ps1" before
# Chaque test tourne l'un apres l'autre (aucun ping pendant le test de debit).
param([string]$Label = "before")

$Desktop = [Environment]::GetFolderPath('Desktop')
$Out = Join-Path $Desktop ("wifi_diag_{0}_{1}.txt" -f $Label, (Get-Date -Format 'yyyyMMdd_HHmm'))
Start-Transcript -Path $Out -Force | Out-Null
function Hdr($t) { Write-Output ""; Write-Output ("==================== $t ====================") }

$Gw = (Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue |
       Sort-Object RouteMetric | Select-Object -First 1).NextHop
$WifiAd = Get-NetAdapter -Physical -ErrorAction SilentlyContinue |
          Where-Object { $_.NdisPhysicalMedium -eq 9 -or $_.InterfaceDescription -match 'Wi-?Fi|Wireless|WLAN|802\.11' } |
          Select-Object -First 1
Write-Output ("Label: $Label | {0} | Carte Wi-Fi: {1} | Passerelle (box): {2}" -f (Get-Date), $WifiAd.Name, $Gw)
Write-Output ((Get-CimInstance Win32_OperatingSystem).Caption + " " + (Get-CimInstance Win32_OperatingSystem).Version)

Hdr "1a. Lien Wi-Fi (norme, bande, canal, signal, debits)"
netsh wlan show interfaces | Out-String
if ($WifiAd) {
  Get-NetAdapterAdvancedProperty -Name $WifiAd.Name -ErrorAction SilentlyContinue |
    Where-Object { $_.DisplayName -match 'band|bande|width|largeur|mode|802\.11|roam|itin|power|puiss|MIMO|wireless' } |
    Format-Table DisplayName, DisplayValue -AutoSize | Out-String -Width 200
}

Hdr "1b. Erreurs de paquets sur la carte Wi-Fi"
if ($WifiAd) {
  Get-NetAdapterStatistics -Name $WifiAd.Name |
    Format-List ReceivedBytes, SentBytes, ReceivedUnicastPackets, SentUnicastPackets,
                ReceivedDiscardedPackets, ReceivedPacketErrors, OutboundDiscardedPackets, OutboundPacketErrors
}

Hdr "1c. Reseaux voisins (brut)"
$scan = netsh wlan show networks mode=bssid
$scan

Hdr "1d. Nombre de points d'acces par bande / canal"
$band = "?"; $list = @()
foreach ($l in $scan) {
  if ($l -match '^\s*(Band|Bande)\s*:\s*(.+)$') { $band = $Matches[2].Trim() }
  if ($l -match '^\s*(Channel|Canal)\s*:\s*(\d+)') { $list += [pscustomobject]@{ Bande = $band; Canal = [int]$Matches[2] } }
}
if ($list.Count -eq 0) { Write-Output "Aucun reseau liste : activez Parametres > Confidentialite > Localisation, puis relancez." }
else { $list | Group-Object Bande, Canal | Sort-Object Name | Format-Table @{n='AP';e={$_.Count}}, Name -AutoSize | Out-String }

Hdr "2a. Ping box x30 (au repos)"
if ($Gw) { ping -n 30 -w 1000 $Gw | Select-Object -Last 4 } else { Write-Output "Pas de passerelle trouvee" }

Hdr "2b. Ping 1.1.1.1 x30 (au repos)"
ping -n 30 -w 1000 1.1.1.1 | Select-Object -Last 4

Hdr "2c. Ping IPv6 2606:4700:4700::1111 x30"
if (Get-NetRoute -DestinationPrefix '::/0' -ErrorAction SilentlyContinue) {
  ping -6 -n 30 -w 1000 2606:4700:4700::1111 | Select-Object -Last 4
} else { Write-Output "Pas de route IPv6 par defaut" }

Hdr "2d. Traceroute 5 sauts"
tracert -d -h 5 -w 2000 1.1.1.1 | Out-String

Hdr "2e. Charge reseau actuelle et programmes les plus connectes"
try {
  (Get-Counter '\Network Interface(*)\Bytes Total/sec' -SampleInterval 2 -MaxSamples 3 -ErrorAction Stop).CounterSamples |
    Where-Object { $_.CookedValue -gt 0 } |
    Format-Table InstanceName, @{n='Ko/s';e={[math]::Round($_.CookedValue/1KB,1)}} -AutoSize | Out-String
} catch { Write-Output "Compteur indisponible (Windows non anglais) - ignore" }
Get-NetTCPConnection -State Established -ErrorAction SilentlyContinue | Group-Object OwningProcess |
  Sort-Object Count -Descending | Select-Object -First 10 |
  ForEach-Object { "{0,4} connexions  {1}" -f $_.Count, (Get-Process -Id $_.Name -ErrorAction SilentlyContinue).ProcessName }

Hdr "2f. VPN / tunnels / proxy"
Get-VpnConnection -ErrorAction SilentlyContinue | Format-Table Name, ConnectionStatus -AutoSize | Out-String
Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object { $_.InterfaceDescription -match 'VPN|TAP|WireGuard|Wintun|Tunnel|OpenVPN|Fortinet|Cisco|NordLynx|Proton' } |
  Format-Table Name, InterfaceDescription, Status -AutoSize | Out-String
netsh winhttp show proxy | Out-String
Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' |
  Select-Object ProxyEnable, ProxyServer, AutoConfigURL | Format-List

Hdr "2g. Deconnexions / reconnexions Wi-Fi (24 h)"
try {
  $ev = Get-WinEvent -FilterHashtable @{ LogName='Microsoft-Windows-WLAN-AutoConfig/Operational'; Id=8001,8003; StartTime=(Get-Date).AddHours(-24) } -ErrorAction Stop
  Write-Output ("Connexions (8001): {0}   Deconnexions (8003): {1}" -f ($ev | Where-Object Id -eq 8001).Count, ($ev | Where-Object Id -eq 8003).Count)
  $ev | Where-Object Id -eq 8003 | Select-Object -First 15 | ForEach-Object {
    $r = ($_.Message -split "`n" | Where-Object { $_ -match 'Reason|Raison' } | Select-Object -First 1)
    "{0}  {1}" -f $_.TimeCreated, ("$r").Trim()
  }
} catch { Write-Output "Aucun evenement trouve sur 24 h" }

Hdr "3a. Serveurs DNS actuels"
$SysDns = (Get-DnsClientServerAddress -AddressFamily IPv4 | Where-Object { $_.ServerAddresses } |
           Select-Object -ExpandProperty ServerAddresses | Select-Object -Unique)
$SysDns

Hdr "3b. Temps de resolution DNS sans cache (ms, noms aleatoires)"
$domains = 'google.com','cloudflare.com','wikipedia.org','amazon.com'
$servers = @($SysDns | Select-Object -First 1) + @($Gw, '1.1.1.1', '8.8.8.8', '9.9.9.9') | Where-Object { $_ } | Select-Object -Unique
foreach ($s in $servers) {
  $t = @()
  for ($i = 0; $i -lt 8; $i++) {
    $name = "nx{0}.{1}" -f (Get-Random -Maximum 999999999), $domains[$i % 4]
    $ms = (Measure-Command { Resolve-DnsName $name -Server $s -Type A -DnsOnly -NoHostsFile -QuickTimeout -ErrorAction SilentlyContinue | Out-Null }).TotalMilliseconds
    $t += [math]::Round($ms)
  }
  $med = ($t | Sort-Object)[[int]($t.Count/2)]
  "{0,-16} mediane {1,4} ms   ({2})" -f $s, $med, ($t -join ' ')
}

Hdr "4. Debit + latence sous charge (Ookla Speedtest CLI officiel)"
$dir = Join-Path $env:TEMP "speedtest_cli"
$exe = Join-Path $dir "speedtest.exe"
try {
  if (-not (Test-Path $exe)) {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $zip = Join-Path $dir "st.zip"
    Invoke-WebRequest "https://install.speedtest.net/app/cli/ookla-speedtest-1.2.0-win64.zip" -OutFile $zip -UseBasicParsing
    Expand-Archive $zip -DestinationPath $dir -Force
  }
  & $exe --accept-license --accept-gdpr -f human-readable | Out-String
} catch {
  Write-Output "Speedtest CLI indisponible. Faites le test manuel : https://www.waveform.com/tools/bufferbloat (notez la note A-F et les chiffres)."
}

Write-Output ""; Write-Output "Rapport enregistre : $Out"
Stop-Transcript | Out-Null
