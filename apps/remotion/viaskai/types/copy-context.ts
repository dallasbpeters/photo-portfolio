"use client";

import { createContext, useContext } from "react";
import { DEFAULT_STUDIO_TEXT, type StudioText } from "./copy";

export const StudioTextContext = createContext<StudioText>(DEFAULT_STUDIO_TEXT);

export const useStudioText = () => useContext(StudioTextContext);
