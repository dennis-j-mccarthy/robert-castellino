export type Plate = {
  no: string;
  title: string;
  loc: string;
  img: string;
  blurb: string;
};

// The seven "Selected plates" at the top of /gallery.
export const SELECTED_PLATES: Plate[] = [
  {
    no: "01", title: "Mount Yale, Last Light",
    loc: "Cottonwood Pass, CO · 2023",
    img: "/assets/mt-yale.jpg",
    blurb: "A service spur east of the summit. Storms cleared at 18:42; the peak was lit for thirty-eight seconds. I had been visiting the spot for nine autumns.",
  },
  {
    no: "02", title: "Lone Pine, Quiet Drift",
    loc: "Red Mountain Pass, CO · 2022",
    img: "/assets/lone-pine.jpg",
    blurb: "The mountain made a bowl of snow and a single tree decided to stand in it. Six winters of visiting the same tree before this one frame asked to be made.",
  },
  {
    no: "03", title: "Maroon Bells, Summer's End",
    loc: "Aspen Snowmass, CO · 2022",
    img: "/assets/maroon-bells.jpg",
    blurb: "A slow lake, an early frost, and the bells lit for fifty seconds. The famous overlook turned around — this is the other shore.",
  },
  {
    no: "04", title: "Mt. Sopris Panoramic",
    loc: "Carbondale, CO · 2021",
    img: "/assets/mt-sopris.jpg",
    blurb: "Three thousand exposures of this mountain over fifty years; this is one of the three I would defend. Made under conditions I could not have predicted and would not have requested.",
  },
  {
    no: "05", title: "Pawnee Buttes, Storm Break",
    loc: "Pawnee Grassland, CO · 2023",
    img: "/assets/pawnee-buttes.jpg",
    blurb: "The only vertical thing for a long way in any direction. Stop trying to photograph the buttes themselves; start photographing the grass at their feet.",
  },
  {
    no: "06", title: "Walk Through Weather",
    loc: "Northern Range, CO · 2020",
    img: "/assets/horses-snow.jpg",
    blurb: "Three hundred yards downwind in a snowstorm that obscured both me and them. Eight dark shapes moving through pale grass — one of the photographs I am still surprised by.",
  },
  {
    no: "07", title: "A Quick Rain on the Sunflowers",
    loc: "Front Range, CO · 2019",
    img: "/assets/sunflowers.png",
    blurb: "Late August on a service road most maps do not show. The rain lasted four minutes; the light, perhaps two. Both were enough.",
  },
];

export function makeNo(prefix: string, idx: number) {
  return `${prefix}.${String(idx + 1).padStart(3, "0")}`;
}

/** "rocky-mountains" → "RM", the letters in a collection print's number. */
export function collectionPrefix(slug: string) {
  return slug
    .split("-")
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
