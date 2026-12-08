# AWS 모바일 앱 우선 배포

첫 출시는 모바일 앱만 제공한다. Cloudflare에서는 `jeongchongmu.app`의 DNS를 관리하고, EC2에서 Spring Boot·MySQL·Redis·Caddy를 실행한다. 웹 프론트 호스팅과 운영 웹용 CORS 변경은 이 배포에 포함하지 않는다. 기존 Expo 웹 개발 기능은 유지한다.

| 용도 | 주소 |
| --- | --- |
| 모바일 API 루트 | `https://api.jeongchongmu.app` |
| 이용약관 | `https://api.jeongchongmu.app/public/terms` |
| 개인정보 처리방침 | `https://api.jeongchongmu.app/public/privacy` |
| 회원 탈퇴 안내·처리 | `https://api.jeongchongmu.app/public/delete-account` |

위 주소는 배포 목표이며 아직 실제 연결·게시·메일 수신을 확인한 주소가 아니다. 본주소에 웹 앱을 배포하지 않아도 된다. 앱은 API에 직접 연결한다. 현재 공개 안내 페이지의 기존 소유권·인증·약관 게시 규칙은 유지한다.

## EC2 생성 전

- 리전·인스턴스 유형은 아직 미정이다. Ubuntu 24.04 LTS 플랫폼 이미지를 사용하고, 선택한 EC2의 ARM64/x86_64 아키텍처와 맞춘다.
- 현재 컨테이너 메모리 제한 합계는 약 2.5GiB다. OS·Docker 여유를 포함해 **4GB 이상을 초기 운영 권장값**으로 잡는다. 1GB `micro`에 현재 구성을 그대로 넣는 것은 권하지 않는다. 실제 수용량은 부하 테스트로 확인한다.
- AWS의 **Free tier eligible** 표시는 무기한 무료라는 뜻이 아니다. 현재 신규 계정 혜택은 크레딧과 기간 제한이 있으므로 계정 생성 시점·요금제·남은 크레딧 및 생성 화면의 예상 비용을 확인한다. [AWS EC2 프리티어](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html)
- 루트 EBS는 암호화를 켠 `gp3` 30GB부터 검토한다. Docker 이미지·DB·덤프 임시 공간·로컬 백업이 함께 사용하므로 디스크 사용량을 감시하고 운영 데이터가 늘면 확장한다. EBS·공인 IPv4도 계정 혜택 적용 여부를 확인한다.
- SSH 키를 PC에 보관한다. 퍼블릭 서브넷·인터넷 게이트웨이 경로·공인 IPv4를 사용한다. 단일 VM 구성에 NAT Gateway·로드 밸런서는 필요하지 않다.
- 보안 그룹 인바운드: TCP 22는 관리자 공인 IP `/32`, TCP 80·443은 `0.0.0.0/0`. DB 3306·Redis 6379·API 8080은 공개하지 않는다. 기본 아웃바운드는 Docker 이미지 다운로드·SMTP·푸시·환율 조회가 가능하도록 유지한다.

## 서버 준비와 파일 전달

