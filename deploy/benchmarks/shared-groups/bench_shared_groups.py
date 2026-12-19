"""Measure the local test API with one sequential HTTP connection."""
import argparse
import http.client
import json
import math
import os
import platform
import re
import statistics
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

WARMUP = 10
REQUESTS = 50
PAUSE_SECONDS = 0.25
TIMEOUT_SECONDS = 30

def canonical(payload):
    value = dict(payload)
    for key in ("owned", "joined", "invitations"):
        value[key] = sorted(value[key], key=lambda item: item["id"])
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))

def percentile(values, fraction):
    ordered = sorted(values)
    return ordered[max(0, math.ceil(len(ordered) * fraction) - 1)]

def container_metadata():
    template = (
        '{"image":{{json .Config.Image}},"imageId":{{json .Image}},'
        '"memoryBytes":{{.HostConfig.Memory}},"nanoCpus":{{.HostConfig.NanoCpus}}}'
    )
    try:
        result = subprocess.run(
            ["sudo", "-n", "docker", "inspect", "--format", template, "jcm-perf-api"],
            capture_output=True, text=True, timeout=15
        )
        if result.returncode:
            return {"captureError": result.stderr.strip()}
        return json.loads(result.stdout)
    except (OSError, subprocess.SubprocessError, ValueError) as error:
        return {"captureError": str(error)}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("label", help="before-1, before-2, before-3, after-1, ...")
    args = parser.parse_args()
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", args.label):
        raise SystemExit("결과 이름은 영문·숫자·하이픈·밑줄로 지정해 주세요.")

    directory = Path.home() / "jcm-perf"
    results = directory / "results"
    results.mkdir(mode=0o700, exist_ok=True)
    destination = results / (args.label + ".json")
    if destination.exists():
        raise SystemExit("같은 이름의 결과가 이미 있습니다. 다른 이름을 지정해 주세요.")
    session = json.loads((directory / "session.json").read_text(encoding="utf-8"))
    if session.get("apiBase") != "http://127.0.0.1:18080":
        raise SystemExit("테스트 API 주소가 다릅니다.")
    baseline = json.loads(
        (directory / "baseline-response.json").read_text(encoding="utf-8")
    )
    if len(baseline["joined"]) != 150:
        raise SystemExit("기준 응답의 참여 모임 수가 150개가 아닙니다.")
    reference = canonical(baseline)
    metadata = container_metadata()
    started_at = datetime.now(timezone.utc).isoformat()
    connection = http.client.HTTPConnection(
        "127.0.0.1", 18080, timeout=TIMEOUT_SECONDS
    )
    samples, failure = [], None
    phase, index = "warmup", 0

    def fetch():
        reused = connection.sock is not None
        started = time.perf_counter_ns()
        connection.request(
            "GET", "/api/shared-groups",
            headers={
                "Authorization": "Bearer " + session["accessToken"],
                "Accept": "application/json",
                "Accept-Encoding": "identity"
            }
        )
        response = connection.getresponse()
        body = response.read()
        elapsed_ms = (time.perf_counter_ns() - started) / 1_000_000
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status}")
        if canonical(json.loads(body)) != reference:
            raise RuntimeError("저장된 기준 응답과 내용이 다릅니다.")
        return {"elapsedMs": elapsed_ms, "responseBytes": len(body),
                "connectionReused": reused, "serverWillClose": response.will_close}

    try:
        print(f"[{args.label}] 워밍업 {WARMUP}회 시작", flush=True)
        for index in range(1, WARMUP + 1):
            if index > 1:
                time.sleep(PAUSE_SECONDS)
            fetch()
        print(f"[{args.label}] 본 측정 {REQUESTS}회 시작", flush=True)
        phase = "measurement"
        for index in range(1, REQUESTS + 1):
            time.sleep(PAUSE_SECONDS)
            samples.append(fetch())
            if index % 10 == 0:
                print(f"측정 진행: {index}/{REQUESTS}", flush=True)
    except KeyboardInterrupt:
        failure = {"phase": phase, "request": index, "message": "사용자가 측정을 중단했습니다."}
    except (OSError, http.client.HTTPException, RuntimeError, ValueError, KeyError, TypeError) as error:
        failure = {"phase": phase, "request": index, "message": str(error)}
    finally:
        connection.close()

    complete = failure is None and len(samples) == REQUESTS
    summary = None
    if complete:
        values = [sample["elapsedMs"] for sample in samples]
        sizes = [sample["responseBytes"] for sample in samples]
        summary = {
            "meanMs": statistics.fmean(values),
            "medianMs": statistics.median(values),
            "p95Ms": percentile(values, 0.95),
            "minMs": min(values),
            "maxMs": max(values),
            "responseBytesMin": min(sizes),
            "responseBytesMax": max(sizes)
        }
    report = {
        "label": args.label, "startedAt": started_at,
        "finishedAt": datetime.now(timezone.utc).isoformat(),
        "api": "http://127.0.0.1:18080/api/shared-groups",
        "python": platform.python_version(), "container": metadata,
        "groups": 150, "concurrency": 1, "connection": "HTTP/1.1 persistent",
        "warmup": WARMUP, "plannedRequests": REQUESTS,
        "pauseSeconds": PAUSE_SECONDS, "timeoutSeconds": TIMEOUT_SECONDS,
        "successfulMeasuredRequests": len(samples),
        "complete": complete, "failure": failure, "summary": summary,
        "p95Method": "nearest rank", "samples": samples
    }
    descriptor = os.open(
        destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600
    )
    with os.fdopen(descriptor, "w", encoding="utf-8") as output:
        json.dump(report, output, ensure_ascii=False, indent=2)
    if not complete:
        print("측정 중단:", failure)
        print("부분 결과 저장:", destination)
        raise SystemExit(1)

    print(f"\n[{args.label}] 성공 {len(samples)}/{REQUESTS}, 오류 0")
    print(f"평균: {summary['meanMs']:.2f} ms")
    print(f"중앙값(p50): {summary['medianMs']:.2f} ms")
    print(f"p95: {summary['p95Ms']:.2f} ms")
    print(f"최소 / 최대: {summary['minMs']:.2f} / {summary['maxMs']:.2f} ms")
    print(f"응답 크기: {summary['responseBytesMin']} ~ {summary['responseBytesMax']} bytes")
    if "captureError" in metadata:
        print("참고: 컨테이너 설정 자동 기록 실패")
    print("결과 저장:", destination)

if __name__ == "__main__":
    main()

