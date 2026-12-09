"""Recorta Natural Earth 10m a Entre Ríos y vecinos, simplifica y escribe un JSON chico."""
import json, sys, math
src_admin, src_rivers, out = sys.argv[1], sys.argv[2], sys.argv[3]
BB = (-61.9, -35.6, -55.5, -29.3)   # lon min, lat min, lon max, lat max (con margen)
TOL = 0.0035                          # grados (~350 m)

def dp(pts, tol):
    if len(pts) < 3: return pts
    keep = [False]*len(pts); keep[0]=keep[-1]=True
    stack=[(0,len(pts)-1)]
    while stack:
        a,b = stack.pop()
        ax,ay = pts[a]; bx,by = pts[b]
        dx,dy = bx-ax, by-ay; L = math.hypot(dx,dy)
        best, bi = -1, -1
        for i in range(a+1,b):
            px,py = pts[i]
            d = abs(dy*px - dx*py + bx*ay - by*ax)/L if L > 1e-9 else math.hypot(px-ax, py-ay)
            if d > best: best, bi = d, i
        if best > tol:
            keep[bi]=True; stack += [(a,bi),(bi,b)]
    return [p for p,k in zip(pts,keep) if k]

def area(r):
    s=0
    for i in range(len(r)-1): s += r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1]
    return abs(s)/2

def rbbox(r):
    xs=[p[0] for p in r]; ys=[p[1] for p in r]; return min(xs),min(ys),max(xs),max(ys)
def inter(b): return not (b[2]<BB[0] or b[0]>BB[2] or b[3]<BB[1] or b[1]>BB[3])
def rnd(r): return [[round(x,4),round(y,4)] for x,y in r]

KEEP = {'AR-E':'Entre Ríos','AR-S':'Santa Fe','AR-W':'Corrientes','AR-B':'Buenos Aires','AR-C':'Ciudad de Buenos Aires','BR-RS':'Rio Grande do Sul'}
a = json.load(open(src_admin, encoding='utf-8'))
regions = []
for f in a['features']:
    p = f['properties']; iso = p.get('iso_3166_2'); country = p.get('admin')
    if iso not in KEEP and country != 'Uruguay': continue
    g = f['geometry']; polys = g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    rings_out = []
    for poly in polys:
        outer = poly[0]
        if not inter(rbbox(outer)): continue
        if area(outer) < 0.002 and iso != 'AR-E': continue
        if area(outer) < 0.0004: continue
        s = dp(outer, TOL)
        if len(s) >= 4: rings_out.append(rnd(s))
    if rings_out:
        regions.append({'id': iso, 'name': KEEP.get(iso, p.get('name')), 'country': country, 'rings': rings_out})

r = json.load(open(src_rivers, encoding='utf-8'))
rivers = []
for f in r['features']:
    name = f['properties'].get('name')
    if name not in ('Paraná','Uruguay','Negro'): continue
    g = f['geometry']; lines = g['coordinates'] if g['type']=='MultiLineString' else [g['coordinates']]
    for ln in lines:
        if not ln: continue
        pts = [q for q in ln if BB[0]-0.5 <= q[0] <= BB[2]+0.5 and BB[1]-0.5 <= q[1] <= BB[3]+0.5]
        if len(pts) < 2: continue
        rivers.append({'name': name, 'line': rnd(dp(pts, TOL/2))})

data = {'source': 'Natural Earth 10m (dominio público) · recorte y simplificación propios', 'bbox': BB, 'regions': regions, 'rivers': rivers}
json.dump(data, open(out,'w',encoding='utf-8'), ensure_ascii=False, separators=(',',':'))
for g in regions: print(g['id'], g['name'], [len(x) for x in g['rings']])
for v in rivers: print('river', v['name'], len(v['line']), v['line'][0], v['line'][-1])
