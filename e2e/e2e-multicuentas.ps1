# E2E multi-cuenta: valida que las dos cuentas sembradas por la API
# (aluciov89 / AntoVillarreal) NO se vean datos entre si.
#
# Pensado para el stack de esta rama (docker-compose.multicuentas.yml):
#   $env:E2E_BASE_URL = "http://localhost:5051"
#   pwsh -File e2e/e2e-multicuentas.ps1
#
# Es re-ejecutable: cada corrida crea clientes/ventas nuevos con sufijo de
# timestamp, de modo que las BD de prueba pueden acumular datos sin romper.
$ErrorActionPreference = "Stop"
$Base = $env:E2E_BASE_URL
if ([string]::IsNullOrWhiteSpace($Base)) { $Base = "http://localhost:5051" }
$S = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$global:pass = 0; $global:fail = 0
function Check([string]$name, [bool]$cond, [string]$detail = "") {
  if ($cond) { $global:pass++; Write-Host "  PASS $name" }
  else { $global:fail++; Write-Host "  FAIL $name $detail" }
}
function Api([string]$method, [string]$path, $body = $null, [string]$token = $null) {
  if ($method -eq "GET" -and $body -is [string]) { $token = $body; $body = $null }
  $h = @{"Content-Type" = "application/json" }
  if ($token) { $h["Authorization"] = "Bearer $token" }
  $p = @{Uri = "$Base$path"; Method = $method; Headers = $h; SkipHttpErrorCheck = $true; StatusCodeVariable = "sc" }
  if ($null -ne $body) { $p["Body"] = ($body | ConvertTo-Json -Depth 8) }
  $r = Invoke-RestMethod @p
  return @{status = [int]$sc; body = $r }
}
function Ok($r) { return ($null -ne $r.body -and $r.body.isSuccess -eq $true) }
function Jwt($token) {
  $seg = $token.Split('.')[1].Replace('-', '+').Replace('_', '/')
  switch ($seg.Length % 4) { 2 { $seg += '==' } 3 { $seg += '=' } }
  return [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($seg)) | ConvertFrom-Json
}
function Login([string]$user, [string]$pass) {
  $r = Api POST "/login" @{username = $user; password = $pass; rememberMe = $false }
  Check "login $user" (Ok $r) ($r.body.message)
  $tok = $r.body.data.token
  $claims = Jwt $tok
  return @{user = $user; token = $tok; accountId = $claims.accountId; role = $claims.role }
}

Write-Output "== 1. Login de las dos cuentas sembradas =="
$A = Login "aluciov89" "123456"
$B = Login "AntoVillarreal" "AntoBebe2020!"
Check "ambas son owner" ($A.role -eq "owner" -and $B.role -eq "owner")
Check "accountId distinto por cuenta" ($A.accountId -ne $B.accountId -and $A.accountId -ne "00000000-0000-0000-0000-000000000000" -and $B.accountId -ne "00000000-0000-0000-0000-000000000000") "$($A.accountId) vs $($B.accountId)"

Write-Output "== 2. Cada cuenta crea su propio cliente/proveedor/venta =="
function New-Client($tok, [string]$tag) {
  $r = Api POST "/Client" @{name = "Multi"; lastName = "$tag-$S"; address = "Calle 1"; phone = "+5212345678"; email = "multi_${tag}_$S@test.com"; birthDate = "1991-02-03" } $tok
  Check "cliente $tag" (Ok $r) ($r.body.message)
  return $r.body.data.id
}
function New-Provider($tok, [string]$tag) {
  $r = Api POST "/Provider" @{name = "Prov $tag $S"; acronym = "P$($tag.Substring(0,1).ToUpper())"; email = "prov_${tag}_$S@test.com"; phone = "5512345678"; providerContactName = "Contacto"; depositPercentage = 30; finalPaymentDaysBefore = 7; profitPercentage = 15 } $tok
  Check "proveedor $tag" (Ok $r) ($r.body.message)
  return $r.body.data.id
}
function New-Sale($tok, $clientId, $providerId, [string]$tag) {
  $travel = (Get-Date).ToUniversalTime().AddDays(45).ToString("o")
  $r = Api POST "/Sale" @{
    clientId = $clientId
    providers = @(@{providerId = $providerId; reservationNumber = "MC-$S" })
    description = "Venta multi $S"
    totalAmount = 1000
    isDollar = $false
    profitPercentage = 10
    requiredDeposit = 200
    finalPaymentDueDate = (Get-Date).ToUniversalTime().AddDays(20).ToString("o")
    travelDate = $travel
    returnDate = (Get-Date).ToUniversalTime().AddDays(50).ToString("o")
  } $tok
  Check "venta $tag" (Ok $r) ($r.body.message)
  return $r.body.data.id
}
$CA = New-Client $A.token "A"; $PA = New-Provider $A.token "A"
$CB = New-Client $B.token "B"; $PB = New-Provider $B.token "B"
$SA = New-Sale $A.token $CA $PA "A"
$SB = New-Sale $B.token $CB $PB "B"

