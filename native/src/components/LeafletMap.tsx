import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { WebView } from "react-native-webview";
import type { FuelType, Station } from "../lib/types";
import { downsampleLine, priceBand, priceCuts } from "../lib/utils";
import type { Palette } from "../theme";

type Props = {
  lat: number;
  lon: number;
  stations: Station[];
  fuel: FuelType;
  theme: "light" | "dark";
  darkMap?: boolean;
  showYou?: boolean;
  snap?: number;
  fitMiles?: number | null;
  route?: Array<{ lat: number; lon: number }>;
  dest?: { lat: number; lon: number } | null;
  origin?: { lat: number; lon: number } | null;
  focusId?: string | null;
  c: Palette;
  full?: boolean;
  onSelect: (s: Station) => void;
};

export function LeafletMap({
  lat,
  lon,
  stations,
  fuel,
  theme,
  darkMap = false,
  showYou = false,
  snap = 0,
  fitMiles = null,
  route = [],
  dest = null,
  origin = null,
  focusId = null,
  c,
  full,
  onSelect,
}: Props) {
  const ref = useRef<WebView>(null);
  const { width } = useWindowDimensions();
  const mapH = full ? undefined : Math.max(200, Math.min(260, Math.round((width || 360) * 0.58)));
  const [failed, setFailed] = useState(false);
  const html = useMemo(() => mapHtml(darkMap, c), [darkMap, c]);
  const cuts = priceCuts(stations.map((s) => s.prices[fuel] ?? 0).filter(Boolean));
  const payload = useMemo(() => {
    const pins = stations
      .map((s, i) => {
        const p = s.prices[fuel] ?? 0;
        const band = priceBand(p, cuts.cheapCut, cuts.dearCut);
        const color = band === "cheap" ? c.cheap : band === "dear" ? c.dear : c.primary;
        return {
          id: s.id,
          lat: s.lat,
          lon: s.lon,
          n: i + 1,
          color,
          label: `${i + 1}. ${s.brand || s.name}`,
          price: typeof s.prices[fuel] === "number" ? `${s.prices[fuel]?.toFixed(1)}p` : "",
        };
      })
      .filter((p) => !focusId || p.id === focusId)
      .slice(0, focusId ? 1 : 24);
    return {
      lat,
      lon,
      pins,
      showYou,
      snap,
      fitMiles,
      focusId,
      route: downsampleLine(route, 90).map((p) => [p.lat, p.lon] as [number, number]),
      dest: dest ? { lat: dest.lat, lon: dest.lon } : null,
      origin: origin ? { lat: origin.lat, lon: origin.lon } : null,
    };
  }, [lat, lon, stations, fuel, cuts.cheapCut, cuts.dearCut, c.cheap, c.dear, c.primary, showYou, snap, fitMiles, route, dest, origin, focusId]);

  const lastCenter = useRef("");
  const lastSent = useRef("");
  const loaded = useRef(false);
  const panning = useRef(false);
  const payloadRef = useRef(payload);
  payloadRef.current = payload;

  function push(forceMove = false) {
    if (panning.current && !forceMove) return;
    const d = payloadRef.current;
    const cam = String(d.snap);
    const move = forceMove || lastCenter.current !== cam;
    const body = JSON.stringify(d);
    if (!move && body === lastSent.current) return;
    lastSent.current = body;
    lastCenter.current = cam;
    ref.current?.injectJavaScript(
      `window.__pump&&window.__pump.update(${JSON.stringify({ ...d, move })});true;`,
    );
  }

  useEffect(() => {
    if (loaded.current) push();
  }, [payload]);

  return (
    <View style={[styles.wrap, full ? { flex: 1 } : { height: mapH }]} collapsable={false}>
      <WebView
        ref={ref}
        key={darkMap ? "dark" : "light"}
        originWhitelist={["*"]}
        source={{ html }}
        style={styles.web}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        androidLayerType="none"
        setSupportMultipleWindows={false}
        scrollEnabled={false}
        overScrollMode="never"
        nestedScrollEnabled={false}
        automaticallyAdjustContentInsets={false}
        onError={() => setFailed(true)}
        onHttpError={() => setFailed(true)}
        onLoadEnd={() => {
          loaded.current = true;
          lastCenter.current = "";
          setFailed(false);
          push(true);
        }}
        onMessage={(e) => {
          const msg = e.nativeEvent.data;
          if (msg.startsWith("err:")) {
            setFailed(true);
            return;
          }
          if (msg === "panstart") {
            panning.current = true;
            return;
          }
          if (msg === "panend") {
            panning.current = false;
            push();
            return;
          }
          if (msg === "gps") {
            return;
          }
          const hit = stations.find((s) => s.id === msg);
          if (hit) onSelect(hit);
        }}
      />
      {failed ? (
        <View style={[styles.fail, { backgroundColor: c.raised }]} pointerEvents="none">
          <Text style={{ color: c.muted, fontSize: 12 }}>Map tiles unavailable — list still works.</Text>
        </View>
      ) : null}
    </View>
  );
}

