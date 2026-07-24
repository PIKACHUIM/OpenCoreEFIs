import json,re,sys
sys.stdout.reconfigure(encoding='utf-8')
d=json.load(open('G:/Codes/OpenCoreEFIs/mbconfs.json',encoding='utf-8'))

fixes=[]

for gen,vendors in d.items():
    for vendor,vcodes in vendors.items():
        for vcode,boards in vcodes.items():
            new_boards={}
            for bn,config in boards.items():
                if bn=='unknown':
                    new_boards[bn]=config; continue
                new_bn=bn

                # Fix chipset model segments: b450m→B450M, z390m→Z390M etc
                new_bn=re.sub(r'^OC0\d+-([a-z]\d{2,3}[a-z])-', lambda m: 'OC' + m.group(0)[2:4] + '-' + m.group(1).upper() + '-', new_bn)
                new_bn=re.sub(r'-([a-z])(\d{2,3})([a-z])-', lambda m: '-' + m.group(1).upper() + m.group(2) + m.group(3).upper() + '-', new_bn)
                # At end: -z390m → -Z390M, -z390 → -Z390
                new_bn=re.sub(r'-([a-z])(\d{2,3})([a-z])$', lambda m: '-' + m.group(1).upper() + m.group(2) + m.group(3).upper(), new_bn)
                new_bn=re.sub(r'-([a-z])(\d{2,3})$', lambda m: '-' + m.group(1).upper() + m.group(2), new_bn)

                # Fix GPU model: -rx580 → -RX580
                new_bn=re.sub(r'-rx(\d{3,4})', lambda m: '-RX' + m.group(1), new_bn, flags=re.I)

                # Fix HP model: 8570w → 8570W
                new_bn=re.sub(r'\b(\d{4})([a-z])\b', lambda m: m.group(1) + m.group(2).upper() if m.group(2)=='w' else m.group(0), new_bn)

                # Fix ThinkPad gen: 1th → 1st
                new_bn=re.sub(r'-1th-', '-1st-', new_bn)

                # Fix Fujitsu model: q737 → Q737
                new_bn = re.sub(r'(Fujitsu-)q(\d)', lambda m: m.group(1) + 'Q' + m.group(2), new_bn)

                # Fix Lenovo Legion: y7000p → Y7000P
                new_bn=re.sub(r'LEGION-y(\d{4})p', lambda m: 'LEGION-Y' + m.group(1) + 'P', new_bn)

                # Fix CPU lowercase x: 2600x → 2600X (AMD Ryzen suffix)
                new_bn=re.sub(r'(\d{4})x\b', lambda m: m.group(1) + 'X', new_bn)

                # Gigabyte rev → Rev
                new_bn=re.sub(r'-rev(\d)', lambda m: '-Rev' + m.group(1), new_bn)

                if new_bn!=bn:
                    fixes.append((gen,vendor,bn,new_bn))

                final_key=new_bn
                if final_key in new_boards and final_key!=bn:
                    final_key=new_bn+' (2)'
                new_boards[final_key]=config
            vcodes[vcode]=new_boards

print('Fixes: {}'.format(len(fixes)))
for g,v,old,new in fixes:
    print('  [{}/{}] {} -> {}'.format(g[:22],v,old[:50],new[:50]))

json.dump(d,open('G:/Codes/OpenCoreEFIs/mbconfs.json','w',encoding='utf-8'),indent=2,ensure_ascii=False)
json.load(open('G:/Codes/OpenCoreEFIs/mbconfs.json',encoding='utf-8'))
print('\nJSON valid: YES')