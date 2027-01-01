import { createContext } from "react";

/**
 * The class a popup takes to keep the maker's colors, since it is drawn at
 * the end of the page rather than inside it. Set where the maker's ground is
 * not the machine's own (the admin is dark whatever the machine prefers).
 */
export const CoverGround = createContext("");

/** On a phone, where what a setting opens comes up as a sheet. */
export const OnPhone = createContext(false);
