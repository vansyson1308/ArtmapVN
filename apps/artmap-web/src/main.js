import {getGeolocation} from './android-geolocation.js';
import {searchProvinces} from './provinces.js';
import {isAndroid,saveNativePng} from './android-route.js';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './app.css';
import {Painter} from './painter.js';
import {ArtLayer} from './map-layer.js';
import {PLACES,searchPlaces,encodeView,readView,cleanParams} from './geo.js';
import {STYLES,byStyle,PARAM_NAMES} from './styles.js';
import {CREDIT,SOURCE_LINK,configureCredit} from './tile-source.js';
import {loadAddressIndex,searchAddresses} from './address-index.js';
import {stepInstruction} from './directions.js';
import {prepareProgress,updateProgress} from './gps-progress.js';
import {GAZETTEER_DATE,loadGazetteer,searchGazetteer,searchKey} from './gazetteer.js';
import {roadGeometry,routeTime,routeCapability,requestRoadRoute} from './road-route.js';
import {readJourney,addStop,moveStop,journeyKm,journeyLegs,fitJourney,formatKm,MAX_STOPS} from './journey.js';
import {makePoster,previewPoster} from './poster.js';
import {localSearch,nearby,uniquePoints,categoryLabel,selectMapLabels} from './feature-query.js';

