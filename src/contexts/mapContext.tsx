"use client";

import { MultiPolygon, Polygon } from "ol/geom";
import Map from "ol/Map";
import VectorSource from "ol/source/Vector";
import VectorLayer from "ol/layer/Vector";
import {
  createContext,
  Dispatch,
  PropsWithChildren,
  SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import TileLayer from "ol/layer/Tile";
import {
  BASEMAP_TYPE,
  GET_MOSAIC_URL,
  POINTING_TYPE,
} from "@/constants";
import { useTranslations } from "next-intl";
import { showErrorToast } from "@/components/ui/error-toast";
import { XYZ } from "ol/source";
import { styles, stylesTransparentFill, svgWithColor } from "@/lib/utils";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import Style from "ol/style/Style";
import Icon from "ol/style/Icon";
import { Coordinate } from "ol/coordinate";
import Overlay from "ol/Overlay";
import { EventsKey } from "ol/events";
import { unByKey } from "ol/Observable";
import { set } from "zod";
import { Marker } from "@/types/marker";
import { useWorkflow } from "@/contexts/workflowContext";
import {
  buildMosaicQuery,
  type MosaicParams,
  mosaicLayerClassName,
} from "@/lib/mosaicQuery";
import type { MapIndex } from "@/lib/workflow";
import { attachSwipeClip } from "@/lib/mapSwipe";

// interface LayerItem {
//   citation: string;
//   content_date: string;
//   data_format: string;
//   description: string;
//   disclaimer: string;
//   format: string;
//   id: number;
//   layers: string;
//   matrix_set: string;
//   name: string;
//   service: string;
//   source: string;
//   source_link: string;
//   spatial_resolution: string;
//   srs: string;
//   styles: string;
//   url: string;
//   version: string;
//   short_description?: string;
//   // WIP
//   // child: LayerItemChildResDto[];
//   // child: LayerItemResDto[];
//   // has_child: boolean;
//   // parent_id?: number;
//   // parent_name?: string;
// }

interface SingleColor {
  name: string;
  color: string;
}

interface Gradient {
  name: string;
  color: string[];
}

interface LegendItem {
  isVisible: boolean;
  opacity: number;
  items: (SingleColor | Gradient)[];
  // constrainToPolygon: boolean;
}

const INCLUDED_MOSAIC = [
  "Composite - True Color (RGB)",
  "Composite - False Color Infrared (NIR/Red/Green)",
  "Composite - Land/Water (NIR/SWIR1/RED)",
];

const DEFAULT_ON_MOSAIC = "Composite - True Color (RGB)";

export interface LayerLegend {
  layer: TileLayer;
  name: string;
  url: string;
  originalOrder: number;
  currentOrder: number;
  legend: LegendItem;
}

export interface MapContextType {
  mapInstance: Map | null;
  setMapInstance: Dispatch<SetStateAction<null | Map>>;
  polygon: MultiPolygon | Polygon | null;
  setPolygon: Dispatch<SetStateAction<null | Polygon | MultiPolygon>>;
  vectorSource: VectorSource | null;
  setVectorSource: Dispatch<SetStateAction<null | VectorSource>>;
  vectorLayer: VectorLayer | null;
  setVectorLayer: Dispatch<SetStateAction<null | VectorLayer>>;
  markerVectorSource: VectorSource | null;
  setMarkerVectorSource: Dispatch<SetStateAction<null | VectorSource>>;
  markerVectorLayer: VectorLayer | null;
  setMarkerVectorLayer: Dispatch<SetStateAction<null | VectorLayer>>;
  layerLegendArray: LayerLegend[];
  setLayerLegendArray: Dispatch<SetStateAction<LayerLegend[]>>;
  mosaicData: {
    name: string;
    url: string;
  }[];
  setMosaicData: Dispatch<SetStateAction<{ name: string; url: string }[]>>;
  isPreviewingMosaic: boolean;
  setIsPreviewingMosaic: Dispatch<SetStateAction<boolean>>;
  isMosaicLoading: boolean;
  setIsMosaicLoading: Dispatch<SetStateAction<boolean>>;
  addMosaicLayer: (
    mos: { name: string; url: string }[],
    mapIndex?: MapIndex,
  ) => void;
  removeMosaicLayer: () => void;
  resetMosaicLayer: () => void;
  // Generate Map calls this without mapIndex. Identify Change passes 1 or 2;
  // Map 2 then fills the *2 state below instead of the fields above.
  getMosaicMap: (params: MosaicParams) => Promise<void>;
  mosaicData2: { name: string; url: string }[];
  mosaicLayerArray2: TileLayer[];
  mosaicStatistic2: MosaicStatistics | null;
  isMosaicLoading2: boolean;
  isPreviewingMosaic2: boolean;
  /** Maps whose last composite request failed (Identify Change only). */
  mosaicFailedMaps: MapIndex[];
  /** Divider position as a share (0-1) of the map width; null = not placed. */
  swipeRatio: number | null;
  setSwipeRatio: (ratio: number) => void;
  /**
   * Identify Change, step 3: the one map whose imagery fills the canvas
   * while its samples are edited; null = both maps, split by the divider.
   */
  soloMap: MapIndex | null;
  setSoloMap: (mapIndex: MapIndex | null) => void;
  /**
   * Identify Change, step 3: draws each map's stored samples on its side of
   * the divider (Map 1 left, Map 2 right); null takes Map 2's off again.
   */
  showSamplePair: (markers: Record<MapIndex, Marker[]> | null) => void;
  mosaicLayerArray: TileLayer[];
  setMosaicLayerArray: Dispatch<SetStateAction<TileLayer[]>>;
  finalLayer: TileLayer | null;
  setFinalLayer: Dispatch<SetStateAction<TileLayer | null>>;
  finalLayerVisible: boolean;
  setFinalLayerVisible: Dispatch<SetStateAction<boolean>>;
  mosaicLayerVisibilityArray: boolean[];
  setMosaicLayerVisibilityArray: Dispatch<SetStateAction<boolean[]>>;
  markerLayerVisibilityArray: string[];
  setMarkerLayerVisibilityArray: Dispatch<SetStateAction<string[]>>;
  vectorVisible: boolean;
  setVectorVisible: Dispatch<SetStateAction<boolean>>;
  markerCursor: (
    pointingType: POINTING_TYPE,
    classArray: LUCClass[],
    editOnly: boolean,
    selectedClass?: string,
  ) => void;
  removeMarkerCursor: () => void;
  overlay: Overlay | null;
  setOverlay: Dispatch<SetStateAction<Overlay | null>>;
  markerId: string;
  setMarkerId: Dispatch<SetStateAction<string>>;
  markerArray: Marker[];
  setMarkerArray: Dispatch<SetStateAction<Marker[]>>;
  // from map generation
  pointingType: POINTING_TYPE;
  setPointingType: Dispatch<SetStateAction<POINTING_TYPE>>;
  renderArrayToMarkerVector: (arr: Marker[]) => void;
  mosaicStatistic: MosaicStatistics | null;
  setMosaicStatistic: Dispatch<SetStateAction<MosaicStatistics | null>>;
  selectedBasemap: string;
  setSelectedBasemap: Dispatch<SetStateAction<string>>;
  isLegendVisible: string[];
  setIsLegendVisible: Dispatch<SetStateAction<string[]>>;
  resetMapState: () => void;
}

const DEFAULT_VALUE: MapContextType = {
  mapInstance: null,
  setMapInstance: () => {},
  polygon: null,
  setPolygon: () => {},
  vectorSource: null,
  setVectorSource: () => {},
  vectorLayer: null,
  setVectorLayer: () => {},
  markerVectorSource: null,
  setMarkerVectorSource: () => {},
  markerVectorLayer: null,
  setMarkerVectorLayer: () => {},
  layerLegendArray: [],
  setLayerLegendArray: () => {},
  mosaicData: [],
  setMosaicData: () => {},
  isPreviewingMosaic: false,
  setIsPreviewingMosaic: () => {},
  isMosaicLoading: false,
  setIsMosaicLoading: () => {},
  addMosaicLayer: () => {},
  removeMosaicLayer: () => {},
  getMosaicMap: async () => {},
  resetMosaicLayer: () => {},
  mosaicData2: [],
  mosaicLayerArray2: [],
  mosaicStatistic2: null,
  isMosaicLoading2: false,
  isPreviewingMosaic2: false,
  mosaicFailedMaps: [],
  swipeRatio: null,
  setSwipeRatio: () => {},
  soloMap: null,
  setSoloMap: () => {},
  showSamplePair: () => {},
  mosaicLayerArray: [],
  setMosaicLayerArray: () => {},
  finalLayer: null,
  setFinalLayer: () => {},
  finalLayerVisible: true,
  setFinalLayerVisible: () => {},
  mosaicLayerVisibilityArray: [],
  setMosaicLayerVisibilityArray: () => {},
  markerLayerVisibilityArray: [],
  setMarkerLayerVisibilityArray: () => {},
  vectorVisible: true,
  setVectorVisible: () => {},
  markerCursor: () => {},
  removeMarkerCursor: () => {},
  overlay: null,
  setOverlay: () => {},
  markerId: "",
  setMarkerId: () => {},
  pointingType: POINTING_TYPE.EMPTY,
  setPointingType: () => {},
  markerArray: [],
  setMarkerArray: () => {},
  renderArrayToMarkerVector: () => {},
  mosaicStatistic: null,
  setMosaicStatistic: () => {},
  selectedBasemap: BASEMAP_TYPE.GREY,
  setSelectedBasemap: () => {},
  isLegendVisible: [],
  setIsLegendVisible: () => {},
  resetMapState: () => {},
};

const MapContext = createContext(DEFAULT_VALUE);

const MapContextContainer = (props: PropsWithChildren) => {
  const t = useTranslations("InteractivePanel");
  const workflow = useWorkflow();
  const [mapInstance, setMapInstance] = useState<Map | null>(null);
  const [polygon, setPolygon] = useState<MultiPolygon | Polygon | null>(null);
  const [vectorSource, setVectorSource] = useState<VectorSource | null>(null);
  const [vectorLayer, setVectorLayer] = useState<VectorLayer | null>(null);
  const [markerVectorSource, setMarkerVectorSource] =
    useState<VectorSource | null>(null);
  const [markerVectorLayer, setMarkerVectorLayer] =
    useState<VectorLayer | null>(null);

  const [layerLegendArray, setLayerLegendArray] = useState<LayerLegend[]>([]);

  const [isMosaicLoading, setIsMosaicLoading] = useState<boolean>(false);

  const [mosaicData, setMosaicData] = useState<{ name: string; url: string }[]>(
    [],
  );
  const [isPreviewingMosaic, setIsPreviewingMosaic] = useState(
    DEFAULT_VALUE.isPreviewingMosaic,
  );
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [markerId, setMarkerId] = useState<string>("");
  const [markerArray, setMarkerArray] = useState<Marker[]>([]);
  const [pointingType, setPointingType] = useState<POINTING_TYPE>(
    DEFAULT_VALUE.pointingType,
  );
  const [mosaicStatistic, setMosaicStatistic] =
    useState<MosaicStatistics | null>(DEFAULT_VALUE.mosaicStatistic);

  const [mosaicLayerArray, setMosaicLayerArray] = useState<TileLayer[]>(
    DEFAULT_VALUE.mosaicLayerArray,
  );

  // Identify Change: Map 2's composite, kept beside Map 1's (the state above).
  const [mosaicData2, setMosaicData2] = useState<
    { name: string; url: string }[]
  >([]);
  const [mosaicLayerArray2, setMosaicLayerArray2] = useState<TileLayer[]>([]);
  const [mosaicStatistic2, setMosaicStatistic2] =
    useState<MosaicStatistics | null>(null);
  const [isMosaicLoading2, setIsMosaicLoading2] = useState(false);
  const [isPreviewingMosaic2, setIsPreviewingMosaic2] = useState(false);
  const [mosaicFailedMaps, setMosaicFailedMaps] = useState<MapIndex[]>([]);

  // Divider between the two maps. The ref is what the layers read while
  // rendering, so dragging never waits for a React render.
  const [swipeRatio, setSwipeRatioState] = useState<number | null>(null);
  const swipeRatioRef = useRef(0.5);
  const setSwipeRatio = (ratio: number) => {
    swipeRatioRef.current = ratio;
    setSwipeRatioState(ratio);
    mapInstance?.render();
  };

  // Solo: one map's imagery over the whole canvas (see soloMap). The ref is
  // read by the layers on every frame, like the divider's position.
  const [soloMap, setSoloMapState] = useState<MapIndex | null>(null);
  const soloMapRef = useRef<MapIndex | null>(null);
  const setSoloMap = (mapIndex: MapIndex | null) => {
    soloMapRef.current = mapIndex;
    setSoloMapState(mapIndex);
    mapInstance?.render();
  };
  // Where the imagery is split: at the divider, or at an edge while solo.
  const imagerySplitRatio = () =>
    soloMapRef.current === 1
      ? 1
      : soloMapRef.current === 2
        ? 0
        : swipeRatioRef.current;
  // Where the sample points are split. The main point layer is clipped to
  // the left of this and Map 2's layer to the right: while solo the main
  // layer (the map being edited) covers the canvas and Map 2's shows nothing.
  const markerSplitRatio = () =>
    soloMapRef.current !== null ? 1 : swipeRatioRef.current;

  // Identify Change: a second point layer for Map 2's stored samples, and a
  // clip on both layers so each map's points stay over its own imagery.
  // The source exists from the start, so points can be handed to it before
  // its layer is on the map.
  const markerVectorSource2Ref = useRef<VectorSource | null>(null);
  if (markerVectorSource2Ref.current === null) {
    markerVectorSource2Ref.current = new VectorSource({ features: [] });
  }
  useEffect(() => {
    const source2 = markerVectorSource2Ref.current;
    if (workflow !== "change" || !mapInstance || !markerVectorLayer || !source2) {
      return;
    }

    // Its own class name gives the layer its own canvas to clip.
    const layer2 = new VectorLayer({
      source: source2,
      zIndex: 100,
      className: "ol-layer luma-samples-map-2",
    });
    mapInstance.addLayer(layer2);

    const detachMain = attachSwipeClip(
      markerVectorLayer,
      "left",
      markerSplitRatio,
    );
    const detachSecond = attachSwipeClip(layer2, "right", markerSplitRatio);

    return () => {
      detachMain();
      detachSecond();
      mapInstance.removeLayer(layer2);
    };
  }, [workflow, mapInstance, markerVectorLayer]);

  const [mosaicLayerVisibilityArray, setMosaicLayerVisibilityArray] = useState<
    boolean[]
  >(DEFAULT_VALUE.mosaicLayerVisibilityArray);

  const [markerLayerVisibilityArray, setMarkerLayerVisibilityArray] = useState<
    string[]
  >(DEFAULT_VALUE.markerLayerVisibilityArray);

  const [vectorVisible, setVectorVisible] = useState<boolean>(
    DEFAULT_VALUE.vectorVisible,
  );

  const [finalLayer, setFinalLayer] = useState<TileLayer | null>(
    DEFAULT_VALUE.finalLayer,
  );

  const [finalLayerVisible, setFinalLayerVisible] = useState<boolean>(
    DEFAULT_VALUE.finalLayerVisible,
  );

  const [selectedBasemap, setSelectedBasemap] = useState(
    DEFAULT_VALUE.selectedBasemap,
  );

  const [isLegendVisible, setIsLegendVisible] = useState(
    DEFAULT_VALUE.isLegendVisible,
  );

  // NON VALUE

  const [cursorVectorLayer, setCursorVectorLayer] =
    useState<VectorLayer | null>(null);
  const [mapHoverOverMarker, setMapHoverOverMarker] = useState<boolean>(false);
  const [mapClickListener, setMapClickListener] = useState<EventsKey | null>(
    null,
  );
  const [mapPointerListener, setMapPointerListener] =
    useState<EventsKey | null>(null);

  // const [mapClickListener, setMapClickListener] = useState<EventsKey[]>([]);
  // const [mapPointerListener, setMapPointerListener] = useState<EventsKey[]>([]);

  const markerArrRef = useRef(markerArray);
  const markerIdRef = useRef(markerId);
  const clickListenerRef = useRef(mapClickListener);
  const pointerListenerRef = useRef(mapPointerListener);
  const cursorVectorRef = useRef(cursorVectorLayer);

  // The legend's composite choice, readable from request callbacks that were
  // created before it changed.
  const mosaicVisibilityRef = useRef(mosaicLayerVisibilityArray);
  mosaicVisibilityRef.current = mosaicLayerVisibilityArray;

  const getMosaicMap = async (params: MosaicParams) => {
    const { mapIndex } = params;
    const setLoading = mapIndex === 2 ? setIsMosaicLoading2 : setIsMosaicLoading;
    setLoading(true);
    if (mapIndex) {
      setMosaicFailedMaps((prev) => prev.filter((m) => m !== mapIndex));
    }

    const body = buildMosaicQuery(params);
    if (!body) {
      setLoading(false);
      return;
    }

    return fetch(`${GET_MOSAIC_URL}?${new URLSearchParams(body)}`, {
      method: "GET",
    })
      .then(async (response) => {
        const json: GetMosaicRes = await response.json();

        if (!response.ok) {
          throw new Error(
            JSON.stringify(
              `${json?.error?.message || response.text}. Trace: ${json?.trace}`,
            ),
          );
        }

        // console.log("jsonn", json);

        const tempLayers = json.results.layers.filter((item) => {
          return INCLUDED_MOSAIC.includes(item.name);
        });
        // Two maps share one composite choice by position, so both lists
        // must be in the same order.
        if (mapIndex) {
          tempLayers.sort(
            (x, y) =>
              INCLUDED_MOSAIC.indexOf(x.name) - INCLUDED_MOSAIC.indexOf(y.name),
          );
        }

        addMosaicLayer(tempLayers, mapIndex);
        if (mapIndex === 2) {
          setMosaicData2(tempLayers);
        } else {
          setMosaicData(tempLayers);
        }
        // addMosaicLayer(json.results.layers);
        // setMosaicData(json.results.layers);

        const temp: MosaicStatistics = {
          statistics: json.results.statistics,
          summary: json.results.summary,
          download_url: json.results.download_url,
        };

        if (temp.download_url === "") {
          showErrorToast({
            title: t("common.errors.mosaicDownloadUnavailableTitle"),
            description: t("common.errors.mosaicDownloadUnavailable"),
          });
        }

        if (mapIndex === 2) {
          setMosaicStatistic2(temp);
        } else {
          setMosaicStatistic(temp);
        }

        setIsLegendVisible(["legend-accordion"]);
      })
      .catch((e) => {
        if (mapIndex) {
          setMosaicFailedMaps((prev) => [
            ...prev.filter((m) => m !== mapIndex),
            mapIndex,
          ]);
        }
        showErrorToast({
          title: t("common.errors.mosaicFailed"),
          error: e,
        });
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const addMosaicLayer = (
    mos: { name: string; url: string }[],
    mapIndex?: MapIndex,
  ) => {
    // const arr: { name: string; url: string }[] = mosaicData;
    const arr: { name: string; url: string }[] = mos;

    if (arr.length === 0) return;

    const className = mosaicLayerClassName(mapIndex);

    // Identify Change can request one map again (after a failure); its old
    // layers go first so they never pile up.
    if (mapIndex) {
      mapInstance?.getAllLayers().forEach((layer) => {
        if (layer.getClassName() === className) mapInstance.removeLayer(layer);
      });
    }

    // Both maps show the same composite: a map that arrives second takes over
    // what the first one (or the user, in the legend) already shows.
    const shared = mapIndex ? mosaicVisibilityRef.current : [];

    const temp: TileLayer[] = [];
    const tempVisArr: boolean[] = [];

    arr.forEach((item) => {
      // filter only Composite - True Color (RGB)

      // if (item.name !== "Composite - True Color (RGB)") return;

      console.log("add mosaic", item);
      if (!INCLUDED_MOSAIC.includes(item.name)) return;

      const isVisible =
        shared.length > 0
          ? shared[temp.length] === true
          : item.name === DEFAULT_ON_MOSAIC;

      const xyzLayer = new TileLayer({
        source: new XYZ({
          url: item.url,

          // Optional: Add attributions if required by the tile service provider
        }),
        className,
        zIndex: 10,
        opacity: isVisible ? 1 : 0,
      });

      // Identify Change: Map 1 is shown left of the divider, Map 2 right of
      // it. The divider's position is read on every frame.
      if (workflow === "change" && mapIndex) {
        attachSwipeClip(
          xyzLayer,
          mapIndex === 2 ? "right" : "left",
          imagerySplitRatio,
        );
      }

      // console.log("xlayer", xyzLayer);
      temp.push(xyzLayer);
      tempVisArr.push(isVisible);

      mapInstance?.addLayer(xyzLayer);
    });

    vectorLayer?.setStyle(stylesTransparentFill(3));
    if (mapIndex === 2) {
      setIsPreviewingMosaic2(true);
      setMosaicLayerArray2(temp);
    } else {
      setIsPreviewingMosaic(true);
      setMosaicLayerArray(temp);
    }
    if (shared.length === 0) {
      mosaicVisibilityRef.current = tempVisArr;
      setMosaicLayerVisibilityArray(tempVisArr);
    }
    // setMosaicLayerVisibilityArray(temp.map(() => false));

    return;
  };

  const removeMosaicLayer = () => {
    if (!mosaicData) return;

    mapInstance?.getAllLayers().forEach((layer) => {
      if (!layer.getClassName().includes("mosaic")) return;
      mapInstance?.removeLayer(layer);
    });

    setMosaicLayerArray([]);
    setMosaicLayerArray2([]);
    mosaicVisibilityRef.current = [];
    setMosaicLayerVisibilityArray([]);
    // vectorLayer?.setStyle(styles(3));
    setIsPreviewingMosaic(false);
    setIsPreviewingMosaic2(false);
  };

  const resetMosaicLayer = () => {
    removeMosaicLayer();
    setMosaicLayerArray([]);
    setMosaicLayerVisibilityArray([]);
    setMosaicData([]);
    setMosaicStatistic(null);
    setMosaicData2([]);
    setMosaicStatistic2(null);
    setMosaicFailedMaps([]);
  };

  const resetMapState = () => {
    removeMarkerCursor();
    resetMosaicLayer();

    overlay?.setPosition(undefined);
    markerVectorSource?.clear();
    markerVectorSource2Ref.current?.clear();
    setSoloMap(null);
    vectorSource?.clear();

    if (finalLayer) {
      mapInstance?.removeLayer(finalLayer);
    }

    mapInstance?.getAllLayers().forEach((layer) => {
      const className = layer.getClassName?.() || "";

      if (className.includes("final")) {
        mapInstance.removeLayer(layer);
      }
    });

    if (mapInstance) {
      mapInstance.getTargetElement().style.cursor = "";
    }

    vectorLayer?.setStyle(styles(3));
    markerVectorLayer?.setOpacity(1);

    setPolygon(null);
    setMarkerArray([]);
    setMarkerId("");
    setPointingType(DEFAULT_VALUE.pointingType);
    setFinalLayer(null);
    setFinalLayerVisible(DEFAULT_VALUE.finalLayerVisible);
    setMosaicLayerVisibilityArray(DEFAULT_VALUE.mosaicLayerVisibilityArray);
    setMarkerLayerVisibilityArray(DEFAULT_VALUE.markerLayerVisibilityArray);
    setVectorVisible(DEFAULT_VALUE.vectorVisible);
    setIsLegendVisible(DEFAULT_VALUE.isLegendVisible);
  };

  const insertMarkerArr = (marker: Marker) => {
    console.log("markerArray", markerArray);
    const newMarkerArray = [...markerArray];
    newMarkerArray.push(marker);
    setMarkerArray(newMarkerArray);
  };

  const markerCursor = (
    pointingTypes: POINTING_TYPE,
    classArray: LUCClass[],
    editOnly: boolean = false,
    selectedClass?: string,
  ) => {
    if (!mapInstance) return;

    const cursorClassColor = classArray.find(
      (item) => item.class_id === Number(selectedClass),
    )?.class_color;

    const cursorIconSrc =
      pointingTypes === POINTING_TYPE.BULK && cursorClassColor
        ? svgWithColor(cursorClassColor)
        : "/images/marker.webp";

    const markerFeature = new Feature({
      geometry: new Point([0, 0]),
      id: "cursor-marker",
    });

    markerFeature.setStyle(
      new Style({
        image: new Icon({
          anchor: [0.5, 1], // Anchor the bottom center of the icon
          src: cursorIconSrc,
          size: [92, 117],
          height: 30,
        }),
      }),
    );

    const vs = new VectorSource({
      features: [markerFeature],
    });

    const vl = new VectorLayer({
      source: vs,
      properties: { name: "marker layer" },
      zIndex: 150,
    });

    const coordinates = [
      [
        [103.81516541187864, -1.9806709940286882],
        [103.88695800260311, -1.9809016481710402],
        [103.88677102945067, -2.0400266607815385],
        [103.81497586409175, -2.039794504395401],
        [103.81516541187864, -1.9806709940286882],
      ],
    ] as Coordinate[][];

    // vectorSource?.clear();

    const tempPolygon = new Polygon(coordinates).transform(
      "EPSG:4326",
      "EPSG:3857",
    ) as Polygon;

    if (!polygon) {
      const polygonFeature = new Feature<Polygon>(tempPolygon);
      const newVectorSource = new VectorSource({
        features: [polygonFeature],
        wrapX: false,
      });

      const newVectorLayer = new VectorLayer({
        source: newVectorSource,
        style: stylesTransparentFill(3),
        properties: { name: "polygon layer" },
      });

      newVectorLayer.setZIndex(Infinity);
      setVectorSource(newVectorSource);
      setVectorLayer(newVectorLayer);
      mapInstance?.addLayer(newVectorLayer);

      setPolygon(tempPolygon);

      const extent = newVectorSource.getExtent();

      if (!extent || !mapInstance) return;

      const view = mapInstance.getView();

      view?.fit(extent, {
        padding: [150, 150, 150, 600],
      });
    }

    mapInstance.addLayer(vl);

    if (!editOnly) {
      setCursorVectorLayer(vl);
    }

    const pointerKey = mapInstance.on("pointermove", async function (evt) {
      // Get the current map coordinates from the event
      if (editOnly) return;

      const newCoordinates = evt.coordinate;

      // console.log("newCoordinates", newCoordinates);

      const polygonGeometry = polygon || tempPolygon;

      if (!polygonGeometry) {
        // console.log("no polygon geometry");
        return;
      }

      if (!polygonGeometry.intersectsCoordinate(newCoordinates)) {
        // console.log("no intersect");
        return;
      }

      let featt = await markerVectorLayer?.getFeatures(evt.pixel);

      featt?.forEach((feature) => {
        // console.log("feat marker layer", feature);
      });

      if (featt?.length) {
        // console.log("tembus");
        // Update the marker feature's geometry with the new coordinates
        markerFeature.setStyle(
          new Style({
            image: new Icon({
              anchor: [0.5, 1],
              src: cursorIconSrc,
              size: [92, 117],
              height: 30,
              opacity: 0,
            }),
          }),
        );

        mapInstance.getTargetElement().style.cursor = "pointer";
        setMapHoverOverMarker(true);

        return;
      }

      setMapHoverOverMarker(false);
      markerFeature.setStyle(
        new Style({
          image: new Icon({
            anchor: [0.5, 1],
            src: cursorIconSrc,
            size: [92, 117],
            height: 30,
          }),
        }),
      );


      mapInstance.getTargetElement().style.cursor = "";

      // console.log("tembus");
      // Update the marker feature's geometry with the new coordinates
      markerFeature.getGeometry()?.setCoordinates(newCoordinates);
    });

    const clickKey = mapInstance.on("singleclick", async function (evt) {
      const newCoordinates = evt.coordinate;

      let featt = await markerVectorLayer?.getFeatures(evt.pixel);

      featt?.forEach((feature) => {
        console.log("feat marker layer", feature);
      });

      if (featt?.length) {
        const el = featt[0];
        const id = el.getProperties().id;
        // console.log("ell", el, el.getProperties().id, el.getGeometry());

        const geom = el.getGeometry() as Point;
        overlay?.setPosition(geom.getCoordinates());

        // console.log("markerid", id);
        setMarkerId(id);
        return;
      }

      console.log("featt, markerid", featt?.length, markerIdRef.current);

      if (editOnly && markerIdRef.current) {
        setMarkerId("");
        overlay?.setPosition(undefined);
        return;
      }

      if (editOnly) return;

      if (markerArrRef.current.some((item) => item.class_id === -1)) {
        return;
      }

      overlay?.setPosition(undefined);

      const uuid = crypto.randomUUID();

      const markerFeature = new Feature({
        geometry: new Point(newCoordinates),
        id: uuid,
      });

      if (!markerVectorSource) return;

      const selectedClassColor =
        classArray.find((item) => item.class_id === Number(selectedClass))
          ?.class_color || "#000000";

      console.log(
        "selected color",
        classArray.find((item) => item.class_id === Number(selectedClass))
          ?.class_color,
      );

      markerFeature.setStyle(
        new Style({
          image: new Icon({
            anchor: [0.5, 1], // Anchor the bottom center of the icon
            src: svgWithColor(selectedClassColor),
            // src: "/images/marker.webp", // Use your own icon URL
            size: [92, 117],
            height: 30,
          }),
        }),
      );

      setMarkerArray([
        ...markerArrRef.current,
        {
          class_id:
            pointingTypes === POINTING_TYPE.SINGLE ? -1 : Number(selectedClass),
          coordinates: [newCoordinates[0], newCoordinates[1]],
          id: uuid,
          name: `Point ${markerArrRef.current.length + 1}`,
          class_color:
            pointingTypes === POINTING_TYPE.SINGLE
              ? ""
              : classArray.find(
                  (item) => item.class_id === Number(selectedClass),
                )?.class_color || "",
          map_feature: markerFeature,
          source: "oss",
        },
      ]);

      markerVectorSource?.addFeature(markerFeature);
      if (pointingTypes === POINTING_TYPE.SINGLE) {
        setMarkerId(uuid);
        overlay?.setPosition(newCoordinates);

        return;
      }
    });

    // unByKey([pointerKey, clickKey]);

    // console.log("set events key", clickKey, pointerKey);

    // setMapClickListener(() => {
    //   console.log("runn");
    //   unByKey(clickKey);
    // });
    // setMapPointerListener(() => {
    //   console.log("runn");
    //   unByKey(pointerKey);
    // });
    setMapClickListener(clickKey);
    setMapPointerListener(pointerKey);
    // setMapClickListener([...mapClickListener, clickKey]);
    // setMapPointerListener([...mapPointerListener, pointerKey]);
  };

  const removeMarkerCursor = () => {
    // console.log(
    //   "listener",
    //   pointerListenerRef.current,
    //   clickListenerRef.current,
    // );

    unByKey(pointerListenerRef.current || []);
    unByKey(clickListenerRef.current || []);

    // if (mapPointerListener) {
    //   console.log("mapPointerListener", mapPointerListener);
    //   mapPointerListener();
    // }
    // if (mapClickListener) {
    //   console.log("mapClickListener", mapClickListener);
    //   mapClickListener();
    // }

    // console.log("mapp", mapInstance);
    // console.log("mapp", mapInstance);
    // console.log("cursorvector", cursorVectorRef.current);

    cursorVectorRef.current?.getSource()?.clear();
    cursorVectorRef.current?.dispose();

    // console.log("mapp", mapInstance);
    setCursorVectorLayer(null);

    if (!mapInstance || !cursorVectorRef.current) return;

    // console.log("pass");
    mapInstance?.removeLayer(cursorVectorRef.current);
    setCursorVectorLayer(null);

    // mapInstance?.removeLayer(cursorVectorLayer);
    // setCursorVectorLayer(null);

    // mapInstance.un("pointermove", async function (evt) {
    //   // Get the current map coordinates from the event
    //   const newCoordinates = evt.coordinate;

    //   // console.log("newCoordinates", newCoordinates);

    //   const polygonGeometry = polygon || tempPolygon;

    //   if (!polygonGeometry) {
    //     // console.log("no polygon geometry");
    //     return;
    //   }

    //   if (!polygonGeometry.intersectsCoordinate(newCoordinates)) {
    //     // console.log("no intersect");
    //     return;
    //   }

    //   let featt = await markerVectorLayer?.getFeatures(evt.pixel);

    //   featt?.forEach((feature) => {
    //     // console.log("feat marker layer", feature);
    //   });

    //   if (featt?.length) {
    //     // console.log("tembus");
    //     // Update the marker feature's geometry with the new coordinates
    //     markerFeature.setStyle(
    //       new Style({
    //         image: new Icon({
    //           anchor: [0.5, 1], // Anchor the bottom center of the icon
    //           src: "/images/marker.webp", // Use your own icon URL
    //           size: [92, 117],
    //           height: 30,
    //           opacity: 0,
    //         }),
    //       }),
    //     );

    //     mapInstance.getTargetElement().style.cursor = "pointer";
    //     setMapHoverOverMarker(true);

    //     return;
    //   }

    //   setMapHoverOverMarker(false);
    //   markerFeature.setStyle(
    //     new Style({
    //       image: new Icon({
    //         anchor: [0.5, 1], // Anchor the bottom center of the icon
    //         src: "/images/marker.webp", // Use your own icon URL
    //         size: [92, 117],
    //         height: 30,
    //         // opacity: 0,
    //       }),
    //     }),
    //   );

    //   mapInstance.getTargetElement().style.cursor = "";

    //   // console.log("tembus");
    //   // Update the marker feature's geometry with the new coordinates
    //   markerFeature.getGeometry()?.setCoordinates(newCoordinates);
    // });

    // mapInstance.un("singleclick", async function (evt) {
    //   const newCoordinates = evt.coordinate;

    //   let featt = await markerVectorLayer?.getFeatures(evt.pixel);

    //   featt?.forEach((feature) => {
    //     console.log("feat marker layer", feature);
    //   });

    //   if (featt?.length) {
    //     const el = featt[0];
    //     const id = el.getProperties().id;
    //     console.log("ell", el, el.getProperties().id, el.getGeometry());

    //     const geom = el.getGeometry() as Point;
    //     overlay?.setPosition(geom.getCoordinates());

    //     console.log("markerid", id);
    //     setMarkerId(id);
    //     return;
    //   }

    //   if (markerArrRef.current.some((item) => item.class_id === -1)) {
    //     return;
    //   }

    //   overlay?.setPosition(undefined);

    //   const uuid = crypto.randomUUID();

    //   const markerFeature = new Feature({
    //     geometry: new Point(newCoordinates),
    //     id: uuid,
    //   });

    //   if (!markerVectorSource) return;

    //   setMarkerArray([
    //     ...markerArrRef.current,
    //     {
    //       class_id: -1,
    //       coordinates: [newCoordinates[0], newCoordinates[1]],
    //       id: uuid,
    //       name: `Point ${markerArrRef.current.length + 1}`,
    //     },
    //   ]);

    //   markerVectorSource?.addFeature(markerFeature);
    //   if (pointingTypes === POINTING_TYPE.SINGLE) {
    //     setMarkerId(uuid);
    //     overlay?.setPosition(newCoordinates);

    //     return;
    //   }
    // });
  };

  const addMarkersToSource = (source: VectorSource, arr: Marker[]) => {
    arr.forEach((item) => {
      const markerFeature =
        item.map_feature ||
        new Feature({
          geometry: new Point(item.coordinates),
          id: item.id,
          property: {
            class_name: item.name,
          },
        });

      markerFeature.setStyle(
        new Style({
          image: new Icon({
            anchor: [0.5, 1], // Anchor the bottom center of the icon
            src: svgWithColor(item.class_color),
            // src: "/images/marker.webp", // Use your own icon URL
            size: [92, 117],
            height: 30,
          }),
        }),
      );

      source.addFeature(markerFeature);
    });

    source.changed();
  };

  const renderArrayToMarkerVector = (arr: Marker[]) => {
    if (!markerVectorSource) return;

    markerVectorSource.clear();

    if (!arr || arr.length === 0) {
      markerVectorSource.addFeature(new Feature());
      return;
    };

    addMarkersToSource(markerVectorSource, arr);

    // console.log("mvs", markerVectorSource);
  };

  const showSamplePair = (markers: Record<MapIndex, Marker[]> | null) => {
    const source2 = markerVectorSource2Ref.current;
    source2?.clear();
    if (!markers) return;

    renderArrayToMarkerVector(markers[1]);
    if (source2) addMarkersToSource(source2, markers[2]);
  };

  useEffect(() => {
    markerArrRef.current = markerArray;
  }, [markerArray]);

  useEffect(() => {
    pointerListenerRef.current = mapPointerListener;
  }, [mapPointerListener]);

  useEffect(() => {
    clickListenerRef.current = mapClickListener;
  }, [mapClickListener]);

  useEffect(() => {
    cursorVectorRef.current = cursorVectorLayer;
  }, [cursorVectorLayer]);

  useEffect(() => {
    markerIdRef.current = markerId;
  }, [markerId]);

  const providedValue = {
    mapInstance,
    setMapInstance,
    polygon,
    setPolygon,
    vectorSource,
    setVectorSource,
    vectorLayer,
    setVectorLayer,
    layerLegendArray,
    setLayerLegendArray,
    mosaicData,
    setMosaicData,
    isPreviewingMosaic,
    setIsPreviewingMosaic,
    isMosaicLoading,
    setIsMosaicLoading,
    addMosaicLayer,
    removeMosaicLayer,
    getMosaicMap,
    mosaicData2,
    mosaicLayerArray2,
    mosaicStatistic2,
    isMosaicLoading2,
    isPreviewingMosaic2,
    mosaicFailedMaps,
    swipeRatio,
    setSwipeRatio,
    soloMap,
    setSoloMap,
    showSamplePair,
    markerCursor,
    removeMarkerCursor,
    markerVectorSource,
    setMarkerVectorSource,
    markerVectorLayer,
    setMarkerVectorLayer,
    overlay,
    setOverlay,
    markerId,
    setMarkerId,
    markerArray,
    setMarkerArray,
    pointingType,
    setPointingType,
    renderArrayToMarkerVector,
    mosaicStatistic,
    setMosaicStatistic,
    resetMosaicLayer,
    mosaicLayerArray,
    setMosaicLayerArray,
    mosaicLayerVisibilityArray,
    setMosaicLayerVisibilityArray,
    markerLayerVisibilityArray,
    setMarkerLayerVisibilityArray,
    vectorVisible,
    setVectorVisible,
    finalLayer,
    setFinalLayer,
    finalLayerVisible,
    setFinalLayerVisible,
    selectedBasemap,
    setSelectedBasemap,
    isLegendVisible,
    setIsLegendVisible,
    resetMapState,
  };

  return (
    <MapContext.Provider value={providedValue}>
      {props.children}
    </MapContext.Provider>
  );
};

export { MapContextContainer, MapContext };