function mapHtml(darkMap: boolean, c: Palette) {
  const tiles = darkMap
    ? "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
    : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
  const paper = darkMap ? c.raised : "#e8e0d2";
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>
  html,body,#map{height:100%;width:100%;margin:0;background:${paper};overflow:hidden}
  .leaflet-container{width:100%;height:100%;background:${paper};-webkit-tap-highlight-color:transparent}
  .leaflet-pane,.leaflet-tile,.leaflet-marker-icon,.leaflet-marker-shadow,.leaflet-tile-container,
  .leaflet-pane > svg,.leaflet-pane > canvas,.leaflet-zoom-box,.leaflet-image-layer,.leaflet-layer
    {position:absolute;left:0;top:0}
  .leaflet-control-attribution{font-size:9px;background:${c.bg}cc!important;color:${c.muted}!important}
  .leaflet-control-zoom a{background:${c.surface}!important;color:${c.fg}!important;border:none!important;width:40px!important;height:40px!important;line-height:40px!important}
  .leaflet-bar{border:none!important;box-shadow:0 4px 16px #0004!important;border-radius:10px!important;overflow:hidden}
  .pin{width:26px;height:26px;border-radius:99px;display:flex;align-items:center;justify-content:center;
    color:#1a1406;font:800 11px/1 system-ui,sans-serif;border:2px solid #fff;box-shadow:0 2px 8px #0006}
  .pin.big{width:34px;height:34px;font-size:13px}
  .pin.you{background:#2f6fed;color:#fff}
  .pin.you:after{content:"";width:8px;height:8px;border-radius:99px;background:#fff}
  .pin.dest{background:#14110c;color:#e2b441;font-size:11px}
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  function boot(){
    if (typeof L === 'undefined') {
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
      s.onload = init;
      s.onerror = function(){ if(window.ReactNativeWebView) window.ReactNativeWebView.postMessage('err:leaflet'); };
      document.body.appendChild(s);
      return;
    }
    init();
  }
  function init(){
    try {
      var map = L.map('map',{
        zoomControl:false,
        attributionControl:true,
        fadeAnimation:false,
        zoomAnimation:false,
        markerZoomAnimation:false,
        inertia:true,
        inertiaDeceleration:2500
      }).setView([51.5074,-0.1278],13);
      L.tileLayer(${JSON.stringify(tiles)},{maxZoom:19,attribution:'© Esri © OSM',updateWhenZooming:false,keepBuffer:4}).addTo(map);
      L.control.zoom({position:'bottomright'}).addTo(map);
      var overlay = L.svg({ padding: 0.6 }).addTo(map);
      var layer = L.layerGroup().addTo(map);
      var you = null;
      var routeLine = null;
      var destMark = null;
      var originMark = null;
      var lastRoute = '';
      var lastPins = '';
      var lastOrigin = '';
      var lastDest = '';
      var lastYou = '';
      function ping(m){ if(window.ReactNativeWebView) window.ReactNativeWebView.postMessage(m); }
      map.on('dragstart zoomstart', function(){ ping('panstart'); });
      map.on('dragend zoomend', function(){ ping('panend'); });
      function icon(p){
        var big = p.n===1 || p.focus;
        return L.divIcon({className:'',html:'<div class="pin'+(big?' big':'')+'" style="background:'+p.color+'">'+p.n+'</div>',iconSize:[big?34:26,big?34:26],iconAnchor:[big?17:13,big?17:13]});
      }
      function markAB(kind, pt){
        return L.marker([pt.lat, pt.lon], {
          icon: L.divIcon({className:'',html:'<div class="pin dest">'+kind+'</div>',iconSize:[26,26],iconAnchor:[13,13]}),
          zIndexOffset: 3500,
          interactive: false,
          keyboard: false
        }).addTo(map);
      }
      function placeYou(lat, lon, show){
        var key = show ? (lat.toFixed(5)+','+lon.toFixed(5)) : '';
        if(key === lastYou) return;
        lastYou = key;
        if(you){ map.removeLayer(you); you = null; }
        if(!show) return;
        you = L.marker([lat,lon],{
          icon: L.divIcon({className:'',html:'<div class="pin you"></div>',iconSize:[26,26],iconAnchor:[13,13]}),
          zIndexOffset: 4000,
          interactive: false,
          keyboard: false
        }).addTo(map);
      }
      window.__pump = {
        update: function(d){
          if(!d) return;
          var sig = JSON.stringify(d.route||[]);
          if(sig !== lastRoute){
            if(routeLine){ map.removeLayer(routeLine); routeLine = null; }
            lastRoute = sig;
            if(d.route && d.route.length > 1){
              routeLine = L.polyline(d.route, {
                color:'#e2b441',
                weight:5,
                opacity:1,
                lineJoin:'round',
                interactive:false,
                renderer: overlay
              }).addTo(map);
            }
          }
          if(d.move){
            if(d.route && d.route.length > 1 && routeLine){
              map.fitBounds(routeLine.getBounds(), {padding:[28,28], maxZoom:13, animate:false});
            } else if(d.fitMiles){
              var m = d.fitMiles;
              var la = d.lat, lo = d.lon;
              var dLat = m / 69;
              var dLon = m / (69 * Math.max(0.25, Math.cos(la * Math.PI/180)));
              map.fitBounds([[la-dLat, lo-dLon],[la+dLat, lo+dLon]], {padding:[24,24], maxZoom:15, animate:false});
            } else {
              map.setView([d.lat,d.lon], 14, {animate:false});
            }
          }
          placeYou(d.lat, d.lon, !!d.showYou && !d.origin);
          var okey = d.origin ? d.origin.lat.toFixed(5)+','+d.origin.lon.toFixed(5) : '';
          if(okey !== lastOrigin){
            lastOrigin = okey;
            if(originMark){ map.removeLayer(originMark); originMark = null; }
            if(d.origin) originMark = markAB('A', d.origin);
          }
          var dkey = d.dest ? d.dest.lat.toFixed(5)+','+d.dest.lon.toFixed(5) : '';
          if(dkey !== lastDest){
            lastDest = dkey;
            if(destMark){ map.removeLayer(destMark); destMark = null; }
            if(d.dest) destMark = markAB('B', d.dest);
          }
          var pkey = (d.focusId||'')+'|'+(d.pins||[]).map(function(p){ return p.id; }).join(',');
          if(pkey !== lastPins){
            lastPins = pkey;
            layer.clearLayers();
            (d.pins||[]).forEach(function(p){
              L.marker([p.lat,p.lon],{icon:icon(Object.assign({},p,{focus:!!d.focusId})),zIndexOffset:900,title:p.label,keyboard:false})
                .bindTooltip((p.label||'')+' '+(p.price||''), {direction:'top',offset:[0,-12]})
                .on('click', function(){ if(window.ReactNativeWebView) window.ReactNativeWebView.postMessage(p.id); })
                .addTo(layer);
            });
          }
        }
      };
      setTimeout(function(){ map.invalidateSize(); }, 200);
    } catch (e) {
      if(window.ReactNativeWebView) window.ReactNativeWebView.postMessage('err:'+e);
    }
  }
  boot();
</script>
</body>
</html>`;
}

const styles = StyleSheet.create({
  wrap: { width: "100%", backgroundColor: "#e8e0d2", overflow: "hidden" },
  web: { flex: 1, backgroundColor: "transparent" },
  fail: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
});
