import json,re
d=json.load(open('G:/Codes/OpenCoreEFIs/iigpufb.json',encoding='utf-8'))

# Known canonical patterns to detect (high byte first format)
canonical_re = re.compile(r'^0x(?:0412|041e|0a16|0a26|0a2e|0d26|1626|162b|1912|1916|1926|193b|193d|5912|5916|591b|5926|3e91|3e92|3e9b|3ea5|3e98|3e93|9ba4|9bc4|9bc5)0000$')

bad=[]
for gen,cpus in d.items():
    for cpu,p in cpus.items():
        did=p.get('device-id','')
        if canonical_re.match(did):
            bad.append(f'{gen}/{cpu}: {did}')

if bad:
    print(f'{len(bad)} canonical device-ids remaining:')
    for b in bad: print(b)
else:
    print('ALL CLEAN')