Ubuntu 서버에 [Docker 공식 Ubuntu 설치 절차](https://docs.docker.com/engine/install/ubuntu/)로 Docker Engine과 Compose 플러그인을 설치한다. 다음 경로는 서버의 Ubuntu 사용자로 준비한다.

```sh
sudo install -d -o ubuntu -g ubuntu /opt/jeongchongmu /opt/jeongchongmu/backend /opt/jeongchongmu/backend/build /opt/jeongchongmu/backend/build/libs
sudo apt-get update
sudo apt-get install -y util-linux gzip
sudo docker compose version
```

`deploy/check-config.cjs`는 Node 22 이상이 필요하다(`node:util.parseEnv`). 배포용 Node는 [Node 공식 설치 안내](https://nodejs.org/en/download)에 따라 22 이상을 사용하고 `node --version`으로 확인한다. 서버에는 JRE가 API 컨테이너로 제공되므로 별도 Java 설치는 필요하지 않다. JAR 빌드는 Java 21이 설치된 PC/CI에서 한다.

PC PowerShell에서 저장소 루트를 기준으로 실행한다. 아래 키·IP 예시를 실제 본인 값으로 바꾼다.

```powershell
cd backend
.\gradlew.bat bootJar
cd ..
$sshKey = 'C:\본인키경로\jeongchongmu.pem'
$serverAddress = 'ubuntu@EC2_공인_IP'
scp -i $sshKey backend/Dockerfile backend/.dockerignore "${serverAddress}:/opt/jeongchongmu/backend/"
scp -i $sshKey backend/build/libs/jeongchongmu-api-0.1.0.jar "${serverAddress}:/opt/jeongchongmu/backend/build/libs/"
scp -i $sshKey -r deploy "${serverAddress}:/opt/jeongchongmu/"
```

## DNS와 최초 기동

Cloudflare DNS에 `api` A 레코드를 만들고 EC2 공인 IPv4를 지정한다. 초기 프록시 상태는 **DNS only**로 둔다. Caddy가 직접 HTTPS 인증서를 발급·갱신하며 80·443이 외부에서 연결되어야 한다. 이후 Cloudflare 프록시를 켜려면 실제 클라이언트 IP 신뢰 설정과 SSE 연결을 함께 점검한다. 자동 할당 공인 IP는 EC2 중지·시작으로 바뀔 수 있으므로 바뀌면 DNS도 갱신한다. 고정 IP는 별도 과금 조건을 확인한다.

서버에서:

```sh
cd /opt/jeongchongmu
umask 077
cp deploy/production.env.example .env.production
chmod 600 .env.production
nano .env.production
```

서로 다른 DB·루트·Redis 비밀번호, 실제 SMTP 발신 설정, 필요한 경우 최초 관리자와 푸시 설정을 입력한다. `.env.production`은 Git·채팅·스크린샷에 공유하지 않는다. 템플릿의 API 도메인은 실제 구매한 `api.jeongchongmu.app`으로 준비돼 있다. 최초 관리자 생성 후에는 bootstrap 네 값을 지우고 API 컨테이너를 재생성한다.

```sh
node deploy/check-config.cjs .env.production
sudo docker compose --project-name jeongchongmu-prod --env-file .env.production -f deploy/compose.yml --profile public up -d --build
sudo docker compose --project-name jeongchongmu-prod --env-file .env.production -f deploy/compose.yml --profile public ps
curl --fail https://api.jeongchongmu.app/health/ready
```

같은 프로젝트 이름 `jeongchongmu-prod`를 계속 사용한다. 프로젝트 이름을 바꾸면 다른 볼륨이 만들어져 기존 DB가 비어 보일 수 있다. `down --volumes`는 운영 데이터 삭제 명령이므로 운영에 사용하지 않는다.

## 백업·로그와 모바일 연결

- API·DB·Redis·Caddy의 Docker 로그는 컨테이너별 10MB 파일 3개로 회전한다. [Docker local 로그 드라이버](https://docs.docker.com/engine/logging/drivers/local/)
- [DB 백업·복원 안내](BACKUP.md)에 따라 수동 백업·빈 DB 복원 검증을 끝내고 systemd 타이머를 설치한다. EC2 장애에 대비한 외부 보관은 S3 버킷·IAM 역할·수명주기 정책을 실제 설정한 뒤 확인한다.
- `frontend/eas.json`의 preview·production은 `EXPO_PUBLIC_API_URL=https://api.jeongchongmu.app`을 사용한다. 공개 주소이므로 비밀값이 아니다. development는 기존 로컬 설정을 사용한다. [EAS 빌드 설정](https://docs.expo.dev/build/eas-json/)
- 서버 HTTPS가 준비된 뒤 `frontend/`에서 `npx eas-cli build --platform android --profile preview`로 APK를 빌드해 실제 기기에 설치한다. EAS 프로젝트 연결·서명·계정은 별도로 준비한다. iOS 실제 원격 푸시는 개발/배포 빌드와 APNs 설정이 필요하다.

## 실제 사용자에게 공개하기 전

`/health/ready` 성공은 DB·Redis 연결 확인이다. 약관·개인정보 처리방침 시행 문서가 없으면 신규 가입 503은 의도한 동작이다. 운영 정보와 보유·파기 절차를 확정하고 관리자 게시 기능으로 시행 문서를 공개한다. 실제 SMTP 인증·비밀번호 복구 메일, 푸시, 계정 삭제와 공개 탈퇴 페이지, 휴대폰 두 대의 친구·공유 모임·정산·재로그인·서버 재시작 후 데이터 유지, 백업 복원, 장애 감시를 확인한 뒤 공개한다. 문서 경로를 마련한 것을 게시 완료나 스토어 출시 완료로 표시하지 않는다.