const TEXT={
 vi:{brand:'Thế giới qua nét vẽ',search:'Tìm địa danh hoặc tọa độ',searchHint:'Tìm địa danh tuyển chọn hoặc trong vùng đang xem · ví dụ Hà Nội',explore:'Khám phá',style:'Phong cách',styleSub:'Mỗi bản đồ là một tác phẩm.',studio:'Xưởng màu',choose:'Chạm vào bản đồ để chọn điểm',destinations:'Điểm đến',selected:'Điểm đã chọn',initial:'Hà Nội',mapTitle:'Không gian bản đồ',zoomIn:'Phóng to',zoomOut:'Thu nhỏ',location:'Vị trí của tôi',share:'Chia sẻ góc nhìn',export:'Xuất tranh',exportTitle:'Xuất bản đồ thành tranh',title:'Tiêu đề tác phẩm',resolution:'Độ phân giải',normal:'Chuẩn · 1×',high:'Chi tiết · 2×',download:'Tải PNG',cancel:'Hủy',close:'Đóng',reset:'Mặc định',favorite:'Lưu địa điểm',saved:'Đã lưu',noResult:'Không thấy trong danh sách tuyển chọn và vùng bản đồ đã tải. Thử tên khác, di chuyển hoặc phóng to bản đồ.',ready:'Bản đồ đã vẽ',painting:'Đang vẽ bản đồ',problem:'Một số ô bản đồ chưa tải được',retry:'Thử lại',empty:'Không có dữ liệu ở vùng này',source:'Dữ liệu địa lý thực từ OpenStreetMap',demo:'Nguồn tile preview · không phải điều hướng thời gian thực',copied:'Đã sao chép liên kết',copyFail:'Sao chép liên kết này',locDenied:'Không lấy được vị trí. Hãy kiểm tra quyền và thử lại.',locating:'Đang tìm vị trí…',exportStart:'Đang ghép tranh…',exportDone:'Đã xuất tranh PNG',exportFail:'Chưa xuất được tranh',about:'Nguồn & giấy phép',aboutTitle:'Bản đồ là dữ liệu thật, nghệ thuật là cách vẽ',aboutBody:'ArtmapVN dựng hình bằng ezu, engine Rust/WebAssembly. Dữ liệu bản đồ: Re:Earth Papers / Protomaps / OpenStreetMap (ODbL). Tìm kiếm gồm địa danh tuyển chọn và điểm OSM trong ô bản đồ đang xem, tối đa 200 điểm mỗi ô; tên và phân loại lấy từ dữ liệu, không xác minh giờ mở cửa hay chỉ đường. Nguồn preview dành cho trải nghiệm thử; triển khai sản phẩm cần nguồn tile riêng được phép sử dụng.',savedPlaces:'Địa điểm đã lưu',noneSaved:'Chưa có địa điểm nào.',remove:'Bỏ lưu',mapStyle:'Cách vẽ',mapPosition:'Tọa độ',fitVietnam:'Toàn cảnh Việt Nam',legend:'Bản đồ nghệ thuật',noData:'Không có ô địa lý',localOnly:'Bản đồ được vẽ trên thiết bị; nguồn tile nhận tọa độ ô cần tải. Địa danh đã lưu chỉ ở trình duyệt.',nearby:'Quanh đây',nearbyTitle:'Khám phá quanh bản đồ',nearbyScope:'OpenStreetMap · trong vùng đang xem. Khoảng cách tính từ tâm bản đồ, không phải vị trí của bạn.',nearbyLoading:'Đang đọc địa danh từ các ô bản đồ…',nearbyNone:'Chưa có điểm phù hợp trong vùng này. Phóng to hoặc di chuyển bản đồ.',nearbyError:'Một số ô chưa đọc được địa danh.',all:'Tất cả',places:'Địa danh',poi:'Điểm quan tâm',onMap:'Trong vùng đang xem',curated:'Điểm đến tuyển chọn',labels:'Nhãn địa danh',osmLabel:'Dữ liệu OSM · chưa xác minh hoạt động',nearbyPoint:'Điểm trên bản đồ',showLabels:'Hiện hoặc ẩn nhãn địa danh',labelLimit:'Nhãn chỉ hiển thị các điểm nổi bật trong vùng đang xem.'},
 en:{brand:'The world, hand-painted',search:'Find a place or coordinates',searchHint:'Curated destinations and places in the current map view',explore:'Explore',style:'Art styles',styleSub:'Every map is a work of art.',studio:'Color studio',choose:'Tap the map to choose a spot',destinations:'Destinations',selected:'Selected spot',initial:'Hanoi',mapTitle:'Map workspace',zoomIn:'Zoom in',zoomOut:'Zoom out',location:'My location',share:'Share this view',export:'Export artwork',exportTitle:'Turn the map into a print',title:'Artwork title',resolution:'Resolution',normal:'Standard · 1×',high:'Detailed · 2×',download:'Download PNG',cancel:'Cancel',close:'Close',reset:'Reset',favorite:'Save place',saved:'Saved',noResult:'No match in curated destinations or loaded map tiles. Try another name, move or zoom the map.',ready:'Map painted',painting:'Painting the map',problem:'Some map tiles could not load',retry:'Retry',empty:'No map data for this area',source:'Real geographic data from OpenStreetMap',demo:'Preview tile source · not live navigation',copied:'Share link copied',copyFail:'Copy this link',locDenied:'Location unavailable. Check permission and try again.',locating:'Locating…',exportStart:'Composing artwork…',exportDone:'PNG artwork exported',exportFail:'Could not export artwork',about:'Sources & licenses',aboutTitle:'Real geography, artistic rendering',aboutBody:'ArtmapVN paints using the ezu Rust/WebAssembly engine. Map data: Re:Earth Papers / Protomaps / OpenStreetMap (ODbL). Search combines curated destinations with OSM points from the current loaded viewport, up to 200 per tile. Names and categories are as mapped, not verified business hours or directions. Preview tiles are for evaluating the app; production requires a permitted tile provider.',savedPlaces:'Saved places',noneSaved:'No saved places yet.',remove:'Remove',mapStyle:'Rendering',mapPosition:'Coordinates',fitVietnam:'Explore Vietnam',legend:'Artistic map',noData:'No geographic tile',localOnly:'Maps are painted on this device; the tile provider receives requested tile coordinates. Saved places stay in this browser.',nearby:'Nearby',nearbyTitle:'Explore nearby places',nearbyScope:'OpenStreetMap points in this view. Distance from the map center, not your location.',nearbyLoading:'Reading places from map tiles…',nearbyNone:'No matching points in this view. Zoom or move the map.',nearbyError:'Some tile labels could not be read.',all:'All',places:'Places',poi:'Points of interest',onMap:'In this map view',curated:'Curated destinations',labels:'Place labels',osmLabel:'OSM data · operating status unverified',nearbyPoint:'Map point',showLabels:'Show or hide place labels',labelLimit:'Labels show selected points in the current map view.'}
};
Object.assign(TEXT.vi,{subtitle:'Dòng phụ (tùy chọn)',format:'Tỉ lệ tranh hoàn chỉnh',viewport:'Theo góc nhìn',square:'Vuông · 1:1',portrait:'Dọc · 4:5',landscape:'Ngang · 3:2',paper:'Khung giấy',cream:'Giấy kem',charcoal:'Than đen',ivory:'Trắng',preview:'Xem trước bố cục · cắt giữa vùng đang xem',previewUnavailable:'Chưa xem trước được bố cục'});
Object.assign(TEXT.en,{subtitle:'Subtitle (optional)',format:'Finished print aspect',viewport:'Current view',square:'Square · 1:1',portrait:'Portrait · 4:5',landscape:'Landscape · 3:2',paper:'Paper frame',cream:'Cream',charcoal:'Charcoal',ivory:'White',preview:'Layout preview · center crop of map view',previewUnavailable:'Layout preview unavailable'});
Object.assign(TEXT.vi,{journey:'Hành trình',addStop:'Thêm điểm',journeyTitle:'Hành trình của bạn',journeyHint:'Chọn địa danh hoặc chạm bản đồ, rồi thêm điểm dừng.',journeyScope:'Nối theo đường chim bay, không phải đường đi bộ/lái xe.',journeyEmpty:'Chưa có điểm dừng.',journeyFit:'Xem toàn hành trình',journeyClear:'Xóa hành trình',journeyClearConfirm:'Xóa tất cả điểm dừng?',journeyLimit:'Tối đa 16 điểm; điểm liên tiếp không được trùng.',journeyAdded:'Đã thêm điểm dừng',journeyDistance:'Tổng đường chim bay',journeyUp:'Đưa lên',journeyDown:'Đưa xuống',journeyRemove:'Bỏ điểm',journeyPrint:'In hành trình (đường chim bay)',journeyLocal:'Chỉ lưu trên thiết bị này. Chia sẻ góc nhìn không gửi điểm dừng.',journeyLegend:'Đường chim bay · không chỉ đường',journeyStops:'điểm'});
Object.assign(TEXT.en,{journey:'Journey',addStop:'Add stop',journeyTitle:'Your journey',journeyHint:'Choose a place or tap the map, then add a stop.',journeyScope:'Great-circle connections, not walking or driving directions.',journeyEmpty:'No stops yet.',journeyFit:'Fit journey',journeyClear:'Clear journey',journeyClearConfirm:'Remove all journey stops?',journeyLimit:'Up to 16 stops; consecutive duplicates are not added.',journeyAdded:'Stop added',journeyDistance:'Total air distance',journeyUp:'Move up',journeyDown:'Move down',journeyRemove:'Remove stop',journeyPrint:'Print journey (air distance)',journeyLocal:'Stored on this device. Share view does not send journey stops.',journeyLegend:'Air distance · not directions',journeyStops:'stops'});
Object.assign(TEXT.vi,{styleTab:'Nét vẽ',roadRoute:'Tính tuyến ô tô',roadAir:'Chỉ hiện đường chim bay',roadEstimate:'Tuyến ô tô tham khảo · OSRM',roadScope:'Ước tính từ OSM; ghép điểm vào đường trong 100 m. Không có giao thông trực tiếp, hãy tuân thủ chỉ dẫn tại chỗ.',roadDisabled:'Tuyến ô tô cần máy chủ OSRM do người vận hành cấu hình.',roadConsent:'Chỉ khi bấm tính tuyến, tọa độ điểm dừng được gửi tới máy chủ OSRM đã cấu hình.',roadLoading:'Đang tính tuyến…',roadNoRoute:'Không tìm được tuyến phù hợp trong phạm vi điểm dừng (100 m).',roadError:'Không tính được tuyến; vẫn giữ đường chim bay.',roadTime:'Thời gian ước tính',roadPrint:'Tuyến ô tô tham khảo · OSRM / OSM',roadLegend:'Tuyến ô tô tham khảo · không có giao thông trực tiếp'});
Object.assign(TEXT.en,{styleTab:'Styles',roadRoute:'Calculate car route',roadAir:'Show air distance only',roadEstimate:'Estimated car route · OSRM',roadScope:'Estimated from OSM; stops snap to roads within 100 m. No live traffic; follow local signs and conditions.',roadDisabled:'Car routing needs an operator-configured OSRM server.',roadConsent:'Only Calculate sends stop coordinates to the configured OSRM server.',roadLoading:'Calculating route…',roadNoRoute:'No route near the chosen stops (100 m limit).',roadError:'Route unavailable; air-distance journey remains.',roadTime:'Estimated time',roadPrint:'Estimated car route · OSRM / OSM',roadLegend:'Estimated car route · no live traffic'});
Object.assign(TEXT.vi,{noResult:'Không thấy địa danh trong chỉ mục Việt Nam hoặc vùng đang xem. Thử tên khác hoặc tọa độ.',searchHint:'Địa danh Việt Nam · quanh bản đồ · tọa độ',gazetteer:'Chỉ mục Việt Nam · OSM',gazetteerDistance:'từ tâm',gazetteerLoading:'Đang tải chỉ mục địa danh Việt Nam…',gazetteerError:'Chỉ mục Việt Nam chưa tải được; vẫn có tìm kiếm trong vùng bản đồ.',gazetteerSource:'Địa danh OSM · bản chụp 2026-12-31',gazetteerScope:'Chỉ mục điểm có tên; không phải danh bạ địa chỉ hoặc dịch vụ đang hoạt động.',gazetteerRetry:'Tải lại chỉ mục'});
Object.assign(TEXT.en,{noResult:'No match in the Vietnam index or current map view. Try another name or coordinates.',searchHint:'Vietnam places · current view · coordinates',gazetteer:'Vietnam index · OSM',gazetteerDistance:'from center',gazetteerLoading:'Loading Vietnam place index…',gazetteerError:'Vietnam index unavailable; visible map search still works.',gazetteerSource:'OSM place · 2026-12-31 snapshot',gazetteerScope:'Named-node subset, not a complete address or business directory.',gazetteerRetry:'Retry index'});
Object.assign(TEXT.vi,{directions:'Chỉ đường',from:'Điểm xuất phát',to:'Điểm đến',motorcycle:'Xe máy',car:'Ô tô',findRoute:'Tìm đường',fromPlaceholder:'Nhập địa chỉ xuất phát',toPlaceholder:'Nhập địa chỉ đến',useLocation:'Vị trí của tôi',routeChoice:'Phương tiện',routePreview:'Bắt đầu xem chỉ dẫn',navPreview:'XEM TRƯỚC · KHÔNG GPS TRỰC TIẾP',navExit:'Thoát xem chỉ dẫn',nextManeuver:'Tiếp theo: ',editRoute:'Sửa tuyến',routePreviewNote:'Xem trước từng bước từ tuyến OSM; không theo dõi GPS trực tiếp.',stepPrev:'Trước',stepNext:'Tiếp',stepList:'Các bước chỉ đường',motorEstimate:'Tuyến xe máy tham khảo · OSRM',motorPrint:'Tuyến xe máy tham khảo · OSRM / OSM',motorLegend:'Tuyến xe máy tham khảo · không giao thông trực tiếp',addressIndex:'Địa chỉ Hà Nội · OSM',addressSource:'Địa chỉ OSM · vị trí gần đúng',addressAlias:'Địa chỉ đối chiếu · tâm tòa nhà',addressGate:'Cổng được lập bản đồ OSM',plannerScope:'Chọn địa chỉ hoặc địa danh, rồi chọn phương tiện. Dữ liệu chưa xác minh giao thông trực tiếp.',plannerMissing:'Hãy chọn đủ cả điểm đi và điểm đến',plannerUnavailable:'Chưa cấu hình máy chủ tuyến cho phương tiện này.'});
Object.assign(TEXT.en,{directions:'Directions',from:'Origin',to:'Destination',motorcycle:'Motorcycle',car:'Car',findRoute:'Find route',fromPlaceholder:'Enter departure address',toPlaceholder:'Enter destination address',useLocation:'My location',routeChoice:'Travel mode',routePreview:'Start directions preview',navPreview:'PREVIEW · NOT LIVE GPS',navExit:'Exit directions preview',nextManeuver:'Next: ',editRoute:'Edit route',routePreviewNote:'Step-by-step OSM route preview; not live GPS tracking.',stepPrev:'Previous',stepNext:'Next',stepList:'Route steps',motorEstimate:'Estimated motorcycle route · OSRM',motorPrint:'Estimated motorcycle route · OSRM / OSM',motorLegend:'Estimated motorcycle route · no live traffic',addressIndex:'Hanoi address index · OSM',addressSource:'OSM address · approximate location',addressAlias:'Corroborated address · building center',addressGate:'Mapped OSM gate',plannerScope:'Choose addresses or places and a mode. No verified live traffic.',plannerMissing:'Choose both origin and destination',plannerUnavailable:'No configured router for this mode.'});
Object.assign(TEXT.vi,{gpsStart:'GPS theo tuyến (thử nghiệm)',gpsStop:'Dừng GPS',gpsTitle:'GPS THỬ NGHIỆM · THEO TUYẾN',gpsWait:'Đang chờ vị trí GPS đáng tin cậy…',gpsUncertain:'Vị trí chưa đủ chính xác · không chỉ dẫn',gpsOff:'Ngoài tuyến đã tính · dừng ở nơi an toàn để sửa tuyến',gpsDenied:'GPS không khả dụng · kiểm tra quyền và HTTPS',gpsArrived:'Đã gần điểm đích được lập bản đồ',gpsNote:'GPS thử nghiệm: vị trí chỉ xử lý trong bộ nhớ, không tự tính lại tuyến. Chưa thử trên đường thật; không thao tác khi đang chạy xe.',gpsConfirm:'Bật theo dõi GPS thử nghiệm? Tọa độ dùng để ước tính tiến độ trên thiết bị; nguồn bản đồ nhận ô bản đồ đang xem. Chưa kiểm chứng ngoài đường, không có tự tính lại tuyến. Chỉ thao tác khi đã dừng xe.',gpsMeters:'Còn ',gpsAccuracy:'Độ chính xác GPS ±',gpsUnsupported:'Tuyến chưa hỗ trợ GPS theo tuyến'});
Object.assign(TEXT.en,{gpsStart:'GPS route tracking (beta)',gpsStop:'Stop GPS',gpsTitle:'GPS BETA · ROUTE TRACKING',gpsWait:'Waiting for a reliable GPS fix…',gpsUncertain:'Location uncertain · guidance paused',gpsOff:'Outside planned route · stop safely to edit route',gpsDenied:'GPS unavailable · check permissions and HTTPS',gpsArrived:'Near the mapped destination',gpsNote:'GPS beta: fixes are processed in memory, no automatic rerouting. Not road-tested; do not operate while riding.',gpsConfirm:'Enable experimental GPS tracking? Position is processed locally; map tile provider receives viewed tiles. Not road-tested, no automatic rerouting. Operate only while stopped.',gpsMeters:'In ',gpsAccuracy:'GPS accuracy ±',gpsUnsupported:'This route cannot be tracked reliably'});
Object.assign(TEXT.vi,{mobileRoute:'TUYẾN ĐƯỜNG',mobilePreview:'Xem chỉ đường',mobileSteps:'Các bước',mobileOverview:'Toàn tuyến',mobileClose:'Thoát',mobileFrom:'Từ: ',mobileStep:'Bước ',mobileMode:'Tuyến ước tính',mobileNavigation:'XEM CHỈ DẪN',mobileDisclaimer:'Ước tính từ OSM · không giao thông trực tiếp',mobilePreviewShort:'Xem trước · không GPS trực tiếp'});
Object.assign(TEXT.en,{mobileRoute:'ROUTE',mobilePreview:'View directions',mobileSteps:'Steps',mobileOverview:'Overview',mobileClose:'Exit',mobileFrom:'From: ',mobileStep:'Step ',mobileMode:'Estimated route',mobileNavigation:'DIRECTIONS PREVIEW',mobileDisclaimer:'OSM estimate · no live traffic',mobilePreviewShort:'Preview · not live GPS'});
Object.assign(TEXT.vi,{hybridMode:'Bản đồ online · dữ liệu theo vùng',hybridAbout:'Bản đồ Việt Nam tải theo vùng từ các gói chính thức ArtmapVN. Tìm kiếm và tính tuyến thực hiện trên thiết bị; yêu cầu tải vùng có thể tiết lộ khu vực đang xem cho máy chủ. Không gửi trực tiếp tọa độ GPS.',offlineMode:'Bản đồ cục bộ · không cần máy chủ tile',offlineScope:'Dữ liệu đã tải · khu vực ngoài gói có thể không hiển thị',noTiles:'Chưa cài dữ liệu bản đồ. Giải nén gói dữ liệu vào thư mục data.',offlineAbout:'Bản đồ cục bộ từ Protomaps Basemap, OpenStreetMap (ODbL) và Natural Earth. Bản đồ hiển thị theo vùng dữ liệu đã cài, không gửi yêu cầu tile ra Internet.'});
Object.assign(TEXT.en,{hybridMode:'Online maps · on-demand data',hybridAbout:'On-demand Vietnam maps from official ArtmapVN packs. Search and routing run on-device; archive range requests may reveal the approximate area to the host. GPS coordinates are not sent directly.',offlineMode:'Local map files · no tile server needed',offlineScope:'Installed data · outside coverage may not display',noTiles:'No map data installed. Extract the map package into the data directory.',offlineAbout:'Local maps from Protomaps Basemap, OpenStreetMap (ODbL), and Natural Earth. Coverage depends on installed archives; no external tile requests.'});
if(isAndroid()){
 Object.assign(TEXT.vi,{onlineRouteError:'Không tải được dữ liệu chỉ đường. Kiểm tra mạng hoặc dùng gói offline.',motorEstimate:'Tuyến xe máy tham khảo · Valhalla',motorPrint:'Tuyến xe máy tham khảo · Valhalla / OSM',roadEstimate:'Tuyến ô tô tham khảo · Valhalla',roadPrint:'Tuyến ô tô tham khảo · Valhalla / OSM',roadConsent:'Tính tuyến trên máy; nếu cần, tải phần dữ liệu đường tương ứng qua mạng.',plannerUnavailable:'Chưa có gói định tuyến trên điện thoại.',roadDisabled:'Chưa có gói định tuyến.',localOnly:'Không tải trực tiếp tọa độ GPS lên mạng; yêu cầu dữ liệu online có thể tiết lộ khu vực.'});
 Object.assign(TEXT.en,{onlineRouteError:'Route data unavailable. Check connection or use an offline pack.',motorEstimate:'Estimated motorcycle route · Valhalla',motorPrint:'Estimated motorcycle route · Valhalla / OSM',roadEstimate:'Estimated car route · Valhalla',roadPrint:'Estimated car route · Valhalla / OSM',roadConsent:'Routes computed on-device; required road data may be downloaded.',plannerUnavailable:'No local routing pack installed.',roadDisabled:'No routing pack installed.',localOnly:'GPS coordinates are not uploaded; online archive requests may reveal the approximate area.'});
}
const storage={get(k,f){try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let language=storage.get('artmapvn.lang','vi')==='en'?'en':'vi';
let activeStyle='watercolor',styleParams={},selected=PLACES[0],favorites=storage.get('artmapvn.favorites',[]);
if(!Array.isArray(favorites))favorites=[];
favorites=favorites.filter(p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&typeof p.vi==='string'&&typeof p.en==='string');
const t=k=>TEXT[language][k]??k;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initial=readView(location.hash,STYLES.map(s=>s.id),byStyle);
if(initial){activeStyle=initial.style;styleParams=initial.params??{};language=initial.language??language;selected={id:'shared',vi:'Góc nhìn chia sẻ',en:'Shared view',lat:initial.lat,lng:initial.lng,zoom:initial.zoom,country:''};}
let gazetteerIndex=null,gazetteerPromise=null,gazetteerFailed=false,addressIndex=null,addressPromise=null,addressFailed=false,nationalAddressIndex=false;
let activeTab='explore',query='',toastTimer,styleTimer,shareTimer,exportController;
let labelsOn=initial?.labels??(storage.get('artmapvn.labels',true)!==false),nearbyFilter='all',visiblePoints=[],visibleLabels=[],currentSearch=[],nearbyResults=[],featureTimer;
let tileInfo={mode:'unknown'};
let planner={open:false,collapsed:false,from:null,to:null,mode:'motorcycle',focus:null,results:[]},routeModes=[],stepIndex=-1;
let journey=readJourney(storage.get('artmapvn.journey',[])),roadEnabled=false,roadCoverage='',roadDate='',road=null,roadController=null,roadMessage='';
let gps=null,gpsMarker=null,gpsCircle=null,gpsTimer=null,mobileShowSteps=false;
const app=$('app');
app.innerHTML=`
<header class="topbar">
  <a class="brand" href="#" aria-label="ArtmapVN"><span class="brandmark"><svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M4 24 12 6l10 8 9-5-4 21-10-5-9 6Z" fill="currentColor"/><path d="m12 6 5 19m5-11 5 16M7 21l24-4" stroke="#f9f6e9" stroke-width="1.6" stroke-linecap="round"/></svg></span><span><b>Artmap<span class="brand-accent">VN</span></b><small data-i18n="brand"></small></span></a>
  <div class="top-actions"><button id="language" class="language" type="button" aria-label="Switch language">EN</button><button id="share" class="share-btn" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg><span data-i18n="share"></span></button><button id="export" class="primary top-export" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v13m-5-5 5 5 5-5M4 19h16"/></svg><span data-i18n="export"></span></button></div>
</header>
<main class="workspace">
  <section class="map-shell" aria-label="Map workspace">
    <div id="map" tabindex="0" aria-label="Interactive geographic map"></div>
    <div class="map-top"><div class="map-status" id="map-status" role="status" aria-live="polite"><span class="status-dot"></span><span id="status-text"></span><button id="retry" hidden data-i18n="retry"></button></div><div class="map-badge"><span>●</span> EZU / WASM</div></div>
    <div id="nav-banner" class="nav-banner" hidden><span id="nav-symbol" class="nav-symbol"></span><div><small id="nav-mode" data-i18n="navPreview"></small><strong id="nav-text"></strong><span id="nav-distance"></span><span id="nav-next"></span></div><button id="nav-exit" type="button" aria-label="Exit preview">×</button></div><div class="map-controls">
      <button id="fit-vietnam" class="map-control" type="button" aria-label="Vietnam">VN</button>
      <button id="locate" class="map-control" type="button" aria-label="My location"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg></button>
      <button id="toggle-labels" class="map-control label-toggle" type="button" aria-pressed="true" aria-label="Place labels"><span aria-hidden="true">Aa</span></button>
      <div class="zoom-control"><button id="zoom-in" type="button" aria-label="Zoom in">+</button><button id="zoom-out" type="button" aria-label="Zoom out">−</button></div>
    </div>
    <div class="place-card" id="place-card"><div class="place-kicker"><span class="selection-dot"></span><span data-i18n="selected"></span></div><strong id="place-name"></strong><small id="place-coord"></small><small id="place-source" hidden></small><div class="place-actions"><button id="directions" type="button" class="save-btn direction-primary" data-i18n="directions"></button><button id="save-place" type="button" class="save-btn" data-i18n="favorite"></button><button id="add-stop" type="button" class="save-btn journey-add" data-i18n="addStop"></button></div></div>
    <div class="map-credit"><a id="source-link" target="_blank" rel="noopener noreferrer"></a> · <button id="about" type="button" data-i18n="about"></button></div>
  </section>
  <section id="mobile-route" class="mobile-route" hidden aria-label="Directions">
    <div id="mobile-route-overview">
      <div class="mobile-route-eyebrow"><span id="mobile-mode"></span><button id="mobile-edit" type="button" data-i18n="editRoute"></button></div>
      <strong id="mobile-destination"></strong><span id="mobile-origin"></span>
      <div class="mobile-trip"><strong id="mobile-time"></strong><span id="mobile-distance"></span></div>
      <div class="mobile-route-actions"><button id="mobile-preview" type="button" data-i18n="mobilePreview"></button><button id="mobile-list" type="button" data-i18n="mobileSteps"></button></div>
      <div class="mobile-route-extras"><button id="mobile-gps" type="button" data-i18n="gpsStart"></button><span data-i18n="mobileDisclaimer"></span></div>
    </div>
    <div id="mobile-route-nav" hidden>
      <div class="mobile-route-eyebrow"><span id="mobile-nav-mode"></span><button id="mobile-overview" type="button" data-i18n="mobileOverview"></button></div>
      <div class="mobile-nav-summary"><strong id="mobile-nav-total"></strong><span id="mobile-nav-index"></span></div>
      <div class="mobile-route-actions"><button id="mobile-prev" type="button" data-i18n="stepPrev"></button><button id="mobile-next" type="button" data-i18n="stepNext"></button></div>
      <div class="mobile-route-extras"><button id="mobile-nav-list" type="button" data-i18n="mobileSteps"></button><span id="mobile-nav-note"></span></div>
    </div>
    <div id="mobile-step-sheet" hidden><div class="mobile-route-eyebrow"><span data-i18n="stepList"></span><button id="mobile-close-list" type="button" data-i18n="close"></button></div><ol id="mobile-step-list"></ol></div>
  </section>
  <aside class="studio" aria-label="Art studio">
    <div class="studio-grabber" aria-hidden="true"></div>
    <div class="studio-head"><span class="eyebrow">ATELIER 01</span><h1 data-i18n="brand"></h1><p data-i18n="styleSub"></p></div>
    <form id="search-form" class="search" role="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input id="search" type="search" autocomplete="off" spellcheck="false" data-i18n-placeholder="search" aria-label="Search places"><button type="submit" title="Search">↵</button></form>
    <div class="search-hint" data-i18n="searchHint"></div>
    <div id="search-results" class="search-results" hidden aria-live="polite"></div>
    <nav class="tabs" aria-label="Studio"><button data-tab="explore" class="active" data-i18n="explore"></button><button data-tab="nearby" data-i18n="nearby"></button><button data-tab="style" data-i18n="styleTab"></button><button data-tab="journey" data-i18n="journey"></button><button data-tab="saved" data-i18n="saved"></button></nav>
    <section id="explore-panel" class="panel"><h2 data-i18n="destinations"></h2><div id="destinations" class="destinations"></div><div class="panel-note" data-i18n="choose"></div></section>
    <section id="nearby-panel" class="panel" hidden><h2 data-i18n="nearbyTitle"></h2><p class="nearby-scope" data-i18n="nearbyScope"></p><div class="nearby-filters" aria-label="Nearby filter"><button data-filter="all" class="active" data-i18n="all"></button><button data-filter="place" data-i18n="places"></button><button data-filter="poi" data-i18n="poi"></button></div><div id="nearby-points" class="nearby-points" aria-live="polite"></div><p class="panel-note" data-i18n="labelLimit"></p></section>
    <section id="style-panel" class="panel" hidden><h2 data-i18n="style"></h2><div class="style-grid" id="styles"></div><div class="controls-head"><h2 data-i18n="studio"></h2><button id="reset-style" data-i18n="reset"></button></div><div id="style-controls"></div></section>
    <section id="journey-panel" class="panel" hidden><div id="planner" class="planner" hidden><h2 data-i18n="directions"></h2><div id="planner-compact" class="planner-compact" hidden><div><b id="planner-compact-from"></b><span>↓</span><b id="planner-compact-to"></b></div><button id="planner-edit" type="button" data-i18n="editRoute"></button></div><div id="planner-editing"><p class="nearby-scope" data-i18n="plannerScope"></p><div class="planner-fields"><label for="planner-from" data-i18n="from"></label><input id="planner-from" type="search" autocomplete="off" data-i18n-placeholder="fromPlaceholder"><div id="planner-from-results" class="planner-results" hidden></div><button id="planner-location" type="button" data-i18n="useLocation"></button><label for="planner-to" data-i18n="to"></label><input id="planner-to" type="search" autocomplete="off" data-i18n-placeholder="toPlaceholder"><div id="planner-to-results" class="planner-results" hidden></div></div><div class="planner-modes" role="group" aria-label="Travel mode"><button data-mode="motorcycle" type="button" data-i18n="motorcycle"></button><button data-mode="car" type="button" data-i18n="car"></button></div><button id="planner-calculate" class="primary" type="button" data-i18n="findRoute"></button><p id="planner-status" class="panel-note" role="status"></p></div></div>
      <div class="journey-head"><h2 data-i18n="journeyTitle"></h2><span id="journey-count" class="journey-count"></span></div><p class="nearby-scope" data-i18n="journeyHint"></p><div class="journey-summary" id="journey-summary"><small id="journey-distance-label" data-i18n="journeyDistance"></small><strong id="journey-total">0 m</strong><p id="journey-scope" data-i18n="journeyScope"></p><small id="road-time" hidden></small></div><div id="route-instructions" class="route-instructions" hidden><h2 data-i18n="stepList"></h2><button id="route-preview" type="button" data-i18n="routePreview"></button><p class="panel-note" data-i18n="routePreviewNote"></p><button id="gps-start" type="button" data-i18n="gpsStart"></button><p class="panel-note" data-i18n="gpsNote"></p><div id="route-step-card" class="route-step-card" hidden><div id="route-step-symbol"></div><div><strong id="route-step-text"></strong><small id="route-step-number"></small></div><div class="route-step-controls"><button id="step-prev" type="button" data-i18n="stepPrev"></button><button id="step-next" type="button" data-i18n="stepNext"></button></div></div><ol id="route-step-list"></ol></div><ol id="journey-stops" class="journey-stops" aria-live="polite"></ol><div class="journey-actions"><button id="journey-fit" type="button" data-i18n="journeyFit"></button><button id="journey-clear" type="button" data-i18n="journeyClear"></button></div><div class="road-actions"><button id="road-calculate" type="button" data-i18n="roadRoute" disabled></button><button id="road-air" type="button" data-i18n="roadAir" hidden></button><p id="road-status" class="panel-note" role="status"></p></div><p class="panel-note" data-i18n="journeyLocal"></p></section>
    <section id="saved-panel" class="panel" hidden><h2 data-i18n="savedPlaces"></h2><div id="saved-places"></div></section>
    <footer class="studio-footer"><span class="small-dot"></span><span data-i18n="demo"></span></footer>
  </aside>
</main>
<dialog id="export-dialog" class="dialog"><form id="export-form"><div class="dialog-head"><span class="eyebrow">ARTMAPVN / PRINT</span><button class="close-dialog" type="button" aria-label="Close" id="close-export">×</button></div><h2 data-i18n="exportTitle"></h2><label data-i18n="title" for="poster-title"></label><input id="poster-title" required maxlength="100"><label data-i18n="subtitle" for="poster-subtitle"></label><input id="poster-subtitle" maxlength="90"><div class="print-selects"><div><label for="poster-format" data-i18n="format"></label><select id="poster-format"><option value="viewport" data-i18n="viewport"></option><option value="square" data-i18n="square"></option><option value="portrait" data-i18n="portrait"></option><option value="landscape" data-i18n="landscape"></option></select></div><div><label for="poster-paper" data-i18n="paper"></label><select id="poster-paper"><option value="cream" data-i18n="cream"></option><option value="charcoal" data-i18n="charcoal"></option><option value="ivory" data-i18n="ivory"></option></select></div><div><label for="resolution" data-i18n="resolution"></label><select id="resolution"><option value="1" data-i18n="normal"></option><option value="2" data-i18n="high"></option></select></div></div><label id="journey-print-row" class="journey-print" hidden><input type="checkbox" id="journey-print"><span data-i18n="journeyPrint"></span></label><div class="print-preview"><canvas id="poster-preview" aria-label="Layout preview"></canvas><small data-i18n="preview"></small><small id="poster-size" role="status"></small></div><p id="export-progress" role="status"></p><div class="dialog-actions"><button type="button" id="cancel-export" data-i18n="cancel"></button><button type="submit" id="download" class="primary" data-i18n="download"></button></div></form></dialog>
<dialog id="about-dialog" class="dialog"><div class="dialog-head"><span class="eyebrow">ARTMAPVN / OPEN MAP</span><button class="close-dialog" id="close-about" aria-label="Close" type="button">×</button></div><h2 data-i18n="aboutTitle"></h2><p data-i18n="aboutBody"></p><p data-i18n="localOnly"></p><p data-i18n="gazetteerScope"></p><a href="data/README.md" target="_blank" rel="noopener noreferrer">Vietnam OSM index · 2026-12-31 · ODbL</a><br><a href="data/HANOI-ADDRESSES.md" target="_blank" rel="noopener noreferrer">Hanoi address index · 2027-01-01 · ODbL</a><br><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors — ODbL</a><br><a href="https://papers.reearth.land/attribution" target="_blank" rel="noopener noreferrer">Re:Earth Papers / Protomaps</a><br><a href="https://github.com/vansyson1308/ArtmapVN" target="_blank" rel="noopener noreferrer">ArtmapVN · ezu · MIT / Apache-2.0</a></dialog>
<div id="toast" class="toast" role="status" hidden></div>`;
const painter=new Painter();
let mapStatus={ready:0,pending:0,failed:0,empty:0,requested:0};
const map=L.map('map',{zoomControl:false,attributionControl:false,preferCanvas:true,minZoom:2,maxZoom:15,worldCopyJump:true,zoomSnap:1}).setView([selected.lat,selected.lng],selected.zoom);
L.control.scale({imperial:false,position:'bottomleft'}).addTo(map);
const layer=new ArtLayer(painter,state=>{mapStatus=state;refreshStatus();});
if(isAndroid()){
 const status=JSON.parse(window.ArtmapAndroid.dataStatus());
 const button=document.createElement('button');button.id='android-packs';button.type='button';button.className='android-pack';button.textContent=language==='vi'?'Dữ liệu':'Data';
 document.querySelector('.map-top').append(button);
 const dialog=document.createElement('dialog');dialog.id='android-pack-dialog';dialog.className='dialog';dialog.innerHTML=`<h2>Dữ liệu bản đồ / Map data</h2><p id="android-pack-status"></p><label><input type="checkbox" id="online-toggle"> Bản đồ online / Online maps</label><p id="online-help">Mở app và xem bản đồ ngay. Tải dữ liệu theo vùng đang xem; nhập gói offline chỉ khi cần.</p><button type="button" id="import-map">Cài bản đồ Việt Nam chi tiết (PMTiles)</button><button type="button" id="import-route">Cài định tuyến toàn quốc (TAR)</button><p>Chỉ nhập gói chính thức có SHA-256 đúng. Tải dữ liệu từ trang phát hành rồi mở tệp đã tải.</p><button type="button" id="close-packs">Đóng / Close</button>`;
 document.body.append(dialog);
 dialog.querySelector('#android-pack-status').textContent=(status.map==='full'?'Bản đồ Việt Nam offline':status.online?'Bản đồ Việt Nam online':'Hà Nội chi tiết · Việt Nam tổng quan')+' · '+(status.route==='vietnam'?'Định tuyến toàn quốc offline':status.online?'Định tuyến toàn quốc online':status.route==='hanoi'?'Định tuyến trung tâm Hà Nội':'Chưa có định tuyến');
 const onlineToggle=dialog.querySelector('#online-toggle');onlineToggle.checked=!!status.online;onlineToggle.onchange=()=>window.ArtmapAndroid.setOnline(onlineToggle.checked);
 dialog.querySelector('#import-route').hidden=!status.routeImport;
 dialog.querySelector('#import-map').onclick=()=>window.ArtmapAndroid.importPack('map');
 dialog.querySelector('#import-route').onclick=()=>window.ArtmapAndroid.importPack('route');
 dialog.querySelector('#close-packs').onclick=()=>dialog.close();button.onclick=()=>dialog.showModal();
 // Until a verified full z15 archive is installed, cap outside the included detailed Hanoi area.
 if(status.map!=='full'&&!status.online){
   const limit=()=>{const c=map.getCenter();const local=c.lat>20.8&&c.lat<21.3&&c.lng>105.55&&c.lng<106.15;const max=local?15:12;if(map.getMaxZoom()!==max)map.setMaxZoom(max);};
   map.on('moveend',limit);limit();
 }
}

layer.style=activeStyle;layer.params={...styleParams};layer.language=language;
layer.addTo(map);
const journeyLayer=L.layerGroup().addTo(map);
const labelLayer=L.layerGroup().addTo(map);
const labelMarkers=new Map();
layer.on('artfeatures',scheduleFeatures);
const marker=L.marker([selected.lat,selected.lng],{icon:L.divIcon({className:'map-pin',html:'<span class="pin-core"></span>',iconSize:[30,40],iconAnchor:[15,39]}),keyboard:false}).addTo(map);
function refreshStatus(){
 const el=$('map-status'),s=mapStatus,loading=s.pending>0,err=s.failed>0;
 el.classList.toggle('loading',loading);el.classList.toggle('error',err);
 $('status-text').textContent=loading?`${t('painting')} · ${s.ready}/${s.requested}`:err?`${t('problem')} (${s.failed})`:s.ready===0?t('painting'):s.empty===s.ready?t(tileInfo.mode==='none'?'noTiles':'empty'):`${t('ready')} · ${byStyle[activeStyle][language]}`;
 $('retry').hidden=!err||loading;
 if(!loading&&$('export-dialog').open)setTimeout(refreshPrint,120);
}
function showToast(message){const el=$('toast');el.textContent=message;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3600);}
function translate(){
 document.documentElement.lang=language;
 document.querySelectorAll('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n));
 document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>{el.placeholder=t(el.dataset.i18nPlaceholder);el.setAttribute('aria-label',t(el.dataset.i18nPlaceholder));});
 $('language').textContent=language==='vi'?'EN':'VI';
 $('language').setAttribute('aria-label',language==='vi'?'Switch to English':'Chuyển sang tiếng Việt');
 for(const [id,k] of [['zoom-in','zoomIn'],['zoom-out','zoomOut'],['locate','location'],['fit-vietnam','fitVietnam']]){$(id).setAttribute('aria-label',t(k));$(id).title=t(k);}
 $('map').setAttribute('aria-label',t('mapTitle'));
 $('toggle-labels').title=t('showLabels');$('toggle-labels').setAttribute('aria-label',t('showLabels'));$('toggle-labels').setAttribute('aria-pressed',String(labelsOn));
 $('source-link').href=SOURCE_LINK;$('source-link').textContent=CREDIT;
 const mode=document.querySelector('[data-i18n=demo]');if(mode){mode.textContent=t(tileInfo.mode==='hybrid'?'hybridMode':tileInfo.mode==='offline'?'offlineMode':tileInfo.mode==='none'?'noTiles':'demo');if(tileInfo.mode==='offline')mode.title=t('offlineScope');}
 const about=document.querySelector('[data-i18n=aboutBody]');if(about&&['offline','hybrid'].includes(tileInfo.mode))about.textContent=t(tileInfo.mode==='hybrid'?'hybridAbout':'offlineAbout')+' '+(tileInfo.archives??[]).map(a=>String(a.name)+' ('+String(a.dataDate||'')+')').join('; ');
 document.querySelector('[data-tab=style]').setAttribute('aria-label',t('style'));
 renderDestinations();renderStyles();renderControls();renderSaved();renderSelected();renderResults();renderNearby();renderJourney();refreshLabels();refreshStatus();
}
function named(p){return p[language]||p.vi||p.en}
function addressSource(p){return t(p.accuracy==='alias-centroid'?'addressAlias':p.accuracy==='gate'?'addressGate':'addressSource');}
function renderDestinations(){
 const items=PLACES.filter(p=>['hanoi','hoian','hue','hcm','dalat','halong','mucangchai','haiduong'].includes(p.id));
 $('destinations').innerHTML=items.map((p,i)=>`<button class="destination" data-place="${p.id}"><span class="destination-art tone-${i%4}" aria-hidden="true"><svg viewBox="0 0 44 44"><path d="M-4 30 C10 12 26 36 48 7M-3 2C15 20 28-4 44 18M3 38 33 5M8 23 44 31" /><circle cx="25" cy="21" r="4"/></svg></span><span><b>${esc(named(p))}</b><small>${language==='vi'?'Việt Nam':'Vietnam'} · Z${p.zoom}</small></span><span class="arrow">↗</span></button>`).join('');
}
function renderStyles(){
 $('styles').innerHTML=STYLES.map(s=>`<button class="style-card ${s.id===activeStyle?'chosen':''}" data-style="${s.id}" aria-pressed="${s.id===activeStyle}"><span class="style-art art-${s.id}" style="--a:${s.colors[0]};--b:${s.colors[1]};--c:${s.colors[2]}"><span class="art-grid"></span></span><span class="style-label"><b>${esc(s[language])}</b><small>${esc(language==='vi'?s.captionVi:s.captionEn)}</small></span></button>`).join('');
}
function renderControls(){
 const style=byStyle[activeStyle];
 $('style-controls').innerHTML=style.controls.map(k=>{
 const p=style.recipe.params[k];if(!p)return '';
 const value=styleParams[k]??p.default,label=PARAM_NAMES[k]?.[language==='vi'?0:1]??k;
 if(p.type==='color')return `<label class="parameter"><span>${esc(label)}</span><input type="color" aria-label="${esc(label)}" data-param="${k}" value="${esc(value)}"></label>`;
 if(p.type==='number'){const min=p.min??0,max=p.max??100,step=(max-min)/100<1?Math.max(.01,Math.round((max-min))/100):1;return `<label class="parameter range"><span>${esc(label)} <output data-output="${k}">${esc(value)}</output></span><input type="range" aria-label="${esc(label)}" min="${min}" max="${max}" step="${step}" data-param="${k}" value="${value}"></label>`;}
 return '';
 }).join('');
}
// Route focus hides its own completed destination card, not a newly selected place.
function syncPlaceCard(){
 const to=planner.to,same=to&&Math.abs(selected.lat-to.lat)<1e-6&&Math.abs(selected.lng-to.lng)<1e-6;
 $('place-card').hidden=!!(planner.open&&planner.collapsed&&road&&same);
}
function renderSelected(){
 syncPlaceCard();
 $('place-name').textContent=named(selected);
 $('place-coord').textContent=`${selected.lat.toFixed(5)}° · ${selected.lng.toFixed(5)}°`;
 $('place-source').hidden=!['osm','gazetteer','address','province'].includes(selected.source);
 $('place-source').textContent=selected.source==='province'?selected.country:selected.source==='address'?addressSource(selected):selected.source==='gazetteer'?categoryLabel(selected,language)+' · '+t('gazetteerSource'):selected.source==='osm'?categoryLabel(selected,language)+' · '+t('osmLabel'):'';
 const saved=favorites.some(p=>p.lat===selected.lat&&p.lng===selected.lng);
 $('save-place').textContent=saved?t('saved'):t('favorite');$('save-place').setAttribute('aria-pressed',String(saved));
}
function renderSaved(){
 const root=$('saved-places');
 if(!favorites.length){root.innerHTML=`<p class="panel-note">${t('noneSaved')}</p>`;return;}
 root.innerHTML=favorites.map((p,i)=>`<div class="saved-row"><button data-favorite="${i}"><b>${esc(named(p))}</b><small>${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}</small></button><button class="remove" data-remove="${i}" aria-label="${esc(t('remove'))} ${esc(named(p))}">×</button></div>`).join('');
}
function ensureAddresses(force=false){
 if(addressIndex||addressPromise||addressFailed||(!force&&searchKey(query).length<2))return;
 addressPromise=loadAddressIndex(new URL('data/vietnam-addresses.json.gz',document.baseURI)).then(index=>{nationalAddressIndex=true;return index;}).catch(()=>loadAddressIndex(new URL('data/hanoi-addresses.json.gz',document.baseURI))).then(index=>{addressIndex=index;}).catch(()=>{addressFailed=true;}).finally(()=>{addressPromise=null;renderResults();renderPlannerResults();});
}
function ensureGazetteer(force=false){
 if(gazetteerIndex||gazetteerPromise||(!force&&gazetteerFailed)||(!force&&searchKey(query).length<2))return;
 gazetteerFailed=false;
 const url=new URL('data/vietnam-gazetteer.json.gz',document.baseURI);
 gazetteerPromise=loadGazetteer(url).then(index=>{gazetteerIndex=index;}).catch(()=>{gazetteerFailed=true;}).finally(()=>{gazetteerPromise=null;renderResults();renderPlannerResults();});
}
function searchAll(q){
 const curated=searchPlaces(q);
 if(curated[0]?.id==='coordinates')return curated;
 const duplicate=(p,c)=>searchKey(named(c))===searchKey(named(p))&&Math.abs(c.lat-p.lat)<0.002&&Math.abs(c.lng-p.lng)<0.002;
 const address=searchAddresses(q,addressIndex,map.getCenter());
 const local=localSearch(q,visiblePoints).filter(p=>!curated.some(c=>duplicate(p,c)));
 const national=searchGazetteer(q,gazetteerIndex,map.getCenter()).filter(p=>![...curated,...local,...address].some(c=>duplicate(p,c)));
 return [...address,...searchProvinces(q),...curated,...national,...local];
}
function computeSearch(){return searchAll(query);}
function renderResults(){
 const box=$('search-results');box.hidden=!query.trim();
 if(box.hidden){box.replaceChildren();currentSearch=[];return;}
 const curated=searchPlaces(query);if(curated[0]?.id!=='coordinates'){ensureGazetteer();ensureAddresses();}
 currentSearch=computeSearch();
 const rows=points=>points.map(p=>'<button class="search-result" data-result="'+esc(p.id)+'"><span><b>'+esc(named(p))+'</b><small>'+esc(p.source==='address'?addressSource(p):p.source==='gazetteer'?categoryLabel(p,language)+' · '+formatKm(p.distance,language)+' '+t('gazetteerDistance')+' · OSM':p.source==='osm'?categoryLabel(p,language)+' · OSM':p.country||p.lat.toFixed(4)+', '+p.lng.toFixed(4))+'</small></span>↗</button>').join('');
 const local=currentSearch.filter(p=>p.source==='osm'),national=currentSearch.filter(p=>p.source==='gazetteer'),addresses=currentSearch.filter(p=>p.source==='address'),curatedResults=currentSearch.filter(p=>!['osm','gazetteer','address'].includes(p.source));
 const waiting=curated[0]?.id!=='coordinates'?(gazetteerPromise||addressPromise?'<p>'+esc(t('gazetteerLoading'))+'</p>':gazetteerFailed?'<p>'+esc(t('gazetteerError'))+' <button id="gazetteer-retry" type="button">'+esc(t('gazetteerRetry'))+'</button></p>':''):'';
 if(!currentSearch.length){box.innerHTML=waiting||'<p>'+esc(mapStatus.pending?t('nearbyLoading'):t('noResult'))+'</p>';return;}
 box.innerHTML=(addresses.length?'<div class="result-heading">'+(nationalAddressIndex?(language==='vi'?'Địa chỉ Việt Nam đã được lập bản đồ · OSM':'Mapped Vietnam addresses · OSM'):t('addressIndex'))+'</div>'+rows(addresses):'')+(curatedResults.length?'<div class="result-heading">'+t('curated')+'</div>'+rows(curatedResults):'')+(national.length?'<div class="result-heading">'+t('gazetteer')+' · '+GAZETTEER_DATE+'</div>'+rows(national):'')+(local.length?'<div class="result-heading">'+t('onMap')+'</div>'+rows(local):'')+waiting;
}
function projectPoint(p){
 const center=map.getCenter(),lng=p.lng+360*Math.round((center.lng-p.lng)/360);
 const xy=map.latLngToContainerPoint([p.lat,lng]);
 return {x:xy.x,y:xy.y,geometry:[p.lat,lng]};
}
function refreshFeatures(){
 const {x:w,y:h}=map.getSize(),parts=layer.featuresAt(map.getZoom());
 visiblePoints=uniquePoints(parts.flatMap(t=>t.points)).filter(p=>{const q=projectPoint(p);return q.x>=0&&q.x<=w&&q.y>=0&&q.y<=h;});
 renderNearby();renderResults();refreshLabels();
}
function scheduleFeatures(){clearTimeout(featureTimer);featureTimer=setTimeout(refreshFeatures,100);}
function renderNearby(){
 const box=$('nearby-points');
 document.querySelectorAll('[data-filter]').forEach(b=>{const on=b.dataset.filter===nearbyFilter;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
 nearbyResults=nearby(visiblePoints,map.getCenter(),nearbyFilter);
 const failures=mapStatus.failed>0||layer.featuresAt(map.getZoom()).some(t=>t.error);
 if(!nearbyResults.length){box.innerHTML='<p class="panel-note">'+esc(mapStatus.pending?t('nearbyLoading'):failures?t('nearbyError'):t('nearbyNone'))+'</p>';return;}
 box.innerHTML=nearbyResults.map(p=>'<button class="nearby-row" data-nearby="'+esc(p.id)+'"><span class="nearby-icon" aria-hidden="true">'+(p.layer==='place'?'◇':'●')+'</span><span><b>'+esc(named(p))+'</b><small>'+esc(categoryLabel(p,language))+' · '+(p.distance<1?Math.round(p.distance*1000)+' m':p.distance.toFixed(1)+' km')+'</small></span><span class="arrow">↗</span></button>').join('')+(failures?'<p class="panel-note">'+t('nearbyError')+'</p>':'');
}
function refreshLabels(){
 $('toggle-labels').setAttribute('aria-pressed',String(labelsOn));
 visibleLabels=[];
 // Atlas renders its own localized names independently of the art overlay.
 $('toggle-labels').disabled=activeStyle==='atlas';
 if(!labelsOn||activeStyle==='atlas'){labelLayer.clearLayers();labelMarkers.clear();return;}
 const size=map.getSize(),pin=projectPoint(selected);
 const small=size.x<500;const keepOut=[{left:0,right:Math.min(210,size.x),top:0,bottom:46},{left:size.x-(small?42:56),right:size.x,top:0,bottom:315},{left:0,right:Math.min(small?157:210,size.x),top:size.y-(small?117:155),bottom:size.y},{left:pin.x-24,right:pin.x+24,top:pin.y-40,bottom:pin.y+15}];
 for(const stop of journey){const q=projectPoint(stop);keepOut.push({left:q.x-18,right:q.x+18,top:q.y-18,bottom:q.y+18});}
 visibleLabels=selectMapLabels(visiblePoints,{project:projectPoint,width:size.x,height:size.y,center:map.getCenter(),language,limit:size.x<500?8:17,keepOut});
 const next=new Set(visibleLabels.map(item=>item.point.id));
 for(const [id,entry] of labelMarkers)if(!next.has(id)){labelLayer.removeLayer(entry.marker);labelMarkers.delete(id);}
 for(const item of visibleLabels){
  const id=item.point.id,old=labelMarkers.get(id);
  if(old&&old.name===item.name){old.marker.setLatLng(item.geometry);continue;}
  if(old)labelLayer.removeLayer(old.marker);
  const icon=L.divIcon({className:'art-place-label',html:'<span class="art-label-text">'+esc(item.name)+'</span>',iconSize:[0,0],iconAnchor:[0,0]});
  const point=L.marker(item.geometry,{icon,keyboard:true,title:item.name,alt:item.name,bubblingMouseEvents:false}).on('click',()=>choosePlace(item.point,false));
  point.addTo(labelLayer);labelMarkers.set(id,{name:item.name,marker:point});
 }
}
function choosePlace(p,fly=true){
 selected={...p};marker.setLatLng([p.lat,p.lng]);if(fly)map.setView([p.lat,p.lng],p.zoom||13,{animate:false});
 renderSelected();query='';$('search').value='';renderResults();scheduleFeatures();scheduleLink();
}
function switchTab(tab){
 activeTab=tab;
 document.querySelectorAll('[data-tab]').forEach(b=>{const on=b.dataset.tab===tab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});
 for(const id of ['explore','nearby','style','journey','saved'])$(id+'-panel').hidden=id!==tab;
}
function renderJourney(){
 const root=$('journey-stops');
 $('journey-count').textContent=journey.length+' / '+MAX_STOPS;
 $('journey-distance-label').textContent=road?t(road.mode==='motorcycle'?'motorEstimate':'roadEstimate'):t('journeyDistance');
 $('journey-total').textContent=formatKm(road?road.distanceMeters/1000:journeyKm(journey),language);
 $('journey-scope').textContent=road?t('roadScope'):t('journeyScope');
 $('road-time').hidden=!road;$('road-time').textContent=road?t('roadTime')+': '+routeTime(road.durationSeconds,language):'';
 $('road-calculate').disabled=!routeModes.includes('car')||journey.length<2||!!roadController;
 $('road-air').hidden=!road;
 $('road-status').textContent=(roadMessage?t(roadMessage):roadEnabled?t('roadConsent'):t('roadDisabled'))+(roadEnabled&&roadCoverage?' · '+roadCoverage:'')+(roadEnabled&&roadDate?' · '+roadDate:'');
 $('journey-fit').disabled=!journey.length;$('journey-clear').disabled=!journey.length;
 root.innerHTML=journey.length?journey.map((p,i)=>'<li><span class="stop-number">'+(i+1)+'</span><button class="stop-place" data-stop="'+i+'"><b>'+esc(named(p))+'</b><small>'+p.lat.toFixed(4)+', '+p.lng.toFixed(4)+'</small></button><div class="stop-actions"><button data-up="'+i+'" aria-label="'+esc(t('journeyUp')+' '+(i+1))+'" '+(i===0?'disabled':'')+'>↑</button><button data-down="'+i+'" aria-label="'+esc(t('journeyDown')+' '+(i+1))+'" '+(i===journey.length-1?'disabled':'')+'>↓</button><button data-delete="'+i+'" aria-label="'+esc(t('journeyRemove')+' '+(i+1))+'">×</button></div></li>').join(''):'<li class="panel-note">'+esc(t('journeyEmpty'))+'</li>';
 renderPlanner();renderInstructions();drawJourney();
}
function drawJourney(){
 journeyLayer.clearLayers();
 const center=map.getCenter();
 const paths=road?[roadGeometry(road.geometry,center.lng)]:journeyLegs(journey,center.lng);
 for(const leg of paths){
  const dash=road?undefined:'7 8',focus=document.body.classList.contains('route-focus');
  L.polyline(leg,{color:'#fffdf6',weight:focus?12:6,opacity:.96,dashArray:dash,interactive:false}).addTo(journeyLayer);
  L.polyline(leg,{color:road?'#086b75':'#a84828',weight:focus?7:3,opacity:1,dashArray:dash,interactive:false}).addTo(journeyLayer);
 }
 journey.forEach((p,i)=>{
  const lng=p.lng+360*Math.round((center.lng-p.lng)/360);
  const icon=L.divIcon({className:'journey-marker',html:'<span>'+(i+1)+'</span>',iconSize:[26,26],iconAnchor:[13,13]});
  L.marker([p.lat,lng],{icon,title:named(p),alt:named(p),zIndexOffset:70}).on('click',()=>choosePlace({...p,id:'journey-'+i,zoom:map.getZoom()},false)).addTo(journeyLayer);
 });
 if(road?.steps?.[stepIndex]){
  const step=road.steps[stepIndex],lng=step.lng+360*Math.round((center.lng-step.lng)/360);
  L.circleMarker([step.lat,lng],{radius:12,color:'#fffdf6',weight:3,fillColor:'#087c88',fillOpacity:.9,interactive:false}).addTo(journeyLayer);
 }
}
function updateJourney(next){
 stopGPS(false);roadController?.abort();roadController=null;road=null;roadMessage='';stepIndex=-1;journey=next;storage.set('artmapvn.journey',journey);renderJourney();refreshLabels();
}
$('add-stop').onclick=()=>{const next=addStop(journey,selected);if(next===journey){showToast(t('journeyLimit'));return;}updateJourney(next);switchTab('journey');showToast(t('journeyAdded'));};
$('journey-stops').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.stop!==undefined){const i=Number(b.dataset.stop),p=journey[i];if(p)choosePlace({...p,id:'journey-'+i,zoom:Math.max(map.getZoom(),13)});return;}
 if(b.dataset.up!==undefined)updateJourney(moveStop(journey,Number(b.dataset.up),-1));
 if(b.dataset.down!==undefined)updateJourney(moveStop(journey,Number(b.dataset.down),1));
 if(b.dataset.delete!==undefined)updateJourney(journey.filter((_,i)=>i!==Number(b.dataset.delete)));
};
$('journey-fit').onclick=()=>{const pts=road?[...roadGeometry(road.geometry,map.getCenter().lng),...fitJourney(journey,map.getCenter().lng)]:fitJourney(journey,map.getCenter().lng);if(pts.length===1)map.setView(pts[0],Math.max(map.getZoom(),13));else if(pts.length)map.fitBounds(L.latLngBounds(pts),{padding:[45,45],maxZoom:15,animate:false});};
$('journey-clear').onclick=()=>{if(journey.length&&window.confirm(t('journeyClearConfirm')))updateJourney([]);};
function renderPlanner(){
 $('planner').hidden=!planner.open;$('planner-compact').hidden=!planner.collapsed;$('planner-editing').hidden=planner.collapsed;
 $('planner-compact-from').textContent=planner.from?named(planner.from):'';$('planner-compact-to').textContent=planner.to?named(planner.to):'';
 syncPlaceCard();
 document.querySelectorAll('[data-mode]').forEach(b=>{b.disabled=!routeModes.includes(b.dataset.mode);b.classList.toggle('active',planner.mode===b.dataset.mode);b.setAttribute('aria-pressed',String(planner.mode===b.dataset.mode));});
 $('planner-calculate').disabled=!planner.from||!planner.to||!routeModes.includes(planner.mode)||!!roadController;
 $('planner-status').textContent=roadMessage?t(roadMessage):!routeModes.includes(planner.mode)?t('plannerUnavailable'):'';syncRouteFocus();
}
function renderPlannerResults(){
 for(const field of ['from','to']){
  const box=$('planner-'+field+'-results');
  if(!planner.open||planner.focus!==field){box.hidden=true;continue;}
  const input=$('planner-'+field),q=input.value;
  if(!q.trim()||planner[field]){box.hidden=true;continue;}
  const results=searchAll(q).slice(0,8);planner.results=results;
  box.hidden=false;
  box.innerHTML=results.length?results.map((p,i)=>'<button type="button" data-planner-result="'+i+'"><b>'+esc(named(p))+'</b><small>'+esc(p.source==='address'?addressSource(p):p.source==='gazetteer'?t('gazetteerSource'):p.country||'OSM')+'</small></button>').join(''):'<p>'+esc(addressPromise||gazetteerPromise?t('gazetteerLoading'):t('noResult'))+'</p>';
 }
 renderPlanner();
}
$('directions').onclick=()=>{
 // Explicitly starting a new destination planner invalidates the old computed route/GPS.
 // Retain journey stops until a new route is actually calculated.
 if(road||roadController||gps)updateJourney(journey);
 planner={open:true,collapsed:false,from:null,to:{...selected},mode:routeModes.includes('motorcycle')?'motorcycle':routeModes.includes('car')?'car':'motorcycle',focus:'from',results:[]};
 $('planner-from').value='';$('planner-to').value=named(selected);
 switchTab('journey');renderPlannerResults();ensureAddresses(true);ensureGazetteer(true);
 $('planner').scrollIntoView({block:'start',behavior:'instant'});$('planner-from').focus();
};
$('planner-edit').onclick=()=>{stopGPS(false);stepIndex=-1;mobileShowSteps=false;planner.collapsed=false;renderPlanner();renderInstructions();drawJourney();};
for(const field of ['from','to']){
 const input=$('planner-'+field),box=$('planner-'+field+'-results');
 input.addEventListener('input',()=>{planner[field]=null;planner.focus=field;ensureAddresses(true);ensureGazetteer(true);renderPlannerResults();});
 input.addEventListener('focus',()=>{planner.focus=field;renderPlannerResults();});
 box.onclick=e=>{const b=e.target.closest('[data-planner-result]');if(!b)return;const p=planner.results[Number(b.dataset.plannerResult)];if(p){planner[field]=p;input.value=named(p);planner.focus=null;renderPlannerResults();}};
}
$('planner-location').onclick=()=>{if(!getGeolocation())return showToast(t('locDenied'));getGeolocation().getCurrentPosition(({coords})=>{planner.from={id:'current-location',vi:'Vị trí của tôi',en:'My location',lat:coords.latitude,lng:coords.longitude,zoom:15};$('planner-from').value=named(planner.from);planner.focus=null;renderPlannerResults();},()=>showToast(t('locDenied')),{timeout:12000,maximumAge:0,enableHighAccuracy:false});};
document.querySelector('.planner-modes').onclick=e=>{const b=e.target.closest('[data-mode]');if(b&&!b.disabled){planner.mode=b.dataset.mode;renderPlanner();}};
function renderInstructions(){
 const steps=road?.steps??[];
 $('gps-start').disabled=!steps.length||!getGeolocation()||!window.isSecureContext;
 $('gps-start').textContent=t(gps?'gpsStop':'gpsStart');$('nav-mode').textContent=t(gps?'gpsTitle':'navPreview');
 $('nav-banner').hidden=!gps&&(stepIndex<0||stepIndex>=steps.length);$('nav-exit').setAttribute('aria-label',t('navExit'));
 $('route-instructions').hidden=!steps.length;
 $('route-step-card').hidden=!!gps||stepIndex<0||stepIndex>=steps.length;
 renderMobileRoute();
 if(!steps.length)return;
 $('route-step-list').innerHTML=steps.map((s,i)=>{const inst=stepInstruction(s,language);return '<li><button data-step="'+i+'" type="button" class="'+(i===stepIndex?'active':'')+'"><span>'+esc(inst.symbol)+'</span><b>'+esc(inst.text)+'</b><small>'+esc(formatKm(s.distanceMeters/1000,language))+'</small></button></li>';}).join('');
 if(gps){renderGPS();return;}
 if(stepIndex>=0&&stepIndex<steps.length){
  const s=steps[stepIndex],inst=stepInstruction(s,language);
  $('route-step-symbol').textContent=inst.symbol;$('route-step-text').textContent=inst.text;
  $('route-step-number').textContent=(stepIndex+1)+' / '+steps.length+' · '+formatKm(s.distanceMeters/1000,language);
  $('nav-symbol').textContent=inst.symbol;$('nav-text').textContent=inst.text;$('nav-distance').textContent=formatKm(s.distanceMeters/1000,language)+' · '+(stepIndex+1)+' / '+steps.length;
  $('nav-next').textContent=steps[stepIndex+1]?t('nextManeuver')+stepInstruction(steps[stepIndex+1],language).text:'';
  $('step-prev').disabled=stepIndex===0;$('step-next').disabled=stepIndex===steps.length-1;
 }
}
function showStep(i){
 const s=road?.steps?.[i];if(!s)return;stopGPS(false);mobileShowSteps=false;
 stepIndex=i;renderInstructions();drawJourney();map.setView([s.lat,s.lng],15,{animate:false});
}
$('route-preview').onclick=()=>showStep(0);
$('nav-exit').onclick=()=>{stopGPS(false);stepIndex=-1;mobileShowSteps=false;renderInstructions();drawJourney();if(document.body.classList.contains('route-focus'))$('journey-fit').click();};
$('step-prev').onclick=()=>showStep(stepIndex-1);
$('step-next').onclick=()=>showStep(stepIndex+1);
$('route-step-list').onclick=e=>{const b=e.target.closest('[data-step]');if(b)showStep(Number(b.dataset.step));};

const mobileMedia=window.matchMedia('(max-width:760px)');
function syncRouteFocus(){
 const focused=!!road&&planner.open&&planner.collapsed&&mobileMedia.matches;
 const changed=document.body.classList.contains('route-focus')!==focused;
 document.body.classList.toggle('route-focus',focused);
 $('mobile-route').hidden=!focused;marker.setOpacity(focused?0:1);
 if(!focused)mobileShowSteps=false;
 if(changed){map.invalidateSize({animate:false,pan:false});drawJourney();}
}
function renderMobileRoute(){
 syncRouteFocus();if(!road||!document.body.classList.contains('route-focus'))return;
 const nav=stepIndex>=0||!!gps,steps=road.steps??[],trip=routeTime(road.durationSeconds,language)+' · '+formatKm(road.distanceMeters/1000,language);
 const change=document.body.classList.contains('route-nav')!==nav||document.body.classList.contains('route-list-open')!==mobileShowSteps;
 document.body.classList.toggle('route-nav',nav);document.body.classList.toggle('route-list-open',mobileShowSteps);
 $('mobile-route-overview').hidden=nav||mobileShowSteps;$('mobile-route-nav').hidden=!nav||mobileShowSteps;$('mobile-step-sheet').hidden=!mobileShowSteps;
 $('mobile-mode').textContent=t(road.mode==='motorcycle'?'motorcycle':'car').toUpperCase()+' · '+t('mobileMode');
 $('mobile-destination').textContent=planner.to?named(planner.to):'';$('mobile-origin').textContent=t('mobileFrom')+(planner.from?named(planner.from):'');
 $('mobile-time').textContent=routeTime(road.durationSeconds,language);$('mobile-distance').textContent=formatKm(road.distanceMeters/1000,language)+' · '+steps.length+' '+(language==='vi'?'bước':'steps');
 $('mobile-preview').disabled=!steps.length;$('mobile-gps').disabled=$('gps-start').disabled;
 $('mobile-nav-mode').textContent=t(gps?'gpsTitle':'mobileNavigation');$('mobile-nav-total').textContent=trip;$('mobile-nav-index').textContent=stepIndex>=0?t('mobileStep')+(stepIndex+1)+' / '+steps.length:'';
 $('mobile-prev').disabled=!!gps||stepIndex<=0;$('mobile-next').disabled=!!gps||stepIndex>=steps.length-1;$('mobile-nav-note').textContent=t(gps?'gpsNote':'mobilePreviewShort');
 if(mobileShowSteps)$('mobile-step-list').innerHTML=steps.map((s,i)=>{const inst=stepInstruction(s,language);return '<li><button data-mobile-step="'+i+'" type="button"><span>'+esc(inst.symbol)+'</span><b>'+esc(inst.text)+'</b><small>'+esc(formatKm(s.distanceMeters/1000,language))+'</small></button></li>';}).join('');
 if(change){map.invalidateSize({animate:false,pan:false});drawJourney();}
}
mobileMedia.addEventListener('change',()=>{renderMobileRoute();map.invalidateSize({animate:false,pan:false});});
$('mobile-preview').onclick=()=>showStep(0);
$('mobile-prev').onclick=()=>showStep(stepIndex-1);
$('mobile-next').onclick=()=>showStep(stepIndex+1);
$('mobile-gps').onclick=()=>startGPS();
$('mobile-edit').onclick=()=>{$('planner-edit').click();};
$('mobile-overview').onclick=()=>{$('nav-exit').click();};
function toggleMobileList(){mobileShowSteps=!mobileShowSteps;renderMobileRoute();}
$('mobile-list').onclick=toggleMobileList;$('mobile-nav-list').onclick=toggleMobileList;$('mobile-close-list').onclick=toggleMobileList;
$('mobile-step-list').onclick=e=>{const b=e.target.closest('[data-mobile-step]');if(b)showStep(Number(b.dataset.mobileStep));};

function renderGPS(){
 if(!gps)return;
 const {result}=gps,steps=road?.steps??[];
 $('nav-symbol').textContent='◎';$('nav-distance').textContent='';$('nav-next').textContent='';
 $('nav-text').textContent=t(result?.status==='offroute'?'gpsOff':result?.status==='denied'?'gpsDenied':result?.status==='uncertain'?'gpsUncertain':'gpsWait');
 if(result?.status==='matched'&&steps[result.next]){
  const ins=stepInstruction(steps[result.next],language);
  $('nav-symbol').textContent=ins.symbol;$('nav-text').textContent=ins.text;
  $('nav-distance').textContent=t('gpsMeters')+formatKm(result.remaining/1000,language)+' · '+(result.next+1)+' / '+steps.length;
  $('nav-next').textContent=t('gpsAccuracy')+Math.round(result.accuracy)+' m';
 }else if(result?.status==='arrived'){
  $('nav-symbol').textContent='●';$('nav-text').textContent=t('gpsArrived');$('nav-next').textContent=t('gpsAccuracy')+Math.round(result.accuracy)+' m';
 }
}
function clearGPSDot(){
 if(gpsMarker){gpsMarker.remove();gpsMarker=null;}if(gpsCircle){gpsCircle.remove();gpsCircle=null;}
}
function stopGPS(render=true){
 if(!gps)return;
 const old=gps;gps=null;
 if(old.watch!==null)getGeolocation().clearWatch(old.watch);
 clearTimeout(gpsTimer);clearGPSDot();$('share').disabled=false;stepIndex=-1;
 if(render){renderInstructions();drawJourney();}
}
function startGPS(){
 if(gps){stopGPS();return;}
 if(!getGeolocation()||!window.isSecureContext){showToast(t('gpsDenied'));return;}
 const shape=prepareProgress(road);if(!shape){showToast(t('gpsUnsupported'));return;}
 if(!window.confirm(t('gpsConfirm')))return;
 clearTimeout(shareTimer);stepIndex=-1;$('share').disabled=true;
 const session={shape,watch:null,result:null,progress:null,lastCenter:null};gps=session;renderInstructions();drawJourney();
 function expire(){
  clearTimeout(gpsTimer);gpsTimer=setTimeout(()=>{if(gps!==session)return;session.result={status:'uncertain'};stepIndex=-1;clearGPSDot();renderInstructions();drawJourney();},16000);
 }
 expire();
 session.watch=getGeolocation().watchPosition(fix=>{
  if(gps!==session)return;
  const result=updateProgress(session.shape,session.progress,fix);
  session.result=result;if(result.progress)session.progress=result.progress;
  const reliable=result.status==='matched'||result.status==='arrived';
  stepIndex=reliable?result.next:-1;
  if(reliable){
   const coords=[fix.coords.latitude,fix.coords.longitude],acc=fix.coords.accuracy;
   if(!gpsCircle)gpsCircle=L.circle(coords,{radius:acc,color:'#1677d2',weight:1,fillOpacity:.11,interactive:false}).addTo(map);
   else gpsCircle.setLatLng(coords).setRadius(acc);
   if(!gpsMarker)gpsMarker=L.circleMarker(coords,{radius:9,fillColor:'#1677d2',color:'#fff',weight:3,fillOpacity:1,interactive:false}).addTo(map);
   else gpsMarker.setLatLng(coords);
   if(!session.lastCenter||map.distance(session.lastCenter,coords)>25){session.lastCenter=coords;map.setView(coords,15,{animate:false});}
  }else clearGPSDot();
  expire();renderInstructions();drawJourney();
 },()=>{if(gps!==session)return;session.result={status:'denied'};stepIndex=-1;clearGPSDot();renderInstructions();drawJourney();},{enableHighAccuracy:true,maximumAge:0,timeout:12000});
}
$('gps-start').onclick=startGPS;
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopGPS();});
window.addEventListener('pagehide',()=>stopGPS(false));

