export const CATEGORY_NAMES = {
  hat: "Hat", shirt: "Shirt", jeans: "Jeans", boots: "Boots", belt: "Belt", layer: "Outer layer"
};

export const COLOR_HEX = {
  chocolate: "#684735", silverbelly: "#c5bdab", steel: "#68717a", black: "#282722",
  straw: "#c7a86d", brown: "#805b3f", tan: "#b69a70", beige: "#c3ae8a",
  olive: "#62694b", green: "#526044", lightdenim: "#8ca7b5", denim: "#596d7b",
  darkdenim: "#34434a", cream: "#e5ddcc", white: "#e6e2d9", rust: "#a85837",
  ostrich: "#704632", leather: "#77543b", gray: "#77766f", navy: "#364756"
};
export const PALETTES = [
  { name: "Sand & tan", colors: ["#c9ad7e", "#8c6849", "#e7ddca"], keys: ["tan", "beige", "brown", "cream", "straw"] },
  { name: "Saddle brown", colors: ["#79533b", "#a57b55", "#e0d1b5"], keys: ["brown", "chocolate", "leather", "ostrich", "beige"] },
  { name: "Olive & field", colors: ["#596246", "#91865c", "#d0c3a2"], keys: ["olive", "green", "brown", "tan"] },
  { name: "Denim & slate", colors: ["#516a7b", "#899a9c", "#d8d5c9"], keys: ["denim", "darkdenim", "lightdenim", "steel", "gray", "silverbelly"] },
  { name: "Black & silver", colors: ["#302f2b", "#77766f", "#d1c9b8"], keys: ["black", "gray", "steel", "silverbelly", "darkdenim"] },
  { name: "Rust & earth", colors: ["#a85837", "#79543d", "#d8c4a4"], keys: ["rust", "brown", "chocolate", "tan", "leather"] },
  { name: "Easy neutrals", colors: ["#d9d0bd", "#7b6958", "#62694b"], keys: ["cream", "white", "beige", "brown", "olive", "tan"] }
];
export const ACCENTS = {
  cream: ["cream", "white", "silverbelly", "beige"],
  rust: ["rust", "brown", "leather", "chocolate"],
  denim: ["denim", "lightdenim", "darkdenim", "navy"],
  olive: ["olive", "green"],
  black: ["black"],
  silver: ["steel", "gray", "silverbelly"],
  gold: ["tan", "straw", "beige"]
};
export const LOOKS = [
  { id: "ranch", label: "Ranch hand", title: "Ranch-hand practical", tags: ["work", "practical", "canvas", "plain"], maxPolish: 45 },
  { id: "bulldogger", label: "Retired bulldogger", title: "Broken-in rodeo grit", tags: ["work", "rodeo", "worn", "rugged"], maxPolish: 65 },
  { id: "rodeo", label: "Rodeo day", title: "Arena-ready western", tags: ["rodeo", "western", "bold", "clean"], minPolish: 25 },
  { id: "night", label: "Night out", title: "Town-ready cowboy", tags: ["clean", "polished", "town", "dress"], minPolish: 60 },
  { id: "everyday", label: "Everyday", title: "Easy everyday western", tags: ["casual", "versatile", "comfortable"], minPolish: 0 }
];
export const seedItems = [
  { id:"hat-lucky-choc", category:"hat", name:"American Lucky 7X — chocolate, cattleman / squared rancher brim", color:"chocolate", accent:"cream", warmth:0, tags:["western","rodeo","clean"] },
  { id:"hat-rk-silver", category:"hat", name:"Rodeo King 7X — silverbelly, Montana/Gus hybrid, mule kick", color:"silverbelly", accent:"none", warmth:0, tags:["western","rodeo","clean"] },
  { id:"hat-american-steel", category:"hat", name:"American 40X — steel, cutter bumps, squared rancher brim", color:"steel", accent:"none", warmth:0, tags:["western","rodeo","bold"] },
  { id:"hat-rk-black", category:"hat", name:"Rodeo King 10X — black, squared rancher shape", color:"black", accent:"none", warmth:0, tags:["western","rodeo","clean"] },
  { id:"hat-straw-patches", category:"hat", name:"American straw hat with patches", color:"straw", accent:"rust", warmth:0, tags:["work","summer","casual"] },
  { id:"cap-filson", category:"hat", name:"Worn-in brown Filson canvas cap", color:"brown", accent:"none", warmth:0, tags:["work","casual","worn"] },
  { id:"cap-john-wayne", category:"hat", name:"John Wayne Cattle Company cap — oil-stained", color:"brown", accent:"none", warmth:0, tags:["work","worn","casual"] },
  { id:"cap-patch", category:"hat", name:"High-profile western patch / trucker cap", color:"tan", accent:"rust", warmth:0, tags:["casual","rodeo","bold"] },
  { id:"shirt-ely", category:"shirt", name:"Ely pearl snap shirt", color:"denim", accent:"cream", warmth:0, tags:["work","western","casual"] },
  { id:"shirt-wrangler", category:"shirt", name:"Wrangler pearl snap shirt", color:"lightdenim", accent:"cream", warmth:0, tags:["work","western","casual"] },
  { id:"shirt-short", category:"shirt", name:"Tucked-in short-sleeve button-up", color:"cream", accent:"none", warmth:0, tags:["casual","summer","clean"] },
  { id:"jeans-cinch", category:"jeans", name:"Cinch White Label — light wash, simple gold stitching", color:"lightdenim", accent:"gold", warmth:0, tags:["work","western","casual"] },
  { id:"boots-allens", category:"boots", name:"Allen's roughout square-toe boots", color:"tan", accent:"none", warmth:0, tags:["work","rugged","comfortable"] },
  { id:"boots-beck", category:"boots", name:"Custom Beck ostrich — French square toe, underslung heel", color:"ostrich", accent:"none", warmth:0, tags:["polished","rodeo","town","dress"] },
  { id:"belt-cody", category:"belt", name:"Cody James 12 Gauge ornament belt", color:"brown", accent:"silver", warmth:0, tags:["western","rodeo","bold"] },
  { id:"belt-montana", category:"belt", name:"Thick brown leather belt with oval Montana buckle", color:"leather", accent:"silver", warmth:0, tags:["western","work","simple"] },
  { id:"belt-nfr", category:"belt", name:"Thick brown leather belt with Hesson NFR '80s recreation buckle", color:"brown", accent:"silver", warmth:0, tags:["rodeo","western","bold"] },
  { id:"belt-tony", category:"belt", name:"Tony Lama tooled belt — warm brown, large silver loop buckle", color:"brown", accent:"silver", warmth:0, tags:["western","rodeo","bold"] },
  { id:"belt-amish", category:"belt", name:"Amish handmade double-latch belt — double row of holes", color:"leather", accent:"none", warmth:0, tags:["work","simple","rugged"] },
  { id:"layer-carhartt-hoodie", category:"layer", name:"Carhartt heavy-duty zip hoodie", color:"brown", accent:"none", warmth:2, tags:["work","canvas","practical"] },
  { id:"layer-dad-carhartt", category:"layer", name:"Dad's worn 1980s beige Carhartt canvas jacket", color:"beige", accent:"none", warmth:2, tags:["work","canvas","worn","practical"] },
  { id:"layer-schaefer", category:"layer", name:"Schaefer Outdoors wool arena vest", color:"gray", accent:"none", warmth:2, tags:["work","wool","practical"] },
  { id:"layer-ariat-puffer", category:"layer", name:"Black Ariat puffer vest — concealed-carry style", color:"black", accent:"none", warmth:2, tags:["practical","casual"] },
  { id:"layer-cinch-liner", category:"layer", name:"Cinch liner vest", color:"brown", accent:"none", warmth:1, tags:["work","practical"] },
  { id:"layer-cinch-woven", category:"layer", name:"Cinch woven vest — concealed-carry style", color:"olive", accent:"none", warmth:1, tags:["work","practical","casual"] },
  { id:"layer-kuhl", category:"layer", name:"Kuhl green canvas vest", color:"green", accent:"none", warmth:1, tags:["work","canvas","practical"] },
  { id:"layer-filson", category:"layer", name:"Filson green canvas jacket", color:"green", accent:"none", warmth:2, tags:["work","canvas","practical"] },
  { id:"layer-wrangler", category:"layer", name:"Wrangler brown button-up jacket", color:"brown", accent:"none", warmth:2, tags:["work","canvas","practical"] },
  { id:"layer-cinch-softshell", category:"layer", name:"Cinch softshell jacket", color:"black", accent:"none", warmth:2, tags:["practical","work"] },
  { id:"layer-cattle-puffer", category:"layer", name:"American Cattle Company brown puffer — southwest lining", color:"brown", accent:"rust", warmth:3, tags:["warm","casual","bold"] }
];
