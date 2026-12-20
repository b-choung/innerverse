"""GeoNames 덤프에서 src/features/profile/cities.json을 만든다. CC BY 4.0, https://www.geonames.org

받을 파일(https://download.geonames.org/export/dump/)을 DATA_DIR에 풀어 둔다:
  KR.zip -> KR/, cities15000.zip -> cities15000/, alternateNamesV2.zip -> alt/
현재 cities.json은 2026-12-20에 받은 덤프로 만들었다(덤프는 매일 바뀐다).
실행: python3 -I scripts/build-cities.py DATA_DIR
"""
import json
import pathlib
import sys

data = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).resolve().parent.parent / "src/features/profile/cities.json"


def rows(path):
    with open(data / path, encoding="utf-8") as f:
        for line in f:
            yield line.rstrip("\n").split("\t")


korea = [r for r in rows("KR/KR.txt") if r[7] in ("ADM1", "ADM2")]
abroad = [r for r in rows("cities15000/cities15000.txt")
          if r[8] != "KR" and (int(r[14]) >= 500_000 or r[7] == "PPLC")]

wanted = {r[0] for r in korea + abroad}
names = {}  # geonameid -> (우선순위, 이름)
for p in rows("alt/alternateNamesV2.txt"):
    if p[2] != "ko" or p[1] not in wanted:
        continue
    preferred, short, colloquial, historic = (p[i] == "1" for i in range(4, 8))
    if colloquial or historic:
        continue
    rank = (preferred, not short)
    if p[1] not in names or rank > names[p[1]][0]:
        names[p[1]] = (rank, p[3])


# 같은 나라에 한글 이름이 겹치는 도시(geonameid)는 성 이름을 붙인다.
PROVINCE = {"1810821": "푸젠", "1810820": "장시", "1815456": "장쑤", "1816080": "허베이",
            "1810845": "안후이", "9181182": "허난", "1793505": "장쑤", "8400694": "저장"}
# 덤프의 한글 이름이 옛 행정명이거나 한자인 곳.
RENAMED = {"강원도": "강원특별자치도", "전라북도": "전북특별자치도", "경상북도 군위군": "대구광역시 군위군",
           "인천광역시 彌鄒忽區": "인천광역시 미추홀구"}


def ko(row):
    name = names[row[0]][1] if row[0] in names else row[1]
    return f"{name} ({PROVINCE[row[0]]})" if row[0] in PROVINCE else name


provinces = {r[10]: RENAMED.get(ko(r), ko(r)) for r in korea if r[7] == "ADM1"}
cities = []
for r in korea:
    # 광역시·특별시는 그 자체로 고를 수 있게 하고, 도는 넣지 않는다.
    if r[7] == "ADM1" and not provinces[r[10]].endswith("시"):
        continue
    # 한글 이름이 없는 국내 항목은 세종의 중복 항목뿐이다.
    if r[0] not in names:
        continue
    name = ko(r) if r[7] == "ADM1" else f"{provinces[r[10]]} {ko(r)}"
    cities.append([RENAMED.get(name, name), r[1], "KR", float(r[4]), float(r[5]), r[17]])
for r in sorted(abroad, key=lambda r: -int(r[14])):
    cities.append([ko(r), r[1], r[8], float(r[4]), float(r[5]), r[17]])

out.write_text("[\n" + ",\n".join(json.dumps(c, ensure_ascii=False, separators=(",", ":")) for c in cities) + "\n]\n", encoding="utf-8")
print(len(cities), "곳, 한글 이름 없음", sum(r[0] not in names for r in korea + abroad))
