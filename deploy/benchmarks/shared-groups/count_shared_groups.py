"""Count SELECT statements for one test API request using existing MySQL statistics."""
import argparse
import json
import os
import subprocess
import time
import urllib.request
import urllib.error
from datetime import datetime, timezone
from pathlib import Path
from bench_shared_groups import canonical, container_metadata

COUNTER_SQL = """
SELECT COALESCE(SUM(COUNT_STAR), 0)
FROM performance_schema.events_statements_summary_by_account_by_event_name
WHERE USER = 'jcm_perf' AND EVENT_NAME = 'statement/sql/select';
"""

def count_selects():
    command = [
        "sudo", "-n", "docker", "exec", "-i",
        "jeongchongmu-prod-db-1", "sh", "-c",
        'export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; '
        'exec mysql --no-defaults --user=root --batch --skip-column-names'
    ]
    process = subprocess.run(
        command, input=COUNTER_SQL, capture_output=True,
        text=True, encoding="utf-8", timeout=15
    )
    if process.returncode:
        raise RuntimeError("SELECT 카운터 조회 실패:\n" + process.stderr)
    value = process.stdout.strip()
    if not value.isascii() or not value.isdecimal():
        raise RuntimeError("카운터 값이 숫자가 아닙니다: " + value)
    return int(value)

def fetch(session, reference):
    request = urllib.request.Request(
        "http://127.0.0.1:18080/api/shared-groups",
        headers={
            "Authorization": "Bearer " + session["accessToken"],
            "Accept": "application/json",
            "Accept-Encoding": "identity"
        }
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            payload = json.load(response)
    except urllib.error.HTTPError as error:
        raise RuntimeError(f"조회 API 오류: HTTP {error.code}") from error
    if canonical(payload) != reference:
        raise RuntimeError("저장된 기준 응답과 내용이 다릅니다.")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("stage", choices=("before", "after"))
    args = parser.parse_args()
    directory = Path.home() / "jcm-perf"
    destination = directory / "results" / (args.stage + "-select-count.json")
    if destination.exists():
        raise SystemExit("같은 단계의 SELECT 측정 결과가 이미 있습니다.")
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

    print("카운터 측정 전 API 연결 확인", flush=True)
    fetch(session, reference)
    quiet_before = count_selects()
    time.sleep(3)
    quiet_after = count_selects()
    idle_change = quiet_after - quiet_before
    print("요청 없는 3초 동안 SELECT 증가:", idle_change, flush=True)
    if idle_change != 0:
        raise SystemExit("다른 작업이 카운터에 영향을 주고 있습니다. 결과를 보내주세요.")

    samples = []
    for number in range(1, 4):
        before = count_selects()
        fetch(session, reference)
        after = count_selects()
        delta = after - before
        if delta < 0:
            raise SystemExit("누적 카운터가 초기화된 것으로 보입니다.")
        samples.append({"request": number, "before": before, "after": after,
                        "selectCount": delta})
        print(f"요청 {number}: SELECT {delta}회", flush=True)
        time.sleep(0.25)

    report = {
        "stage": args.stage, "recordedAt": datetime.now(timezone.utc).isoformat(),
        "api": "http://127.0.0.1:18080/api/shared-groups",
        "mysqlUser": "jcm_perf", "eventName": "statement/sql/select",
        "groups": 150, "idleSeconds": 3, "idleSelectChange": idle_change,
        "container": metadata, "samples": samples,
        "consistent": len({sample["selectCount"] for sample in samples}) == 1
    }
    destination.parent.mkdir(mode=0o700, exist_ok=True)
    descriptor = os.open(
        destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600
    )
    with os.fdopen(descriptor, "w", encoding="utf-8") as output:
        json.dump(report, output, ensure_ascii=False, indent=2)
    print("모든 응답이 개선 전 기준과 일치합니다.")
    print("3회 SELECT 횟수 동일:", report["consistent"])
    print("결과 저장:", destination)

if __name__ == "__main__":
    main()

