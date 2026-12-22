import { useId } from "react";
import { isDark, type Look, type Shape } from "./garment";

// 服のイラスト。「形＋色＋見分けるための特徴を1〜2個」だけで描く。
const TOP = "M74 40C84 52 116 52 126 40L144 49L142 178H58L56 49Z";
const LONG = "M56 49C42 54 37 72 33 96L24 164L44 169L62 104Z";
const SHORT = "M56 49C42 54 32 70 23 90L46 103L62 88Z";
const PANTS = "M62 28H138L148 174H110L100 86L90 174H52Z";
const SHOE = "M26 116C28 100 36 88 42 86C52 94 66 94 74 84C86 96 100 106 120 112C146 118 170 122 174 140H26Z";
const SOCK = "M72 30H108V104C112 120 140 134 146 152C150 168 134 174 120 170C96 164 76 146 72 122Z";
const BOXERS = "M46 60H154L166 142L114 150L100 118L86 150L34 142Z";

const BODY: Partial<Record<Shape, string>> = { pants: PANTS, denim: PANTS, shoes: SHOE, socks: SOCK, boxers: BOXERS };

export function GarmentArt({ look, label, hanger = false }: { look: Look; label: string; hanger?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { shape, color, pattern } = look;
  const dark = isDark(color);
  const mark = dark ? "#f7ead6" : "#5b5148";
  const fill = pattern === "plain" ? color : `url(#f${id})`;
  const body = BODY[shape] ?? TOP;
  const sleeve = BODY[shape] ? null : shape === "tee" || shape === "polo" ? SHORT : LONG;
  const soft = { stroke: fill, strokeWidth: 7, strokeLinejoin: "round" } as const; // 角を丸くする
  const arm = sleeve && (
    <>
      <path d={sleeve} fill={fill} {...soft} />
      <path d={sleeve} fill="#000" stroke="#000" strokeWidth="7" strokeLinejoin="round" opacity={dark ? 0.24 : 0.13} />
    </>
  );
  return (
    <svg className="art" viewBox={hanger ? "0 -60 200 260" : "0 0 200 200"} role="img" aria-label={label}>
      {hanger && <path d={`M100 ${body === PANTS ? 20 : 34}V-4C100 -14 113 -16 113 -29A13 13 0 0 0 87 -29${body === PANTS ? "M66 22H134" : "M74 42L100 26L126 42"}`} fill="none" stroke="#6b5645" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />}
      <defs>
        {pattern === "border" && (
          <pattern id={`f${id}`} width="22" height="22" patternUnits="userSpaceOnUse">
            <rect width="22" height="22" fill={color} /><rect width="22" height="8" y="8" fill="#fffaf2" />
          </pattern>
        )}
        {pattern === "stripe" && (
          <pattern id={`f${id}`} width="11" height="14" patternUnits="userSpaceOnUse">
            <rect width="11" height="14" fill={color} /><rect width="2.6" height="14" x="4.2" fill="#fffaf2" opacity=".85" />
          </pattern>
        )}
      </defs>
      {arm}{arm && <g transform="matrix(-1 0 0 1 200 0)">{arm}</g>}
      <path d={body} fill={fill} {...soft} />
      <Mark shape={shape} color={color} mark={mark} />
    </svg>
  );
}

function Mark({ shape, color, mark }: { shape: Shape; color: string; mark: string }) {
  const l = { fill: "none", stroke: mark, strokeWidth: 3.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  const dots = (ys: number[]) => ys.map((y) => <circle key={y} cx="100" cy={y} r="3.4" fill={mark} />);
  const neck = <path d="M75 40C85 53 115 53 125 40" {...l} />;
  const collar = <path d="M74 36L86 66L100 49L114 66L126 36Q100 48 74 36Z" fill={color} {...{ stroke: mark, strokeWidth: 3.4, strokeLinejoin: "round" }} />;
  const high = <path d="M76 42V24Q100 31 124 24V42Q100 56 76 42Z" fill={color} stroke={mark} strokeWidth="3.4" strokeLinejoin="round" />;
  const hem = <path d="M60 166H140" {...l} />;
  switch (shape) {
    case "tee": case "longTee": return neck;
    case "shirt": return <>{collar}{dots([86, 112, 138, 164])}</>;
    case "standShirt": return <><path d="M76 40L80 28Q100 46 120 28L124 40Q100 58 76 40Z" fill={color} stroke={mark} strokeWidth="3.4" strokeLinejoin="round" />{dots([78, 106, 134, 162])}</>;
    case "polo": return <>{collar}{dots([76, 92])}</>;
    case "sweat": return <>{neck}{hem}</>;
    case "knit": return <>{neck}{hem}<path d="M70 92l8 8 8-8 8 8 8-8 8 8 8-8 8 8 8-8" {...l} /></>;
    case "halfZip": return <>{high}<path d="M100 29V92" {...l} />{hem}</>;
    case "cardigan": return <><path d="M74 38L100 92L126 38Q100 54 74 38Z" fill="#fffaf2" stroke={mark} strokeWidth="3.4" strokeLinejoin="round" />{dots([112, 137, 162])}</>;
    case "hoodie": return <><path d="M72 44Q62 16 100 14Q138 16 128 44Q114 62 100 62Q86 62 72 44Z" fill={color} stroke={mark} strokeWidth="3.4" /><path d="M85 42Q84 28 100 28Q116 28 115 42Q100 54 85 42Z" fill={mark} opacity=".5" /><path d="M100 63V178" {...l} /></>;
    case "jacket": return <>{high}<path d="M100 29V178" {...l} />{hem}</>;
    case "down": return <><path d="M60 84H140M60 114H140M60 144H140" {...l} />{high}<path d="M100 29V178" {...l} /></>;
    case "pants": return <><path d="M61 44H139" {...l} /><path d="M96 46L90 64M104 46L110 64" {...l} /></>;
    case "denim": return <g stroke="#e3a65c"><path d="M61 44H139M100 46V72M66 46Q70 64 58 68M134 46Q130 64 142 68" {...l} stroke="#e3a65c" /></g>;
    case "shoes": return <><rect x="22" y="142" width="156" height="14" rx="7" fill="#fffaf2" stroke={mark === "#f7ead6" ? "#303033" : mark} strokeWidth="2.6" /><path d="M82 94L72 106M96 104L86 116M111 112L102 124" {...l} /></>;
    case "socks": return <path d="M72 48H108M73 124Q88 124 94 144" {...l} />;
    case "boxers": return <path d="M46 74H154" {...l} />;
  }
}
