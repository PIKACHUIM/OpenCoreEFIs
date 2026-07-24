import json

PATH='G:/Codes/OpenCoreEFIs/iigpufb.json'
d=json.load(open(PATH,encoding='utf-8'))

# swap_map: canonical_pattern -> plist_pattern
swap_map={
    '0x16260000':'0x26160000',  # Broadwell HD6000/IrisPro6200
    '0x19120000':'0x12190000',  # Skylake HD530
    '0x19160000':'0x16190000',  # Skylake HD520/Iris550
    '0x59120000':'0x12590000',  # Kaby Lake HD630
    '0x3e9b0000':'0x9b3e0000',  # CFL/CNL/CML UHD630
    '0x9bc50000':'0xc59b0000',  # CML UHD630 (canonical only)
    '0x9bc40000':'0xc49b0000',  # CML UHD630 (canonical only)
    '0x3e920000':'0x923e0000',  # CFL UHD630 Desktop
    '0x3e910000':'0x913e0000',  # CFL UHD610
    '0x3e980000':'0x983e0000',  # CFL UHD630 variant
}

fixed=0
for gen,cpus in d.items():
    for cpu in list(cpus.keys()):
        did=cpus[cpu].get('device-id','')
        if did in swap_map:
            cpus[cpu]['device-id']=swap_map[did]
            fixed+=1
            print(f'  {gen}/{cpu}: {did} -> {swap_map[did]}')

if fixed:
    json.dump(d,open(PATH,'w',encoding='utf-8'),indent=2,ensure_ascii=False)
    print(f'\nFixed {fixed} entries')
else:
    print('Nothing to fix')
