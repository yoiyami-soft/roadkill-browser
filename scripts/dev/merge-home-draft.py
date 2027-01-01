"""承認ずみの下書き（docs/drafts/home-center.json）をゲームのデータに入れる。一度だけ使い、入れたら下書きといっしょに消す。\n使い方：python3 scripts/dev/merge-home-draft.py . docs/drafts/home-center.json"""
import json, sys
root=sys.argv[1]; d=json.load(open(sys.argv[2],encoding='utf8'))
def load(f): return json.load(open(f'{root}/data/{f}.json',encoding='utf8'))
def save(f,j): open(f'{root}/data/{f}.json','w',encoding='utf8').write(json.dumps(j,ensure_ascii=False,indent=2)+'\n')
L=load('locations/locations'); L['locations'].append(d['location'])
next(l for l in L['locations'] if l['id']=='highway')['edges'].append('home'); L['lootPools']+=d['lootPools']; save('locations/locations',L)
E=load('enemies/enemies')
at=next(i for i,e in enumerate(E) if e['id']=='HU01'); E[at:at]=d['enemies']; save('enemies/enemies',E)
T=load('text/combat'); T['styles'].update(d['styles'])
for k in('hit','strong'): T[k]['saw']=d['saw'][k]
save('text/combat',T)
V=load('companions/voices')
for k,v in d['arrive'].items(): (V.get('voices',V))[k]['arrive']['home']=v
save('companions/voices',V)
p=f'{root}/data/items/items.json'; t=open(p,encoding='utf8').read().rstrip(); assert t.endswith(']')
one=lambda x: json.dumps(x,ensure_ascii=False,indent=2)
t=t[:-1].rstrip()+',\n'+',\n'.join('  '+one(x).replace('\n','\n  ') for x in d['items'])+'\n]\n'; json.loads(t); open(p,'w',encoding='utf8').write(t)
def sub(f,a,b):
    t=open(f'{root}/{f}',encoding='utf8').read(); assert t.count(a)==1,(f,a); open(f'{root}/{f}','w',encoding='utf8').write(t.replace(a,b))
sub('src/core/types.ts',"| 'nail' | 'spear';","| 'nail' | 'spear' | 'saw';")
sub('src/core/scenes.ts',"  'clinic',\n","  'clinic',\n  'homecenter',\n")
