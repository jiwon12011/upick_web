# 본문 글꼴 (Pretendard Variable, 자체 호스팅)

- `PretendardVariable-ksx.woff2` — 공식 Pretendard v1.3.9 `PretendardVariable.woff2`를
  KS X 1001 완성형 한글 2,350자(EUC-KR B0A1–C8FE) + 공식 서브셋(`Pretendard-Regular.subset.woff2`) cmap의 한글 밖 글자(라틴·기호)
  + 라틴-1 보충(U+00A0-00FF)·라틴 확장-A(U+0100-017F)·일반 구두점(U+2000-206F) + 사이트 기호(▶ ｜ ↻)로 자르고(3,365자, 374KB),
  굵기 축을 400–900으로 좁힌 파일. 라이선스: SIL OFL 1.1 (`LICENSE.txt`, 글꼴 name 테이블에도 저작권·라이선스 유지).
- `css/fonts.css` — 이 파일 + 드문 글자용 공식 다이나믹 서브셋 조각(범위가 겹치지 않음) + 대체 글꼴 메트릭. 모든 페이지 head에서 preload.

다시 만들 때 (fonttools + brotli):

```sh
# ksx.txt (U+XXXX 줄 단위) = KS X 1001 한글 2,350: [ord(bytes([h,l]).decode('euc_kr')) for h in 0xB0..0xC8 for l in 0xA1..0xFE]
#   + 공식 Pretendard-Regular.subset.woff2 cmap 중 한글(AC00–D7A3) 밖 글자 + U+00A0-00FF U+0100-017F U+2000-206F U+25B6 U+FF5C U+21BB U+0360
pyftsubset PretendardVariable.woff2 --unicodes-file=ksx.txt --layout-features+=tnum,pnum,case,frac,numr,dnom,sups,subs,zero \
  --name-IDs='*' --name-legacy --name-languages='*' --output-file=sub.ttf
python3 -c "from fontTools.ttLib import TTFont; from fontTools.varLib import instancer as i; g=i.instantiateVariableFont(TTFont('sub.ttf'),{'wght':(400,400,900)}); g.flavor='woff2'; g.save('PretendardVariable-ksx.woff2')"
python3 tools/genfontcss.py pretendardvariable-dynamic-subset.css PretendardVariable-ksx.woff2 ../../css/fonts.css
```

사이트 문구에 KS X 1001 밖의 글자를 자주 쓰게 되면(관리자 수정 포함) 위 목록에 더해 다시 만든다 — 그 전에도 깨지지 않고 해당 조각만 jsDelivr에서 받는다.

- 잘라 낸 파일이라 OFL 예약 글꼴 이름 조항에 따라 내부 이름을 "UPICK Sans KS"로 바꿨다. 다시 만들면 이름도 다시 바꾼다(CSS의 font-family 이름은 그대로).