Write-Output "== 3. Folio inicial y secuencia por cuenta =="
$fa = Api PATCH "/User/folio-start" @{folioStart = 1000 } $A.token
$fb = Api PATCH "/User/folio-start" @{folioStart = 5000 } $B.token
Check "folio A configurado" (Ok $fa) ($fa.body.message)
Check "folio B configurado" (Ok $fb) ($fb.body.message)
$payA = Api POST "/Payment" @{saleId = $SA; paymentDate = (Get-Date).ToUniversalTime().ToString("o"); amount = 50 } $A.token
$payB = Api POST "/Payment" @{saleId = $SB; paymentDate = (Get-Date).ToUniversalTime().ToString("o"); amount = 50 } $B.token
Check "pago A con folio >= 1000" ((Ok $payA) -and ($payA.body.data.folioNumber -ge 1000)) "folio $($payA.body.data.folioNumber)"
Check "pago B con folio >= 5000" ((Ok $payB) -and ($payB.body.data.folioNumber -ge 5000)) "folio $($payB.body.data.folioNumber)"

Write-Output "== 4. Listados solo con datos propios =="
$lSA = Api GET "/Sale" $A.token; $lSB = Api GET "/Sale" $B.token
$aIds = @($lSA.body.data.items | ForEach-Object { $_.id })
$bIds = @($lSB.body.data.items | ForEach-Object { $_.id })
$cA = @((Api GET "/Client" $A.token).body.data.items | ForEach-Object { $_.id })
$cB = @((Api GET "/Client" $B.token).body.data.items | ForEach-Object { $_.id })
Check "A ve su venta" ($aIds -contains $SA)
Check "B ve su venta" ($bIds -contains $SB)
Check "A NO ve venta de B" (-not ($aIds -contains $SB))
Check "B NO ve venta de A" (-not ($bIds -contains $SA))
Check "A NO ve cliente de B" (-not ($cA -contains $CB))
Check "B NO ve cliente de A" (-not ($cB -contains $CA))

Write-Output "== 5. Acceso directo cross-tenant prohibido =="
Check "A NO lee venta B" (-not (Ok (Api GET "/Sale/$SB" $A.token)))
Check "B NO lee cliente A" (-not (Ok (Api GET "/Client/$CA" $B.token)))
Check "A NO lee payment B" (-not (Ok (Api GET "/Payment/$($payB.body.data.id)" $A.token)))
Check "B NO paga venta A" (-not (Ok (Api POST "/Payment" @{saleId = $SA; paymentDate = (Get-Date).ToUniversalTime().ToString("o"); amount = 10 } $B.token)))

Write-Output "== 6. Dashboard aislado =="
$dA = Api GET "/Dashboard/cards" $A.token; $dB = Api GET "/Dashboard/cards" $B.token
Check "dashboard A ok" (Ok $dA)
Check "dashboard B ok" (Ok $dB)
$pendA = @($dA.body.data.pendingSettlementSales | ForEach-Object { $_.id })
$pendB = @($dB.body.data.pendingSettlementSales | ForEach-Object { $_.id })
Check "dashboard A sin venta de B" (-not ($pendA -contains $SB))
Check "dashboard B sin venta de A" (-not ($pendB -contains $SA))

