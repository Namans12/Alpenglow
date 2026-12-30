import json,urllib.request,os,sys,time
from concurrent.futures import ThreadPoolExecutor
A,SCENE,dry=sys.argv[1],sys.argv[2],'dry' in sys.argv  # python -I ph.py <assets> <lake|nordic|india> [dry]
UA={'User-Agent':'alpenglow-bake'}
M={'fir_tree_01':'2k','fir_sapling_medium':'1k','fir_sapling':'1k','grass_medium_01':'1k','grass_medium_02':'1k','shrub_02':'1k','shrub_04':'1k','fern_02':'1k','dandelion_01':'1k','celandine_01':'1k','rock_moss_set_01':'2k','rock_moss_set_02':'1k','boulder_01':'2k','dead_tree_trunk':'1k','tree_stump_01':'1k','wooden_lantern_01':'1k','modular_wooden_pier':'2k','Rockingchair_01':'1k','wooden_bucket_01':'1k','coast_rocks_05':'2k'}
T={k:'2k' for k in ['pine_bark','weathered_brown_planks','wood_planks_grey','roof_planks','stacked_stone_wall','rustic_stone_wall','forest_floor','river_small_rocks','aerial_grass_rock','rock_face_03','cliff_side','aerial_rocks_02','brown_planks_09','leafy_grass','rocky_trail','old_planks_02']}
if SCENE=='nordic':
    M={'coast_land_rocks_03':'2k','coast_rocks_01':'2k','coast_rocks_03':'2k','namaqualand_boulder_02':'2k','namaqualand_boulder_05':'2k','sofa_02':'1k','mid_century_lounge_chair':'1k','round_wooden_table_01':'1k','barrel_stove':'1k','modern_ceiling_lamp_01':'1k','wicker_basket_01':'1k','Lantern_01':'1k'}
    T={k:'2k' for k in ['snow_02','snow_field_aerial','black_painted_planks','dark_wooden_planks','wood_floor_deck','oak_veneer_01','seaside_rock','lichen_rock','coast_land_rocks_01','aerial_rocks_04']}
if SCENE=='india':
    M={k:'1k' for k in ['brass_diya_lantern','brass_pot_01','brass_pot_02','planter_pot_clay','modular_electricity_poles','tree_small_02','wooden_stool_01','periwinkle_plant','shrub_01','nettle_plant','weed_plant_02','metal_jug']}
    T={k:'2k' for k in ['worn_mossy_plasterwall','peeling_painted_wall','red_plaster_weathered','blue_plaster_weathered','damaged_plaster','rough_plaster_broken','concrete_wall_003','cracked_concrete_wall','clay_roof_tiles_03','clay_roof_tiles','ceramic_roof_01','concrete_floor_worn_001','sandstone_cracks','weathered_peeling_timber','worn_corrugated_iron','sandstone_blocks_05']}
def j(u): return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30))
jobs=[]
def plan(x):
    k,r,kind=x; f=j(f'https://api.polyhaven.com/files/{k}'); out=[]
    if kind=='m':
        b=f['blend'][r]['blend']; out.append((b['url'],f'{A}/{k}/{k}.blend',b['size']))
        for p,i in b.get('include',{}).items(): out.append((i['url'],f'{A}/{k}/{p}',i['size']))
    else:
        for c in ('Diffuse','nor_gl','Rough','Displacement'):
            if c in f: i=f[c][r].get('jpg') or f[c][r]['png']; out.append((i['url'],f'{A}/tex/{k}/{c}.'+i['url'].rsplit('.',1)[1],i['size']))
    return k,out
with ThreadPoolExecutor(16) as ex:
    for k,o in ex.map(plan,[(k,r,'m') for k,r in M.items()]+[(k,r,'t') for k,r in T.items()]):
        print(k,round(sum(s for *_,s in o)/1e6),end='; '); jobs+=o
print('\ntotal MB',sum(s for *_,s in jobs)/1e6)
if not dry:
    def g(q):
        u,p,s=q
        if os.path.exists(p) and os.path.getsize(p)==s: return
        os.makedirs(os.path.dirname(p),exist_ok=True)
        for _ in range(3):
            try: open(p,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=300).read()); return
            except Exception as e: err=e; time.sleep(1)
        print('FAIL',u,err)
    with ThreadPoolExecutor(12) as ex: list(ex.map(g,jobs))
    print('done')
