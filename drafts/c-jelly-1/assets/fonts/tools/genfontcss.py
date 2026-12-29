import re, sys
from fontTools.ttLib import TTFont
dyn, font, out = sys.argv[1:4]
ks = set(TTFont(font).getBestCmap())
def ranges(cps):
    cps = sorted(cps); rs = []
    if not cps: return ''
    s = p = cps[0]
    for c in cps[1:]:
        if c == p + 1: p = c; continue
        rs.append((s, p)); s = p = c
    rs.append((s, p))
    return ', '.join(('U+%x' % a) if a == b else ('U+%x-%x' % (a, b)) for a, b in rs)
css = open(dyn).read()
faces = re.findall(r"subset\.(\d+)\.woff2\) format\('woff2-variations'\);\s*unicode-range: ([^;]+);", css)
B = []
for n, ur in faces:
    cps = set()
    for part in ur.split(','):
        part = part.strip()[2:]
        a, _, b = part.partition('-')
        cps.update(range(int(a, 16), int(b or a, 16) + 1))
    rest = cps - ks
    if rest: B.append((int(n), ranges(rest)))
BASE = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/web/variable/woff2-dynamic-subset/'
o = []
o.append('''/* Pretendard Variable — 자체 호스팅(성능: 조각 폰트가 스크롤 도중 도착할 때마다 문서 전체가 다시 배치되던 비용 제거).
   Copyright (c) 2021 Kil Hyung-jin, with Reserved Font Name Pretendard. SIL Open Font License 1.1 — assets/fonts/LICENSE.txt
   ① 본 글꼴: 공식 PretendardVariable.woff2(v1.3.9)를 KS X 1001 완성형 한글 2,350자 + 공식 서브셋(Pretendard-*.subset.woff2)의 라틴·기호 + 라틴-1 보충·라틴 확장-A·일반 구두점(NBSP 등) + 사이트 기호(▶ ｜ ↻)로
      자르고 굵기 축만 400–900으로 좁힌 파일(사이트가 쓰는 굵기 400–900, 기본값 400 → 그 범위 글자 모양은 원본과 같다). 모든 페이지 head에서 preload.
   ② 드문 글자: 관리자 페이지로 바뀐 문구에 ① 밖의 글자가 오면 그 글자 묶음만 jsDelivr 공식 다이나믹 서브셋 조각에서 받는다(①과 범위가 겹치지 않음 → 평소엔 요청 0).
   ③ 대체 글꼴(Apple SD Gothic Neo) 세로 메트릭을 Pretendard에 맞춘다(스왑 때 줄 높이 흔들림 최소화, --font-body에서 사용).
   재생성: unicode-range는 글꼴 cmap에서 만든 값 — 글꼴 파일을 바꾸면 함께 다시 만든다. 굵기 서술자는 ①②가 같아야 한 묶음으로 고른다(400 900). */''')
o.append(f"@font-face {{ font-family: 'Pretendard Variable'; font-style: normal; font-weight: 400 900; font-display: swap; src: url(../assets/fonts/PretendardVariable-ksx.woff2) format('woff2-variations'), url(../assets/fonts/PretendardVariable-ksx.woff2) format('woff2'); unicode-range: {ranges(ks)}; }}")
for n, r in B:
    o.append(f"@font-face {{ font-family: 'Pretendard Variable'; font-style: normal; font-weight: 400 900; font-display: swap; src: url({BASE}PretendardVariable.subset.{n}.woff2) format('woff2-variations'); unicode-range: {r}; }}")
o.append("@font-face { font-family: 'Pretendard Fallback'; src: local('Apple SD Gothic Neo'), local('AppleSDGothicNeo-Regular'); ascent-override: 95.21%; descent-override: 24.12%; line-gap-override: 0%; }")
open(out, 'w').write('\n'.join(o) + '\n')
print('B faces', len(B), 'of', len(faces))
