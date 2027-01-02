export function stepInstruction(step,language='vi'){
 const vi=language==='vi',type=step.type,modifier=step.modifier||'',name=step.name||step.ref||'';
 const road=name?(vi?' vào '+name:' onto '+name):'';
 const direction=modifier.includes('left')?(vi?'trái':'left'):modifier.includes('right')?(vi?'phải':'right'):'';
 if(type==='depart')return {symbol:'↑',text:(vi?'Xuất phát':'Depart')+(name?(vi?' trên ':' on ')+name:'')};
 if(type==='arrive')return {symbol:'●',text:(vi?'Đến điểm đích':'Arrive at destination')+(direction?(vi?' bên ':' on the ')+direction:'')};
 if(modifier==='uturn')return {symbol:'↶',text:(vi?'Quay đầu':'Make a U-turn')+road};
 if(['roundabout','rotary','roundabout turn','exit roundabout','exit rotary'].includes(type))return {symbol:'⟳',text:(vi?'Qua vòng xuyến':'At roundabout')+(step.exit?(vi?' · lối ra ':' · exit ')+step.exit:'')+road};
 if(type==='fork'||type==='on ramp'||type==='off ramp'||type==='merge')return {symbol:direction===(vi?'trái':'left')?'↖':direction?'↗':'↑',text:(vi?'Đi theo nhánh':'Follow the branch')+(direction?' '+direction:'')+road};
 if(type==='turn'||type==='end of road')return {symbol:direction===(vi?'trái':'left')?'↰':direction?'↱':'↑',text:(direction?(vi?(modifier.includes('slight')?'Rẽ nhẹ ':modifier.includes('sharp')?'Rẽ gấp ':'Rẽ '):(modifier.includes('slight')?'Bear ':modifier.includes('sharp')?'Turn sharply ':'Turn '))+direction:(vi?'Đi tiếp':'Continue'))+road};
 return {symbol:direction?(direction===(vi?'trái':'left')?'↖':'↗'):'↑',text:(modifier.includes('slight')&&direction?(vi?'Chếch ':'Bear ')+direction+(vi?', đi tiếp':', continue'):(vi?'Đi tiếp':'Continue'))+(name?(vi?' trên ':' on ')+name:'')};
}
