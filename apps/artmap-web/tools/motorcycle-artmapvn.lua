-- ArtmapVN experimental urban motorcycle profile; based on official OSRM 26.4.0 car.lua.
-- Not live traffic or a legal-access oracle. Conservative access restrictions.
local car = require("car")
local function setup()
  local p = car.setup()
  p.properties.max_speed_for_map_matching=60/3.6
  p.vehicle_height=1.6; p.vehicle_width=0.85; p.vehicle_length=2.2; p.vehicle_weight=300
  p.vehicle_max_speed=45
  p.access_tags_hierarchy=Sequence{"motorcycle","motor_vehicle","vehicle","access"}
  p.restrictions=Sequence{"motorcycle","motor_vehicle","vehicle"}
  p.access_tag_whitelist=Set{"yes","motorcycle","motor_vehicle","vehicle","permissive","designated"}
  p.restricted_access_tag_list=Set{"destination"}
  p.avoid.motorroad=true
  p.avoid.motorway=true
  p.avoid.motorway_link=true
  p.speeds=Sequence{highway={trunk=40,trunk_link=25,primary=35,primary_link=25,secondary=30,secondary_link=20,tertiary=25,tertiary_link=20,unclassified=20,residential=20,living_street=10,service=12}}
  p.default_speed=12
  return p
end
local function process_way(profile, way, result, relations)
  local highway=way:get_value_by_key("highway")
  if highway=="motorway" or highway=="motorway_link" or way:get_value_by_key("motorroad")=="yes" then return end
  -- Without a local-time conditional access evaluator, reject conditional
  -- motorcycle/motor-vehicle/vehicle/access/oneway restrictions rather than
  -- pretending they are currently permitted.
  for _,key in ipairs({"motorcycle:conditional","motor_vehicle:conditional","vehicle:conditional","access:conditional","oneway:conditional","oneway:motorcycle:conditional"}) do
    local value=way:get_value_by_key(key)
    if value and value~="" then return end
  end
  car.process_way(profile,way,result,relations)
end
return {setup=setup,process_way=process_way,process_node=car.process_node,process_turn=car.process_turn}
