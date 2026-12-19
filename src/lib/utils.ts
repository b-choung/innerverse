import { createCn } from "cn/config";

// globals.css의 커스텀 글자 크기를 등록한다. 없으면 text-section 등이 색상으로 간주되어 지워진다.
// shadcn이 추가한 컴포넌트의 `from "cn"`은 "@/lib/utils"로 바꾼다.
export const cn = createCn({
  extend: { classGroups: { "font-size": [{ text: ["caption", "section", "display"] }] } },
});
