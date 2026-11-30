# 에셋과 편집 방법

## 원본 열기

Blender 4.5 LTS에서 **art/dalbam-pocha.blend** 를 엽니다. **01 Dalbam Alley** 씬에는 골목과 다섯 종류의 캐릭터가 있습니다. **02 Prop Library** 씬에서 의자·테이블·음식·병을 개별로 볼 수 있습니다. **03 Master Skin and Clips** 씬의 아마추어와 Action Editor에서 공통 스킨과 9개 클립을 편집합니다. 텍스처를 파일 안에 패킹했습니다.

게임은 Y축이 위이고 Blender는 Z축이 위입니다. glTF 가져오기·내보내기가 축을 변환합니다. 1단위는 1m입니다. 플레이어 키는 약 1.9m이며 착석과 장애물 판정 좌표는 `shared/world.mjs`에 있습니다. 가구를 옮길 때 서버의 좌표도 함께 수정하세요.

| 에셋 | 원본 / 배포 위치 | 주요 제작 방식 |
| --- | --- | --- |
| 골목과 천막 | `src/alley.js` → `client/assets/alley.glb` | 주름진 경사 지붕, 프레임과 롤 커튼, 반투명 창, 등롱과 전구, 한글 간판, 상가·실외기·전선·맨홀 |
| 실내와 화장실 | 같은 환경 GLB | 4인 테이블 4개, 16개 의자, 조리대·냄비·선풍기·냉장고, 타일·변기·세면대·거울·배수구·열린 철문 |
| 젤리 신체 | `tools/make_jelly.py` → `client/assets/jelly.glb` | 부드러운 거리장 합성, marching cubes, 평균 법선, 정점당 최대 4개 스킨 가중치 |
| 캐릭터 외형 | `src/actor.js` → `art/cast-0.glb` ~ `cast-4.glb` | 직장인, 대학생, 등산객, 단골손님, 앞치마를 입은 사장님. 몸과 의상 색, 머리, 안경, 모자, 넥타이와 손 소켓 |
| 테이블 소품 | `src/props.js` → `art/props.glb` | 병 목·어깨·입구의 회전체 단면, 열린 병과 잔량선, 라벨, 잔·거품, 국물·어묵 꼬치, 계란말이, 땅콩, 주류 박스와 빗자루 |
| 미리보기와 시트 | `tools/studio.mjs` | 게임과 같은 모델·카메라 렌더러로 4개 초상화와 8칸 캐릭터 시트 생성 |
| 소리 | `src/audio.js` | 노이즈, 필터, 오실레이터로 환경음과 개별 효과음을 실시간 합성 |

신체는 하나의 연속 메시이며 6,898개 정점과 13,792개 삼각형을 사용합니다. 16개 본이 골반·척추·가슴·머리와 양쪽의 위팔·아래팔·손·허벅지·정강이·발을 담당합니다. 메시에 색 영역 조회용 UV가 있습니다. 런타임에서는 캐릭터별 팔레트를 적용하고 소품을 본에 부착합니다. 원본에는 Idle, Walk, Run, Cheers, Drink, Sit, Stumble, Fall, Recover가 들어 있습니다. 건배 시 게임은 GLB의 Cheers 클립에서 팔을 뻗은 자세를 읽어 현재 포즈와 부드럽게 섞습니다. 마시기는 손을 입으로 유도하고 잔을 기울이는 별도 동작입니다.

## 스크립트로 재생성

개발 의존성은 `npm ci`로 설치합니다. 신체 재생성에는 Python 3, NumPy, SciPy, scikit-image가 필요합니다. 게임 실행만 할 때는 이 도구들이 필요하지 않습니다.

```sh
python tools/make_jelly.py
npm run studio
blender --background --factory-startup --python-exit-code 1 --python tools/blender_source.py
npm run build
```

`studio`는 로컬 임시 HTTP 서버와 Chrome을 사용해 캐릭터, 환경, 소품, 초상화를 내보냅니다. `blender_source.py`는 GLB를 불러와 세 개의 씬을 만들고 원본 파일을 저장합니다. 조립 스크립트를 다시 실행하면 생성한 .blend가 교체되므로 수동 편집본은 다른 이름으로 보관하세요.

Blender에서 편집한 뒤 별도 GLB로 내보내는 예시는 아래와 같습니다.

```sh
blender --background art/dalbam-pocha.blend --python-exit-code 1 --python tools/export_blend.py -- alley edited-alley.glb
blender --background art/dalbam-pocha.blend --python-exit-code 1 --python tools/export_blend.py -- jelly edited-jelly.glb
```

편집한 결과를 확인한 후 대응하는 `client/assets/alley.glb` 또는 `jelly.glb`에 반영하면 게임이 바로 로드합니다. 환경의 카메라 가림 처리는 `pochaRole` 사용자 속성(fixed, roof, walls, toilet, front)과 세 벽 그룹의 순서를 사용합니다. 베이스 리그는 본 이름과 UV의 색 영역 좌표를 유지해야 기존 의상·손 소켓과 호환됩니다. 런타임 의상 형태를 바꿀 때는 `src/actor.js`도 수정합니다.

## 출처와 라이선스

게임용 메시, 스킨, 캐릭터 의상, 포장마차 로고·간판·상표, 재질 패턴, 합성 효과음, 녹화물은 이 프로젝트에서 제작했습니다. 병은 초록 소주, 투명 소주, 갈색·초록 맥주의 형태를 공유하고 독자 라벨을 사용합니다. 실제 주류 회사의 라벨이나 타 게임의 모델·음원을 포함하지 않습니다.

- 렌더러와 glTF 도구는 Three.js 0.180.0, WebSocket 서버는 ws 8.18.3입니다. 각 MIT 고지문을 동봉했습니다. [Three.js](Three-MIT.txt) · [ws](ws-MIT.txt)
- 붓글씨에는 YoonDesign의 East Sea Dokdo, 본문과 소형 간판에는 Gowun Dodum을 사용합니다. 두 글꼴은 SIL Open Font License 1.1로 제공됩니다. 사용 글자 중심의 WOFF2 서브셋과 저작권·라이선스 전문을 동봉했습니다. 글꼴이 없는 닉네임 글자는 시스템 글꼴로 표시합니다. [East Sea Dokdo 원본](https://github.com/google/fonts/tree/main/ofl/eastseadokdo) · [OFL](EastSeaDokdo-OFL.txt) · [Gowun Dodum 원본](https://github.com/google/fonts/tree/main/ofl/gowundodum) · [OFL](GowunDodum-OFL.txt)
- 글꼴을 갱신하려면 두 원본 TTF를 같은 디렉터리에 둔 다음 fontTools와 Brotli가 설치된 Python에서 `python tools/subset_fonts.py 원본디렉터리`를 실행합니다. 간판 텍스처에 반영하려면 이어서 `npm run studio`를 실행합니다.
- esbuild와 Playwright는 빌드·검증 도구입니다. Blender 실행 파일, Python 배포본, 브라우저 바이너리는 패키지에 포함하지 않습니다.