async function calculateRoad(mode='car',fit=false){
 if(!routeModes.includes(mode)||journey.length<2||roadController)return;
 stopGPS(false);const controller=new AbortController();roadController=controller;road=null;stepIndex=-1;roadMessage='roadLoading';renderJourney();
 try{
  const result=await requestRoadRoute(journey,controller.signal,mode);
  if(roadController!==controller||controller.signal.aborted)return;
  road=result;roadMessage='';
  if(fit){planner.collapsed=true;mobileShowSteps=false;syncRouteFocus();if(activeStyle!=='atlas')setArt('atlas');const pts=roadGeometry(road.geometry,map.getCenter().lng);if(pts.length)map.fitBounds(L.latLngBounds(pts),{padding:[35,35],maxZoom:15,animate:false});}
 }catch(e){if(roadController===controller&&!controller.signal.aborted)roadMessage=e.message==='NoRoute'?'roadNoRoute':isAndroid()&&e.message==='Unavailable'?'onlineRouteError':'roadError';}
 finally{if(roadController===controller){roadController=null;renderJourney();refreshLabels();if(road&&fit&&!document.body.classList.contains('route-focus'))$('planner').scrollIntoView({block:'start',behavior:'instant'});}}
}
$('road-calculate').onclick=()=>calculateRoad('car');
$('planner-calculate').onclick=()=>{if(!planner.from||!planner.to||!routeModes.includes(planner.mode))return;updateJourney([planner.from,planner.to]);calculateRoad(planner.mode,true);};
$('road-air').onclick=()=>{stopGPS(false);roadController?.abort();roadController=null;road=null;stepIndex=-1;roadMessage='';renderJourney();refreshLabels();};
routeCapability().then(info=>{tileInfo=info.tileSource??{mode:'unknown'};configureCredit(tileInfo);translate();roadEnabled=info.route===true;routeModes=roadEnabled?(Array.isArray(info.routeModes)?info.routeModes.filter(x=>['car','motorcycle'].includes(x)):['car']):[];roadCoverage=typeof info.coverage==='string'?info.coverage.slice(0,100):'';roadDate=typeof info.dataDate==='string'?info.dataDate.slice(0,10):'';renderJourney();});
function setArt(id){if(!byStyle[id])return;clearTimeout(styleTimer);activeStyle=id;styleParams={};renderStyles();renderControls();layer.setArt(id,styleParams,language);scheduleFeatures();scheduleLink();}
function currentHash(){const c=map.getCenter();return encodeView({lat:c.lat,lng:c.wrap().lng,zoom:map.getZoom(),style:activeStyle,params:styleParams,language,labels:labelsOn},byStyle[activeStyle]);}
function scheduleLink(){clearTimeout(shareTimer);if(gps)return;shareTimer=setTimeout(()=>{if(!gps)history.replaceState(null,'','#'+currentHash());},140);}
function shareLink(){return location.origin+location.pathname+'#'+currentHash();}
$('language').addEventListener('click',()=>{language=language==='vi'?'en':'vi';storage.set('artmapvn.lang',language);translate();if(activeStyle==='atlas')layer.setArt(activeStyle,styleParams,language);else layer.language=language;scheduleLink();});
document.querySelector('.tabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)switchTab(b.dataset.tab)});
$('destinations').addEventListener('click',e=>{const b=e.target.closest('[data-place]');if(b)choosePlace(PLACES.find(p=>p.id===b.dataset.place))});
$('styles').addEventListener('click',e=>{const b=e.target.closest('[data-style]');if(b)setArt(b.dataset.style)});
$('style-controls').addEventListener('input',e=>{const k=e.target.dataset.param;if(!k)return;styleParams=cleanParams({...styleParams,[k]:e.target.type==='range'?Number(e.target.value):e.target.value},byStyle[activeStyle]);scheduleLink();const out=document.querySelector(`[data-output="${k}"]`);if(out)out.textContent=e.target.value;clearTimeout(styleTimer);styleTimer=setTimeout(()=>layer.setArt(activeStyle,styleParams,language),320);});
$('reset-style').addEventListener('click',()=>{clearTimeout(styleTimer);styleParams={};renderControls();layer.setArt(activeStyle,styleParams,language);scheduleLink();});
$('search').addEventListener('input',e=>{query=e.target.value;renderResults()});
$('search-form').addEventListener('submit',e=>{e.preventDefault();const result=computeSearch();if(result.length===1||result[0]?.id==='coordinates')choosePlace(result[0]);else renderResults();});
$('search-results').addEventListener('click',e=>{if(e.target.closest('#gazetteer-retry')){ensureGazetteer(true);renderResults();return;}const b=e.target.closest('[data-result]');if(!b)return;const result=currentSearch.find(p=>p.id===b.dataset.result);if(result)choosePlace(result)});
$('search').addEventListener('keydown',e=>{if(e.key==='Escape'){query='';$('search').value='';renderResults();}});
$('save-place').addEventListener('click',()=>{const i=favorites.findIndex(p=>p.lat===selected.lat&&p.lng===selected.lng);if(i>=0)favorites.splice(i,1);else favorites.push({...selected});storage.set('artmapvn.favorites',favorites);renderSelected();renderSaved();});
$('saved-places').addEventListener('click',e=>{const b=e.target.closest('[data-favorite],[data-remove]');if(!b)return;if(b.hasAttribute('data-remove')){favorites.splice(Number(b.dataset.remove),1);storage.set('artmapvn.favorites',favorites);renderSaved();renderSelected();}else {const p=favorites[Number(b.dataset.favorite)];if(p)choosePlace(p);}});
$('zoom-in').onclick=()=>map.zoomIn();$('zoom-out').onclick=()=>map.zoomOut();$('fit-vietnam').onclick=()=>map.setView([16,106],6);
$('locate').onclick=()=>{if(!getGeolocation())return showToast(t('locDenied'));showToast(t('locating'));getGeolocation().getCurrentPosition(({coords})=>choosePlace({id:'my-location',vi:'Vị trí của tôi',en:'My location',lat:coords.latitude,lng:coords.longitude,zoom:14}),()=>showToast(t('locDenied')),{timeout:12000,maximumAge:0,enableHighAccuracy:false});};
$('retry').onclick=()=>layer.setArt(activeStyle,styleParams,language);
$('toggle-labels').onclick=()=>{labelsOn=!labelsOn;storage.set('artmapvn.labels',labelsOn);refreshLabels();scheduleLink();};
$('nearby-points').addEventListener('click',e=>{const b=e.target.closest('[data-nearby]');if(b){const p=nearbyResults.find(p=>p.id===b.dataset.nearby);if(p)choosePlace(p,false);}});
document.querySelector('.nearby-filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(b){nearbyFilter=b.dataset.filter;renderNearby();}});
$('share').onclick=async()=>{const link=isAndroid()?('https://www.openstreetmap.org/?mlat='+map.getCenter().lat.toFixed(5)+'&mlon='+map.getCenter().lng.toFixed(5)+'#map='+map.getZoom()+'/'+map.getCenter().lat.toFixed(5)+'/'+map.getCenter().lng.toFixed(5)):shareLink();try{await navigator.clipboard.writeText(link);showToast(t('copied'));}catch{window.prompt(t('copyFail'),link);}};
map.on('click',({latlng})=>choosePlace({id:'point',vi:'Điểm đã chọn',en:'Selected spot',lat:latlng.lat,lng:latlng.wrap().lng,zoom:map.getZoom()},false));
map.on('moveend',()=>{drawJourney();scheduleLink();scheduleFeatures();});
map.on('zoomend',()=>{$('zoom-in').disabled=map.getZoom()>=15;$('zoom-out').disabled=map.getZoom()<=2;});
window.addEventListener('resize',()=>map.invalidateSize({debounceMoveend:true}));
function printOptions(){
 const show=$('journey-print').checked&&journey.length>0;
 const center=map.getCenter(),project=([lat,lng])=>{const q=map.latLngToContainerPoint([lat,lng]);return {x:q.x,y:q.y};};
 const journeyPrint=show?{kind:road?'road':'air',legs:(road?[roadGeometry(road.geometry,center.lng)]:journeyLegs(journey,center.lng)).map(leg=>leg.map(project)),stops:journey.map((p,i)=>({...projectPoint(p),number:i+1})),legend:(road?t(road.mode==='motorcycle'?'motorLegend':'roadLegend')+(roadDate?' · '+roadDate:''):t('journeyLegend'))+' · '+formatKm(road?road.distanceMeters/1000:journeyKm(journey),language)+' · '+journey.length+' '+t('journeyStops')}:null;
 return {journey:journeyPrint,title:$('poster-title').value,subtitle:$('poster-subtitle').value,format:$('poster-format').value,paper:$('poster-paper').value,labels:visibleLabels.map(l=>({name:l.name,x:l.x,y:l.y})),ratio:Number($('resolution').value)};
}
function refreshPrint(){
 if(!$('export-dialog').open||exportController)return;
 const opts=printOptions();
 try{
  const layout=previewPoster({canvas:$('poster-preview'),map,style:activeStyle,...opts});
  $('poster-preview').hidden=false;
  $('poster-size').textContent=(layout.fullW*opts.ratio)+' × '+(layout.fullH*opts.ratio)+' px';
 }catch{$('poster-preview').hidden=true;$('poster-size').textContent=t('previewUnavailable');}
}
$('export').onclick=()=>{refreshFeatures();$('poster-title').value=named(selected);$('poster-subtitle').value='';$('journey-print-row').hidden=!journey.length;$('journey-print').checked=journey.length>0;$('journey-print-row').querySelector('span').textContent=road?t(road.mode==='motorcycle'?'motorPrint':'roadPrint'):t('journeyPrint');$('export-progress').textContent='';$('export-dialog').showModal();refreshPrint();$('poster-title').focus();};
$('export-form').addEventListener('input',refreshPrint);
window.addEventListener('resize',()=>setTimeout(refreshPrint,200));
function closeExport(){exportController?.abort();$('export-dialog').close();}
$('close-export').onclick=closeExport;$('cancel-export').onclick=closeExport;
$('export-dialog').addEventListener('cancel',()=>exportController?.abort());
$('export-form').addEventListener('submit',async e=>{
 e.preventDefault();if(exportController)return;
 const controller=new AbortController();exportController=controller;
 const fields=$('export-form').querySelectorAll('input,select,#download');
 fields.forEach(el=>el.disabled=true);$('export-progress').textContent=t('exportStart');
 try{
 const result=await makePoster({map,painter,style:activeStyle,params:{...styleParams},...printOptions(),language,signal:controller.signal,onProgress:(a,b)=>{$('export-progress').textContent=`${t('exportStart')} ${a}/${b}`;}});
 if(controller.signal.aborted)return;
 const filename='ArtmapVN-'+activeStyle+'-'+Date.now()+'.png';if(isAndroid())await saveNativePng(result.blob,filename);else{const url=URL.createObjectURL(result.blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
 $('export-progress').textContent=`${isAndroid()?(language==='vi'?'Chọn nơi lưu tranh':'Choose a save location'):t('exportDone')} · ${result.width}×${result.height}${result.empty?' · '+t('noData')+': '+result.empty:''}`;
 if(!isAndroid())showToast(t('exportDone'));
 }catch(e){if(!controller.signal.aborted)$('export-progress').textContent=t('exportFail')+': '+e.message;}
 finally{exportController=null;fields.forEach(el=>el.disabled=false);refreshPrint();}
});
$('about').onclick=()=>$('about-dialog').showModal();$('close-about').onclick=()=>$('about-dialog').close();
translate();switchTab(activeTab);scheduleLink();
