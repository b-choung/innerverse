"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { BirthInput } from "@/lib/domain/types";
import { FieldError, SelectField, TextField } from "./fields";

type Place = BirthInput["place"];
type City = [label: string, english: string, country: string, latitude: number, longitude: number, timezone: string];

const countries = new Intl.DisplayNames(["ko"], { type: "region" });
const cityLabel = ([label, , country]: City) => (country === "KR" ? label : `${label}, ${countries.of(country) ?? country}`);

export type ManualPlace = { label: string; latitude: string; longitude: string; timezone: string };
export type PlaceDraft = { manual: boolean; selected: Place | null; fields: ManualPlace };

export function toPlace({ manual, selected, fields }: PlaceDraft): Place {
  if (!manual) return selected ?? { label: "", latitude: Number.NaN, longitude: Number.NaN, timezone: "" };
  const number = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));
  return { label: fields.label, latitude: number(fields.latitude), longitude: number(fields.longitude), timezone: fields.timezone };
}

export function CityField({ draft, onChange, error }: { draft: PlaceDraft; onChange: (draft: PlaceDraft) => void; error?: string }) {
  const [cities, setCities] = useState<City[] | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    import("./cities.json").then((module) => setCities(module.default as City[]));
  }, []);

  const needle = query.trim().toLowerCase();
  const matches =
    needle && cities
      ? cities
          .filter(([label, english]) => label.includes(needle) || english.toLowerCase().includes(needle))
          // 광역시·도시 자체를 그 아래의 구보다 먼저 보여 준다.
          .sort((a, b) => a[0].split(" ").length - b[0].split(" ").length)
          .slice(0, 10)
      : [];
  const field = (key: keyof ManualPlace) => ({
    value: draft.fields[key],
    onChange: (event: { target: { value: string } }) => onChange({ ...draft, fields: { ...draft.fields, [key]: event.target.value } }),
  });
  const toggle = (
    <Button type="button" variant="link" className="px-0" onClick={() => onChange({ ...draft, manual: !draft.manual })}>
      {draft.manual ? "도시 목록에서 찾기" : "목록에 없는 곳 직접 입력하기"}
    </Button>
  );

  if (draft.manual) {
    return (
      <fieldset className="space-y-4">
        <legend className="text-caption font-semibold">출생지 직접 입력</legend>
        <TextField label="지명" {...field("label")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="위도 (북위 +, 남위 −)" inputMode="text" {...field("latitude")} />
          <TextField label="경도 (동경 +, 서경 −)" inputMode="text" {...field("longitude")} />
        </div>
        <SelectField label="시간대" {...field("timezone")}>
          <option value="">선택해 주세요</option>
          {Intl.supportedValuesOf("timeZone").map((zone) => (
            <option key={zone}>{zone}</option>
          ))}
        </SelectField>
        <FieldError id="place-error" message={error} />
        {toggle}
      </fieldset>
    );
  }

  if (draft.selected) {
    return (
      <div>
        <p className="text-caption font-semibold">출생 도시</p>
        <p>{draft.selected.label}</p>
        <p className="text-caption text-muted-foreground">시간대 확인: {draft.selected.timezone}</p>
        <Button type="button" variant="link" className="px-0" onClick={() => onChange({ ...draft, selected: null })}>
          다른 도시 선택
        </Button>
      </div>
    );
  }

  return (
    <div>
      <TextField label="출생 도시 검색" value={query} onChange={(event) => setQuery(event.target.value)} error={error} placeholder="예: 서울, 부산, 도쿄" />
      <p role="status" className="text-caption text-muted-foreground">
        {!cities ? "도시 목록을 불러오는 중입니다." : needle ? (matches.length ? `${matches.length}곳` : "찾는 도시가 없습니다.") : ""}
      </p>
      <ul className="divide-y divide-border">
        {matches.map((city) => (
          <li key={`${city[0]}|${city[2]}`}>
            <button
              type="button"
              className="min-h-11 w-full cursor-pointer text-left hover:bg-accent"
              onClick={() => onChange({ ...draft, selected: { label: cityLabel(city), latitude: city[3], longitude: city[4], timezone: city[5] } })}
            >
              {cityLabel(city)}
            </button>
          </li>
        ))}
      </ul>
      {toggle}
    </div>
  );
}
