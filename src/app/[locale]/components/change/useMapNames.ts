import { useTranslateOr } from "../useTranslateOr";

// Names of the two maps of Identify Change, as shown on every tag.
export const useMapNames = () => {
  const translateOr = useTranslateOr();

  return {
    map1: translateOr("change.map1", "Map 1"),
    map2: translateOr("change.map2", "Map 2"),
    map1And2: translateOr("change.map1And2", "Map 1 & 2"),
  };
};
