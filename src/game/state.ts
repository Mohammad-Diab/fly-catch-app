// The game's shared mutable state: every value more than one module reads or writes lives here, read and written as G.x
export const G = {
  muted: false,
  lang: "",
};
