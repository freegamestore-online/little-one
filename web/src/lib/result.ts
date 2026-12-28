import { GUIDES } from "../game/guides";

/** Every line of every guide, for the tests. */
export const GUIDE_LINES = Object.values(GUIDES).flatMap((c) => Object.values(c).flat());
