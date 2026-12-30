// Shirt images exported from Daniel's Figma file (public/kits). Keyed by FPL team short name.
const KIT_SLUG: Record<string, string> = {
  ARS: "arsenal",
  AVL: "aston-villa",
  BOU: "bournemouth",
  BRE: "brentford",
  BHA: "brighton",
  CHE: "chelsea",
  COV: "coventry-city",
  CRY: "crystal-palace",
  EVE: "everton",
  FUL: "fulham",
  HUL: "hull-city",
  IPS: "ipswich-town",
  LEE: "leeds",
  LIV: "liverpool",
  MCI: "man-city",
  MUN: "man-united",
  NEW: "newcastle",
  NFO: "nottingham-forest",
  TOT: "spurs",
  SUN: "sunderland",
};

/** Goalkeepers wear the GK kit; unknown teams get the plain placeholder shirt. */
export function kitSrc(teamShort: string, isKeeper: boolean) {
  const slug = KIT_SLUG[teamShort];
  return slug ? `/kits/${slug}${isKeeper ? "-gk" : ""}.webp` : "/kits/placeholder.webp";
}
