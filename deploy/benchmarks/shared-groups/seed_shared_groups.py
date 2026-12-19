# Run on the Oracle server after preparing ~/jcm-perf/session.json and api.env.
# Inserts synthetic fixtures using jcm_perf, scoped to jcm_index_bench.
import json
import os
import subprocess
import urllib.request
import urllib.error
import uuid
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

directory = Path.home() / "jcm-perf"
session = json.loads((directory / "session.json").read_text(encoding="utf-8"))
base = "http://127.0.0.1:18080"
if session.get("apiBase") != base:
    raise SystemExit("테스트 API 주소가 다릅니다.")
viewer = session["user"]["id"]

def api():
    request = urllib.request.Request(
        base + "/api/shared-groups",
        headers={"Authorization": "Bearer " + session["accessToken"]}
    )
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        raise SystemExit(f"HTTP {error.code}: {error.read().decode('utf-8')}")

def uid(label):
    return str(uuid.uuid5(uuid.NAMESPACE_URL, "jcm-shared-perf/" + label))

def literal(value):
    if isinstance(value, int):
        return str(value)
    return "CONVERT(X'" + str(value).encode("utf-8").hex() + "' USING utf8mb4)"

def insert(table, columns, rows):
    values = ",\n".join(
        "(" + ",".join(literal(value) for value in row) + ")" for row in rows
    )
    names = ",".join("`" + column + "`" for column in columns)
    return f"INSERT INTO `{table}` ({names}) VALUES\n{values};"

initial = api()
if any(initial[key] for key in ("owned", "joined", "invitations")):
    raise SystemExit("이미 모임 데이터가 있습니다. 중복 생성하지 않고 종료합니다.")
if (directory / "baseline-response.json").exists():
    raise SystemExit("기준 응답 파일이 이미 있습니다. 상태 확인이 필요합니다.")

now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S.%f")
owners = [uid(f"owner/{i}") for i in range(15)]
friends = [uid(f"friend/{i}") for i in range(100)]
friendships = {friend: uid(f"friendship/{i}") for i, friend in enumerate(friends)}
names = {
    **{owner: f"bench-owner-{i:02d}" for i, owner in enumerate(owners)},
    **{friend: f"bench-friend-{i:03d}" for i, friend in enumerate(friends)},
    viewer: session["user"]["fullName"]
}
documents = {owner: [] for owner in owners}
groups, memberships, expected = [], [], {}

for number in range(150):
    owner = owners[number // 10]
    group_id = uid(f"group/{number}")
    selected = [friends[(number * 3 + offset) % 100] for offset in range(3)]
    users = [owner, viewer] + selected
    member_ids = ["owner", "viewer"] + [f"guest-{friends.index(f):03d}" for f in selected]
    people = [
        {"id": member, "name": names[user], "userId": user}
        for member, user in zip(member_ids, users)
    ]
    amount = 25000 + (number % 10) * 5000
    closed, completed = number % 3 != 0, number % 3 == 2
    expenses = [
        {
            "id": f"expense-{i:02d}", "name": f"bench-expense-{i:02d}",
            "date": f"2026-11-{i + 1:02d}", "payer": "owner",
            "amount": amount, "category": "other",
            "items": [{"mode": "equal", "amount": amount, "people": member_ids}]
        }
        for i in range(20)
    ]
    payments = [
        {
            "id": f"payment-{i}", "from": member, "to": "owner",
            "amount": amount * 4, "voided": False, "kind": "final",
            "at": "2026-11-21T00:00:00Z"
        }
        for i, member in enumerate(member_ids[1:])
    ] if completed else []
    event = {
        "id": f"bench-event-{number:03d}", "name": f"bench-group-{number:03d}",
        "type": "모임", "start": "2026-11-01", "end": "2026-11-01",
        "people": people, "expenses": expenses, "payments": payments,
        "revisions": [], "closed": closed, "settlementFinalized": completed,
        "settlementMethod": "net", "dirty": False
    }
    documents[owner].append(event)
    groups.append((group_id, owner, event["id"], "owner", now))
    memberships.extend(
        (group_id, user, member, now)
        for user, member in zip(users[1:], member_ids[1:])
    )
    expected[group_id] = {
        "event": event, "ownerName": names[owner],
        "connectedMemberIds": sorted(member_ids[1:]),
        "friendMemberIds": {
            "member:" + friendships[friend]: member
            for friend, member in zip(selected, member_ids[2:])
        }
    }

sql = [
    "SET SESSION innodb_lock_wait_timeout=5;",
    "START TRANSACTION;",
    insert("user", ["id", "full_name", "nickname", "created_at", "updated_at"],
           [(user, names[user], names[user], now, now) for user in owners + friends]),
    insert("member_friendship", ["id", "user_low", "user_high", "requested_by", "status"],
           [(friendships[f], min(viewer, f), max(viewer, f), viewer, "accepted")
            for f in friends]),
    insert("account_data_head", ["user_id", "revision"], [(owner, 1) for owner in owners]),
    insert("account_data", ["user_id", "revision", "payload", "created_at"], [
        (owner, 1, json.dumps(
            {"friends": [], "groups": [], "events": documents[owner]},
            ensure_ascii=False, separators=(",", ":")
        ), now) for owner in owners
    ]),
    insert("shared_group", ["id", "owner_user_id", "event_id", "owner_member_id", "created_at"], groups),
    insert("shared_group_member", ["group_id", "user_id", "member_id", "joined_at"], memberships),
    "COMMIT;"
]
sql_text = "\n".join(sql)
(directory / "seed.sql").write_text(sql_text, encoding="utf-8")
command = [
    "sudo", "docker", "exec", "-i",
    "--env-file", str(directory / "api.env"),
    "jeongchongmu-prod-db-1", "sh", "-c",
    'export MYSQL_PWD="$JEONGCHONGMU_DB_PASSWORD"; '
    'exec mysql --no-defaults --user=jcm_perf --database=jcm_index_bench '
    '--default-character-set=utf8mb4 --batch'
]
process = subprocess.run(command, input=sql_text, text=True, encoding="utf-8",
                         capture_output=True)
if process.returncode:
    raise SystemExit("DB 입력 실패:\n" + process.stderr)
print("테스트 DB 입력 완료")

result = api()
assert not result["owned"] and not result["invitations"], "예상하지 못한 총무 모임 또는 초대"
assert len(result["joined"]) == 150, "참여 모임 수 불일치"
assert {item["sharing"]["id"] for item in result["joined"]} == set(expected), "모임 ID 불일치"
for item in result["joined"]:
    target = expected[item["sharing"]["id"]]
    for field, value in target["event"].items():
        if field != "id":
            assert item[field] == value, f"원본 데이터 불일치: {field}"
    for field in ("ownerName", "connectedMemberIds", "friendMemberIds"):
        assert item["sharing"][field] == target[field], f"회원 연결 불일치: {field}"
    assert item["readOnly"] is True
    assert item["id"] == "shared:" + item["sharing"]["id"]

descriptor = os.open(
    directory / "baseline-response.json", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600
)
with os.fdopen(descriptor, "w", encoding="utf-8") as output:
    json.dump(result, output, ensure_ascii=False)

counts = Counter(
    "정산 완료" if event["settlementFinalized"] else "정산 중" if event["closed"] else "진행 중"
    for event in result["joined"]
)
print("참여 모임:", len(result["joined"]))
print("상태별:", dict(counts))
print("지출:", sum(len(event["expenses"]) for event in result["joined"]))
print("원본 데이터 및 모임별 친구 연결 검증 통과")
print("개선 전 응답 저장 완료")

