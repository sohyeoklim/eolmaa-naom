# GitHub 검사와 수동 배포

GitHub 저장소는 `sohyeoklim/Treasurer_Jeong`, 작업·배포 브랜치는 `dev`다. 코드를 푸시하면 검사하고, 서버 배포는 Actions에서 직접 실행한다. **Deploy API**와 **Deploy Web**을 제공한다. 웹의 최초 DNS 설정과 운영 방법은 [웹 배포](WEB-DEPLOYMENT.md)를 따른다. 앱 APK·스토어 배포는 포함하지 않는다.

## 처음 한 번 설정

1. 저장소 Settings → General → Default branch를 `dev`로 변경한다. GitHub의 ‘Run workflow’ 버튼을 쓰려면 기본 브랜치에 수동 실행 워크플로가 있어야 한다. [공식 수동 실행 안내](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
2. 이번 자동화 파일을 `dev`에 커밋·푸시한다. `.github/workflows/`, `deploy/`의 배포 스크립트·웹 설정, 관련 테스트·문서, `.gitattributes`, `.gitignore`를 함께 반영한다. 기존 로컬 변경도 확인해 누락된 파일을 커밋한다.
3. Settings → Secrets and variables → Actions에서 아래 Repository Variables와 Repository Secrets를 등록한다. 별도 Environment나 환경 승인 설정은 필요하지 않다.

| 구분 | 이름 | 값 |
| --- | --- | --- |
| Variable | `DEPLOY_HOST` | 현재 서버 IP 또는 SSH 호스트명 |
| Variable | `DEPLOY_USER` | `ubuntu` |
| Variable | `DEPLOY_PORT` | `22` (생략 시 22) |
| Secret | `SSH_PRIVATE_KEY` | 배포용 SSH 개인키 파일의 전체 내용 |
| Secret | `SSH_KNOWN_HOSTS` | 서버의 공개 호스트 키를 검증한 known_hosts 한 줄 |

개인키와 `.env.production`은 저장소·채팅에 붙여 넣지 않는다. SSH 개인키는 GitHub Secrets 입력란에만 등록한다. 배포용 키를 별도로 만들 경우 공개키를 서버의 `ubuntu` 사용자 `~/.ssh/authorized_keys`에 등록한다. 워크플로는 암호 입력 없는 키와 비대화형 `sudo -n` 사용이 가능한 배포 계정을 전제로 한다.

`SSH_KNOWN_HOSTS`는 현재 SSH로 접속한 서버에서 아래 명령으로 만든다. 첫 번째 명령의 `실제_서버_IP`를 `DEPLOY_HOST` 값으로 바꾼다. 출력은 서버의 공개키이며 개인키가 아니다. 포트가 22가 아니면 호스트 부분을 `[IP]:포트` 형식으로 지정한다.

```bash
awk '{print "실제_서버_IP", $1, $2}' /etc/ssh/ssh_host_ed25519_key.pub
sudo -n true
```

서버는 기존 `/opt/jeongchongmu`, `.env.production`, `deploy/backup-db.sh`, 실행 중인 `jeongchongmu-prod` Compose 스택을 사용한다. SSH 방화벽에서 GitHub 실행기의 접속도 가능해야 한다. 기존 관리자 PC 접속이 된다는 사실만으로 GitHub 실행기의 SSH 접속까지 확인한 것으로 취급하지 않는다.

## 평소 수정과 배포

- `dev` 푸시 또는 `dev`/`main` 대상 PR → **Checks**가 프론트 테스트·타입 검사·웹/Android/iOS 번들과 백엔드 테스트·JAR 빌드를 실행한다.
- 백엔드 검사에는 실행기 내부의 폐기용 MySQL 8.4·Redis 8과 별도 마이그레이션 시험 DB를 사용한다. 서버 DB·비밀번호를 CI에 제공하지 않는다.
- 배포할 때 Actions → **Deploy API** → **Run workflow** → `dev`를 선택한다. 선택한 커밋의 검사를 다시 통과한 뒤 같은 실행에서 만든 JAR만 배포한다. `dev` 이외의 브랜치에서는 배포 검사가 실패한다.
- 웹 화면은 Actions → **Deploy Web**에서 동일하게 배포한다. 웹과 API는 같은 운영 배포 그룹에서 순서대로 실행된다. 웹은 기존 서버의 프록시만 재생성하며 API·DB는 유지한다.
- SSH 연결은 등록한 호스트 키와 일치해야 하며, 개인키는 실행기 임시 폴더에만 기록한 뒤 정리한다. 서드파티 SSH 액션 없이 OpenSSH를 사용하고 공식 액션은 커밋 SHA로 고정한다.

## 서버에서 수행하는 일

1. 업로드 파일 체크섬과 경로를 확인하고 동시 배포를 잠근다.
2. 기존 API 컨테이너의 Compose 파일 목록을 읽어 메모리 제한·개발 가입 허용 같은 기존 override를 유지한다. 이전 릴리스의 이미지 선택 override만 새것으로 교체한다.
3. 서버 아키텍처에 맞게 이미지를 먼저 빌드하고 기존 백업 스크립트가 성공해야 진행한다. 이 단계의 실패는 실행 중인 API를 교체하지 않는다.
4. DB·Redis·프록시를 재생성하지 않고 API 컨테이너만 새 이미지로 교체한다. Flyway는 새 API 시작 시 실행한다. 단일 API 컨테이너 구성이라 교체 중 짧은 중단이 있을 수 있다.
5. 컨테이너의 healthcheck와 공개 `/health/ready`를 확인한다. 성공하면 기존 수동 배포용 JAR·Dockerfile 경로도 새 버전으로 갱신하고 `.last-deployment`에 커밋과 이미지 정보를 기록한다.

릴리스는 `.deploy-incoming/<실행번호>-<재시도번호>`에 보관한다. 이전 이미지 ID는 그 안의 `previous-image.txt`에 남는다. 시작·공개 readiness가 실패하면 GitHub에서 실패로 표시하며 DB를 자동 복원하거나 마이그레이션을 되돌리지 않는다. Flyway 적용 상태를 확인한 뒤 호환되는 이미지 또는 별도 복구 절차를 선택한다. 릴리스 폴더·이미지는 자동 정리하지 않으므로 디스크 사용량을 확인한다.

## 검증 범위

로컬에서 actionlint로 워크플로의 문법·job 연결을 검사한다. 폐기용 파일과 명령 어댑터로 업로드 손상, 빌드·백업 실패 시 기존 API 보존, Compose override 유지, readiness 실패 시 파일 승격 중단을 실제 스크립트로 검증한다. 이 어댑터 테스트는 실제 Docker 배포·SSH·운영 DB 검증을 대체하지 않는다. 첫 GitHub 검사와 수동 배포는 설정을 등록하고 커밋·푸시한 뒤 확인한다.
