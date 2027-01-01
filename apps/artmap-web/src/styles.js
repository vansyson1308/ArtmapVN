import {localizeAtlas} from './feature-query.js';
import watercolor from '../../../crates/ezu/examples/styles/watercolor.json';
import pencil from '../../../crates/ezu/examples/styles/pencil-sketch.json';
import riso from '../../../crates/ezu/examples/styles/risograph.json';
import glass from '../../../crates/ezu/examples/styles/stained-glass.json';
import lacquer from './recipes/lacquer.json';
import inkRecipe from './recipes/ink.json';
import atlas from '../../../crates/ezu/examples/styles/atlas.json';
import glazing from '../../../crates/ezu/examples/styles/brushes/watercolor_glazing.myb?url';
import hard from '../../../crates/ezu/examples/styles/brushes/4H_pencil.myb?url';
import soft from '../../../crates/ezu/examples/styles/brushes/2B_pencil.myb?url';

export const STYLES = [
  {id:'watercolor',vi:'Màu nước',en:'Watercolor',captionVi:'Dịu nhẹ · loang màu',captionEn:'Soft washes',colors:['#fbf6e6','#b7c998','#5876a0'],recipe:watercolor,controls:['paper','earth','water','road','water-radius','landuse-alpha']},
  {id:'pencil',vi:'Nét chì',en:'Graphite',captionVi:'Phác họa trên giấy',captionEn:'Pencil on paper',colors:['#e8e0cb','#7b7464','#a6a091'],recipe:pencil,controls:['paper','graphite','hatch-angle','hatch-spacing','grain']},
  {id:'riso',vi:'In Riso',en:'Risograph',captionVi:'Hai màu · cá tính',captionEn:'Two-ink print',colors:['#f4e8c3','#ec4178','#164eaa'],recipe:riso,controls:['paper','ink-blue','ink-pink','screen-px','dot-px']},
  {id:'glass',vi:'Kính màu',en:'Stained glass',captionVi:'Mảng màu · đường viền',captionEn:'Colorful panes',colors:['#f29931','#c95842','#202b38'],recipe:glass,controls:['lead','lead-px','pane-px','glow']},
  {id:'lacquer',vi:'Sơn mài',en:'Vietnamese lacquer',captionVi:'Son đỏ · vàng thếp',captionEn:'Vermilion & gold inlay',colors:['#7d2d27','#153c3b','#e4c27d'],recipe:lacquer,controls:['earth','water','gold','patina']},
  {id:'ink',vi:'Mực tàu',en:'Ink wash',captionVi:'Giấy dó · nét thủy mặc',captionEn:'Warm paper & ink',colors:['#f2ead6','#798f91','#292c2b'],recipe:inkRecipe,controls:['paper','water','ink','earth','wash']},
  {id:'atlas',vi:'Atlas',en:'Atlas',captionVi:'Đường phố · địa danh',captionEn:'Streets and places',colors:['#f6f3ec','#cfe0e8','#b8532f'],recipe:atlas,controls:['paper','ink','accent']}
];
export const byStyle = Object.fromEntries(STYLES.map(s=>[s.id,s]));
export const brushAssets={'watercolor_glazing.myb':glazing,'4H_pencil.myb':hard,'2B_pencil.myb':soft};
export const PARAM_NAMES={
 paper:['Màu giấy','Paper'],earth:['Đất','Land'],water:['Nước','Water'],road:['Mực đường','Road ink'],
 'water-radius':['Độ loang nước','Water wash'],'landuse-alpha':['Độ đậm mảng đất','Land wash'],
 graphite:['Than chì','Graphite'],'hatch-angle':['Góc gạch','Hatch angle'],'hatch-spacing':['Khoảng gạch','Hatch spacing'],grain:['Hạt giấy','Paper grain'],
 'ink-blue':['Mực xanh','Blue ink'],'ink-pink':['Mực hồng','Pink ink'],'screen-px':['Lưới in','Screen spacing'],'dot-px':['Chấm in','Dot size'],
 lead:['Viền kính','Lead'],'lead-px':['Độ dày viền','Lead width'],'pane-px':['Mảng kính','Pane size'],glow:['Ánh sáng','Glow'],
 gold:['Vàng thếp','Gold inlay'],patina:['Lớp vân sơn','Lacquer patina'],wash:['Vân giấy','Paper fibre'],ink:['Mực','Ink'],accent:['Điểm nhấn','Accent']
};


// The atlas recipe stays untouched in the original engine tree. Use the
// actual localized OSM name fields, falling back to local names, not fake labels.
export function recipeForLanguage(styleId,language='vi'){
 const base=byStyle[styleId]?.recipe;
 if(!base||styleId!=='atlas')return base;
 return localizeAtlas(base,language);
}
