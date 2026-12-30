$ErrorActionPreference='Stop'
$voice=Join-Path $env:LOCALAPPDATA 'HuifangAI\speech-v1'
[void][IO.Directory]::CreateDirectory($voice)
$py=Join-Path $voice 'venv\Scripts\python.exe'
if(!(Test-Path -LiteralPath $py)){
 python -m venv (Join-Path $voice 'venv')
 if($LASTEXITCODE){throw 'Please install 64-bit Python 3.11 to 3.13 for Windows.'}
}
& $py -m pip install --disable-pip-version-check --only-binary=:all: 'sherpa-onnx==1.13.3' 'numpy==2.3.5' 'pycaw==20251023' 'psutil==7.2.2' 'capture-system-or-process-audio==1.4.2' 'PyAudioWPatch==0.2.12.9'
if($LASTEXITCODE){throw 'Speech dependency installation failed.'}
$models=@{
 'sherpa-onnx-streaming-zipformer-zh-14M-2023-02-23.tar.bz2'='2CBD71B640D9C37D3784F29367333A4577B0398B62E9DEEED418170B081CBA8B'
 'silero_vad.onnx'='9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6'
 'sherpa-onnx-qwen3-asr-0.6B-int8-2026-03-25.tar.bz2'='393f8a14e2f5fb96746aaab342997a40641001fbd5bf9592a080a8329178ee96'
}
foreach($name in $models.Keys){
 $file=Join-Path $voice $name
 if(!(Test-Path -LiteralPath $file) -or (Get-FileHash -LiteralPath $file).Hash -ne $models[$name]){
  Write-Host "Downloading $name"
  $temp="$file.part"
  curl.exe -fSL --retry 2 --connect-timeout 25 -o $temp "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/$name"
  if($LASTEXITCODE){throw 'Speech model download failed.'}
  if((Get-FileHash -LiteralPath $temp).Hash -ne $models[$name]){throw 'Invalid model download.'}
  Move-Item -LiteralPath $temp -Destination $file -Force
 }
 if($name.EndsWith('.tar.bz2')){
  tar.exe -xf $file -C $voice
  if($LASTEXITCODE){throw 'Speech model extraction failed.'}
 }
}
& $py -B -X utf8 (Join-Path $PSScriptRoot 'stream.py') check
if($LASTEXITCODE){throw 'Speech model test failed.'}
Write-Host 'Speech is ready. Reopen CallSprig.'