Write-Output "== 7. Paginacion con contrato de dev =="
$pA = Api GET "/Sale?page=1&pageSize=1" $A.token
Check "A pagina 1 item" ((Ok $pA) -and ($pA.body.data.items.Count -eq 1))
Check "A totalCount > 0" ($pA.body.data.totalCount -gt 0) "totalCount $($pA.body.data.totalCount)"
$big = Api GET "/Sale?page=1&pageSize=500" $A.token
Check "pageSize cap 100" ($big.body.data.pageSize -eq 100) "pageSize $($big.body.data.pageSize)"

Write-Output "== 8. Avatar de perfil (se refleja sin F5) =="
$jpg = Get-ChildItem -Path "$PSScriptRoot" -Filter *.jpg | Select-Object -First 1
$png = Get-ChildItem -Path "$PSScriptRoot" -Filter *.png | Select-Object -First 1
if (-not $jpg -or -not $png) {
  Check "imagenes de prueba en e2e/" $false "faltan archivos .jpg/.png"
} else {
  function Upload-Avatar($tok, $file) {
    $r = Invoke-RestMethod -Uri "$Base/User/avatar" -Method POST `
      -Headers @{Authorization = "Bearer $tok" } -Form @{file = $file} -SkipHttpErrorCheck
    return @{body = $r }
  }
  function Download-Avatar($url, $tok) {
    try {
      $headers = @{}
      if ($tok) { $headers["Authorization"] = "Bearer $tok" }
      $r = Invoke-WebRequest -Uri "$Base$url" -Headers $headers `
        -UseBasicParsing
      return @{status = $r.StatusCode; ct = "$($r.Headers['Content-Type'])"; len = $r.RawContentLength }
    } catch {
      return @{status = [int]$_.Exception.Response.StatusCode; ct = ""; len = 0 }
    }
  }
  $u1 = Upload-Avatar $A.token $jpg
  Check "A sube avatar jpg" (Ok $u1) ($u1.body.message)
  $url1 = $u1.body.data
  Check "URL versionada" ($url1 -match '^/User/avatar/\d+\?v=\d+$') $url1
  Check "me A refleja avatar" ((Api GET "/User/me" $A.token).body.data.userIconUrl -eq $url1)

  $u2 = Upload-Avatar $B.token $png
  Check "B sube avatar png" (Ok $u2) ($u2.body.message)

  $d1 = Download-Avatar $url1 $A.token
  Check "A descarga su avatar" ($d1.status -eq 200 -and $d1.len -eq $jpg.Length) "status $($d1.status) len $($d1.len) vs $($jpg.Length)"
  Check "content-type de A es jpeg" ($d1.ct -like 'image/jpeg*') $d1.ct

  Start-Sleep -Milliseconds 1100
  $u3 = Upload-Avatar $A.token $png
  Check "A cambia avatar a png" (Ok $u3) ($u3.body.message)
  $url3 = $u3.body.data
  Check "URL cambia al subir otra foto" ($url3 -ne $url1) "$url1 -> $url3"
  $d3 = Download-Avatar $url3 $A.token
  Check "A recibe la foto nueva" ($d3.status -eq 200 -and $d3.len -eq $png.Length -and $d3.ct -like 'image/png*') "status $($d3.status) len $($d3.len) ct $($d3.ct)"

  $crossB = Download-Avatar $u2.body.data $A.token
  $crossA = Download-Avatar $url3 $B.token
  Check "A NO lee avatar de B" ($crossB.status -eq 404) "status $($crossB.status)"
  Check "B NO lee avatar de A" ($crossA.status -eq 404) "status $($crossA.status)"
  $anon = Download-Avatar $url3 $null
  Check "avatar exige token" ($anon.status -eq 401) "status $($anon.status)"

  # Regresión: un body JSON (sin multipart) debe dar 400, no un 500 opaco.
  $json = Invoke-WebRequest -Uri "$Base/User/avatar" -Method POST `
    -Headers @{Authorization = "Bearer $($A.token)"; "Content-Type" = "application/json" } `
    -Body '{"file":"x"}' -UseBasicParsing -SkipHttpErrorCheck
  Check "avatar rechaza petición no multipart" ($json.StatusCode -eq 400) "status $($json.StatusCode)"
}

Write-Output ""
Write-Output "RESULTADO: $global:pass pass, $global:fail fail"
if ($global:fail -gt 0) { exit 1 }
